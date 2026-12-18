const get=id=>document.getElementById(id);
const mic=get('mic'),visual=get('visual'),capture=get('capture'),test=get('test');
function report(){get('report').textContent=['Cueframe device check',innerWidth+'px',mic.textContent,visual.textContent,capture.textContent].join(' · ')}
get('copy').onclick=async()=>{try{await navigator.clipboard.writeText(get('report').textContent);get('copy').textContent='Copied'}catch{get('copy').textContent='Select the result text below'}};
capture.textContent=navigator.mediaDevices?.getDisplayMedia?'Screen sharing API present. Actual sharing is untested.':'No browser screen sharing. Use Open recording.';
let ctx,stream,tick,deadline,attempt=0;
function release(){
  attempt++;clearInterval(tick);clearTimeout(deadline);stream?.getTracks().forEach(t=>t.stop());stream=null;
  ctx?.close().catch(()=>{});ctx=null;test.disabled=false;report()
}
addEventListener('pagehide',release);
test.onclick=async()=>{
  if(!navigator.mediaDevices?.getUserMedia){mic.textContent='No microphone API. Try opening this link in a standalone browser.';report();return}
  const n=++attempt;test.disabled=true;get('level').value=0;mic.textContent='Waiting for microphone permission…';
  try{
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    ctx.resume().catch(()=>{});
    const s=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
    if(n!==attempt){s.getTracks().forEach(t=>t.stop());return}
    stream=s;
    const analyser=ctx.createAnalyser(), buf=new Float32Array(1024);
    analyser.fftSize=buf.length;ctx.createMediaStreamSource(s).connect(analyser);
    mic.textContent='Speak now. Checking four seconds of input…';
    let peak=0,count=0;
    tick=setInterval(()=>{
      analyser.getFloatTimeDomainData(buf);
      const rms=Math.sqrt(buf.reduce((sum,x)=>sum+x*x,0)/buf.length);
      peak=Math.max(peak,rms);if(rms>.003)count++;
      get('level').value=Math.min(1,rms*8);
    },50);
    deadline=setTimeout(()=>{
      mic.textContent=ctx.state!=='running'?'Audio processing paused. Retry in a standalone browser.':
      count>=3?'Microphone signal detected. Peak RMS '+Math.round(20*Math.log10(peak))+' dBFS.':'No sustained microphone signal. Check mute and retry.';
      release()
    },4000)
  }catch(e){if(n===attempt){mic.textContent=e.name==='NotFoundError'?'No microphone found.':e.name==='NotAllowedError'?'Microphone access denied.':'Microphone check failed ('+e.name+').';release()}}
};
let tries=0;
const interval=setInterval(()=>{
  const doc=document.querySelector('iframe').contentDocument,canvas=doc?.getElementById('shot'),marker=doc?.getElementById('mark');
  if(++tries>125){clearInterval(interval);visual.textContent='No visible frame after 25 seconds. Check the preview below.';report();return}
  if(!canvas||!marker||marker.hidden||!doc.getElementById('studio').open)return;
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  let count=0,min=255,max=0;
  for(let i=0;i<pixels.length;i+=128)if(pixels[i+3]){count++;min=Math.min(min,pixels[i]);max=Math.max(max,pixels[i])}
  if(count<100||max-min<10)return;
  clearInterval(interval);
  const still=get('still'),c=still.getContext('2d');still.width=canvas.width;still.height=canvas.height;
  c.drawImage(canvas,0,0);c.strokeStyle='#5936d9';c.lineWidth=5;
  c.strokeRect(...['left','top','width','height'].map((k,i)=>parseFloat(marker.style[k])*(i%2?canvas.height:canvas.width)/100));
  still.hidden=false;visual.textContent='Checkout frame and highlight detected.';report()
},200);
report()
