import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeRecording } from './astra.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const key = process.env.OPENAI_API_KEY;
let inFlight = false;

function json(res, status, body) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(body));
}
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml','.mp4':'video/mp4','.vtt':'text/vtt','.json':'application/json'};

createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/api/astra/status' && req.method === 'GET') return json(res, 200, {available:Boolean(key)});
    if (path === '/api/astra/analyze' && req.method === 'POST') {
      if (req.headers['sec-fetch-site'] !== 'same-origin') return json(res, 403, {error:'Open the Cueframe workspace to analyze a recording.'});
      if (!key) return json(res, 503, {error:'Astra analysis is awaiting API key setup.'});
      if (inFlight) return json(res, 429, {error:'Another recording is being analyzed. Try again shortly.'});
      const size = Number(req.headers['content-length']);
      if (!Number.isSafeInteger(size) || size < 0 || size > 20 * 1024 * 1024) {
        return json(res, 413, {error:'Choose a recording under 20 MB.'});
      }
      if (size && req.headers['content-type'] !== 'video/mp4') {
        return json(res, 415, {error:'Choose an MP4 recording.'});
      }
      inFlight = true;
      try {
        let recording;
        if (size) {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          recording = Buffer.concat(chunks);
          if (recording.toString('ascii',4,8) !== 'ftyp') return json(res, 415, {error:'Choose a valid MP4 recording.'});
        }
        const analysis = await analyzeRecording({key, recording});
        return json(res, 200, analysis);
      } catch (error) {
        console.error(error.message);
        return json(res, 502, {error:'Astra could not analyze this recording. Try again in a moment.'});
      } finally {
        inFlight = false;
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    const name = path === '/' ? 'index.html' : path.slice(1);
    if (name !== basename(name) || !Object.hasOwn(types, extname(name))) throw new Error('Not found');
    const file = join(root, name);
    const {size} = await stat(file);
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end) {
      res.writeHead(416, {'Content-Range': `bytes */${size}`}).end();
      return;
    }
    const headers = {'Content-Type':types[extname(name)],'Content-Length':end-start+1,'Accept-Ranges':'bytes'};
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === 'HEAD') res.end();
    else createReadStream(file, {start,end}).pipe(res);
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
}).listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
