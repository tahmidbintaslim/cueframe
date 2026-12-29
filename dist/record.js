import {time} from './time.mjs';
const $=id=>document.getElementById(id);
const formats=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1,opus','video/webm;codecs=vp9,opus'];
// Analysis accepts 60 seconds and 4 MB. A local recording only has to fit in memory.
const limits={
  analysis:{seconds:55,bytes:3650000,video:430000,width:1440,height:900},
  local:{seconds:600,bytes:90000000,video:1000000,width:1920,height:1200}
};

export function setupRecording({canReplace,load,online,localOnly}) {
  const panel=$('recorder');
  let session,download;
  const original=document.title;
  function stage(id) {
    for(const part of ['capturing','preparing','setup']) $(part).hidden=part!==id;
    $('dismissRecord').hidden=id==='capturing';
  }
  function report(message='') {
    $('recordError').textContent=message;
    $('recordError').hidden=!message;
    stage('setup');
  }
  function stopTracks(stream){stream?.getTracks().forEach(t=>t.stop())}
  function release(s) {
    clearInterval(s.tick);
    clearTimeout(s.limit);
    stopTracks(s.display);
    stopTracks(s.voice);
    stopTracks(s.combined);
    if(s.context?.state && s.context.state!=='closed') s.context.close().catch(()=>{});
    $('monitor').srcObject=null;
    document.title=original;
  }
  function cancel() {
    const s=session;
    session=null;
    if(s){
      if(s.rec?.state==='recording') s.rec.stop();
      release(s);
    }
    panel.close();
  }
  panel.oncancel=e=>{e.preventDefault();if(session?.rec?.state!=='recording')cancel()};
  $('dismissRecord').onclick=$('discard').onclick=cancel;
  $('chooseClip').onclick=()=>{cancel();$('file').click()};
  window.addEventListener('pagehide',cancel);
  $('record').onclick=()=>{
    $('video').pause();
    if(download)URL.revokeObjectURL(download);
    download=null;
    $('rawClip').hidden=true;
    $('tabAudio').checked=false;
    report();
    const ok=navigator.mediaDevices?.getDisplayMedia && navigator.mediaDevices?.getUserMedia &&
      window.MediaRecorder && formats.some(t=>MediaRecorder.isTypeSupported(t));
    $('choices').hidden=!ok;
    $('retryRecorder').hidden=!ok || localOnly() || online();
    if(!ok) $('recordHint').textContent='Screen capture is unavailable in this browser. Try desktop Chrome or Edge, or open a recording from this device.';
    $('recordAI').disabled=!online();
    if(ok && !localOnly() && !online()) report('Automatic analysis is unavailable. You can still record locally.');
    panel.showModal();
  };
  async function finish(s) {
    if(session!==s)return;
    release(s);
    if(!s.parts.length){
      session=null;
      report('Capture was interrupted. Check your microphone and share a window again. Nothing was sent.');
      return;
    }
    const blob=new Blob(s.parts,{type:s.rec.mimeType});
    if(s.failed){
      session=null;
      report('Capture stopped unexpectedly. Save the partial recording before trying again. Nothing was sent.');
      offerOriginal(blob);
      return;
    }
    $('preparing').textContent='Preparing your recording on this device…';
    stage('preparing');
    try {
      const {packageRecording}=await import('./package-recording.js');
      const file=await packageRecording(blob);
      if(session!==s)return;
      session=null;
      panel.close();
      load(file,s.auto);
    } catch {
      if(session!==s)return;
      session=null;
      report('Could not prepare this clip for review. Save it here or try a longer recording in desktop Chrome. Nothing was sent.');
      offerOriginal(blob);
    }
  }
  function offerOriginal(blob) {
    download=URL.createObjectURL(blob);
    $('rawClip').href=download;
    $('rawClip').download=blob.type.includes('webm')?'review.webm':'review.mp4';
    $('rawClip').hidden=false;
  }
  async function start(auto) {
    if(session || !canReplace())return;
    if(download)URL.revokeObjectURL(download);
    download=null;
    const limit=auto?limits.analysis:limits.local;
    const s=session={auto,parts:[],bytes:0};
    $('rawClip').hidden=true;
    stage('preparing');
    $('preparing').textContent='Choose what to share and allow microphone access.';
    let step='screen';
    try {
      const audio=$('tabAudio').checked;
      const controller=window.CaptureController?new CaptureController():undefined;
      if(controller?.setFocusBehavior) controller.setFocusBehavior('no-focus-change');
      const sharing=navigator.mediaDevices.getDisplayMedia({
        video:{width:{max:limit.width},height:{max:limit.height},frameRate:{ideal:12,max:15},cursor:'always'},
        audio,controller,selfBrowserSurface:'exclude',surfaceSwitching:'exclude'
      });
      s.display=await sharing;
      if(session!==s)return stopTracks(s.display);
      const screen=s.display.getVideoTracks()[0];
      // Sharing can end while the microphone prompt is still pending.
      screen.onended=()=>{
        if(session!==s)return;
        session=null;
        release(s);
        report('Screen sharing ended before capture started. Choose a tab or window again.');
      };
      step='microphone';
      s.voice=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
      if(session!==s)return stopTracks(s.voice);
      if(screen.readyState==='ended')throw Error('Sharing ended');
      const mic=s.voice.getAudioTracks()[0];
      s.context=new AudioContext();
      s.context.resume().catch(()=>{});
      const source=s.context.createMediaStreamSource(s.voice);
      const meter=s.context.createAnalyser();
      meter.fftSize=512;
      source.connect(meter);
      const samples=new Float32Array(meter.fftSize);
      const shared=audio && s.display.getAudioTracks().length>0;
      let track=mic;
      if(shared){
        const mix=s.context.createMediaStreamDestination();
        s.context.createMediaStreamSource(s.display).connect(mix);
        source.connect(mix);
        track=mix.stream.getAudioTracks()[0];
      }
      step='recorder';
      s.combined=new MediaStream([screen,track]);
      const mimeType=formats.find(t=>MediaRecorder.isTypeSupported(t));
      s.rec=new MediaRecorder(s.combined,{mimeType,videoBitsPerSecond:limit.video,audioBitsPerSecond:48000});
      const stop=()=>{
        if(session!==s || s.rec.state!=='recording')return;
        s.rec.stop();
        release(s);
      };
      s.rec.ondataavailable=e=>{
        if(session!==s || !e.data.size)return;
        s.parts.push(e.data);
        s.bytes+=e.data.size;
        if(s.bytes>=limit.bytes)stop();
      };
      s.rec.onerror=()=>{s.failed=true;stop()};
      s.rec.onstop=()=>finish(s);
      screen.onended=stop;
      mic.onended=()=>{s.failed=true;stop()};
      $('finishRecord').onclick=stop;
      $('monitor').srcObject=new MediaStream([screen]);
      $('finishRecord').textContent=auto?'Stop & analyze':'Stop recording';
      $('recStatus').textContent=(shared?'Microphone and shared audio. ':'Microphone only. ')+
        (auto?'Stop sharing to send for analysis.':'Stop sharing to review locally.')+' Stops at '+time(limit.seconds)+' or the file limit.';
      $('recTime').textContent='00:00 / '+time(limit.seconds);
      $('level').value=0;
      stage('capturing');
      $('finishRecord').focus();
      s.rec.start(500);
      const started=performance.now();
      document.title='● Recording · Cueframe';
      s.tick=setInterval(()=>{
        $('recTime').textContent=time((performance.now()-started)/1000)+' / '+time(limit.seconds);
        meter.getFloatTimeDomainData(samples);
        $('level').value=Math.min(1,Math.max(...samples.map(Math.abs))*4);
      },120);
      s.limit=setTimeout(stop,limit.seconds*1000);
    } catch (error) {
      if(session!==s)return;
      session=null;
      release(s);
      report(step==='screen'?'Screen sharing did not start. Choose a tab or window to try again.':
        step==='microphone' && error?.name==='NotFoundError'?'No microphone was found. Connect a microphone and try again, or open an existing recording. Nothing was sent.':
        step==='microphone'?'Check microphone permission and keep the shared screen open. Nothing was sent.':
        'Recording could not start. Try desktop Chrome or Edge. Nothing was sent.');
    }
  }
  $('recordLocal').onclick=()=>start(false);
  $('recordAI').onclick=()=>start(true);
}
