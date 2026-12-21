import { createFile } from 'mp4box';
import { reserve } from './limits.mjs';
import { analyzeRecording } from './astra.mjs';
import { report } from './sentry.mjs';

export const MAX_BYTES = 4000000;
export function configured(env) {
  return !!env.OPENAI_API_KEY && (!env.VERCEL || !!env.BLOB_READ_WRITE_TOKEN);
}
function reply(res, status, body) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(body));
}
export function status(req,res) {
  const localOnly=process.env.CUEFRAME_LOCAL_ONLY==='1';
  const available=!localOnly && configured(process.env) && !isOffline(process.env);
  reply(res,200,{available,localOnly,maxBytes:MAX_BYTES,maxSeconds:60});
}
export function inspectClip(data) {
  if (data.toString('ascii',4,8) !== 'ftyp') return;
  const file = createFile(false);
  let info;
  file.onReady = metadata => { info=metadata; };
  const buffer = data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  buffer.fileStart = 0;
  file.appendBuffer(buffer);
  file.flush();
  if (!info || info.isFragmented || !info.audioTracks.length || info.videoTracks.length !== 1) return;
  const duration = info.duration/info.timescale;
  const {width,height} = info.videoTracks[0].video;
  if (!(width>0 && height>0 && width*height<=4096*2160)) return;
  if (!(duration>0 && duration<=60) || info.tracks.some(t=>!(t.duration/t.timescale<=60.25 && t.nb_samples>0))) return;
  return duration;
}

let busy = false;
// A rejected key or exhausted quota fails every request the same way. While it lasts,
// answer at once so visitors don't upload clips or use their daily allowance for nothing.
export const OFFLINE_MS = 10*60*1000;
let offline = {key:null, until:0};
const isOffline = env => offline.key === env.OPENAI_API_KEY && Date.now() < offline.until;
export async function handle(req,res,{env=process.env,quota=reserve,run=analyzeRecording}={}) {
  const fail = (code,error)=>reply(res,code,{error});
  if (req.method !== 'POST') return fail(405,'Use POST to submit an MP4.');
  const origin = env.VERCEL ? 'https://cueframe.tahmid.space' : 'http://' + req.headers.host;
  if (req.headers.origin !== origin || req.headers['sec-fetch-site'] !== 'same-origin' || req.headers['x-cueframe']!=='analyze') {
    return fail(403,'Start analysis from the Cueframe review page.');
  }
  if (env.CUEFRAME_LOCAL_ONLY==='1' || !configured(env) || isOffline(env)) return fail(503,'Analysis is offline. You can still add notes.');
  if (busy) return fail(429,'Another clip is being reviewed. Try again shortly.');
  if (req.headers['content-type']!=='video/mp4') return fail(415,'Choose an MP4 with audio.');
  const size = Number(req.headers['content-length']);
  if (!Number.isSafeInteger(size) || size<=0 || size>MAX_BYTES) return fail(413,'Choose an MP4 up to 4 MB.');
  busy=true;
  try {
    const chunks=[];
    let bytes=0;
    for await (const part of req) {
      bytes+=part.length;
      if (bytes>size) return fail(413,'Invalid file size.');
      chunks.push(part);
    }
    if (bytes!==size) return fail(400,'Incomplete recording. Retry the upload.');
    const recording=Buffer.concat(chunks);
    let duration;
    try { duration=inspectClip(recording); } catch { /* malformed MP4 */ }
    if (!duration) return fail(422,'Choose a non-fragmented MP4 with sound, up to 60 seconds.');
    if (env.VERCEL) {
      const address=req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'];
      if (!address) return fail(503,'Unable to check usage limits.');
      try {
        if (!await quota(address.split(',')[0].trim(),env.BLOB_READ_WRITE_TOKEN)) {
          return fail(429,'Daily analysis limit reached. Try again after midnight UTC.');
        }
      } catch { return fail(503,'Unable to reserve a review. Try again in a moment.'); }
    }
    const result=await run({key:env.OPENAI_API_KEY,recording,duration});
    return reply(res,200,result);
  } catch (error) {
    // Keep diagnostics to a fixed vocabulary. No prompts, filenames, or provider messages.
    const code=/^OpenAI (\/files|\/responses) returned HTTP (\d{3}) \(([a-z_ ]+)\)/.exec(error.message);
    const step=code ? code.slice(1).join(' ') : error.message.includes('audio and frames') ? 'modalities' :
      error.message.includes('video read') ? 'video read' : error.message.includes('cards') ? 'cards' :
      error.message.includes('incomplete') ? 'incomplete' : 'transport or format';
    console.warn('Analysis failure',step);
    await report(step);
    // Provider-side failures are not the visitor's clip, so don't tell them to change it.
    const provider = code ? Number(code[2]) : 0;
    if (provider === 401 || provider === 403 || (provider === 429 && code[3] === 'insufficient_quota')) {
      offline = {key:env.OPENAI_API_KEY, until:Date.now()+OFFLINE_MS};
      return fail(503,'Analysis is offline right now. You can still add notes.');
    }
    if (provider === 429 || provider >= 500) return fail(503,'Analysis is busy right now. Try again in a few minutes.');
    return fail(502,'We couldn’t match the audio to the screen. Check that the clip has sound and try again.');
  } finally {busy=false;}
}
