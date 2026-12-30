import {time} from './time.mjs';
import {setupRecording} from './record.js';
import {bundle,unpack} from './review-file.mjs';
import {toCards,peaks} from './voice-notes.mjs';
import {keep,keepNotes,lastReview,forget} from './autosave.mjs';
import {sharePage} from './share-page.mjs';
import {studio,clearFiles,hasUnsavedDraft,reviewCard,markDraftSaved} from './studio.js';
const ceramics=new URLSearchParams(location.search).get('sample')==='ceramics';
const $ = id => document.getElementById(id);
const video = $('video');
if(ceramics) {
  video.dataset.sample='/ceramics.mp4';
  video.querySelector('track').src='/ceramics.vtt';
  video.removeAttribute('poster');
  video.setAttribute('aria-label','Ceramics walkthrough');
  $('title').textContent='Ceramics walkthrough';
  $('jumpTime').textContent='00:15';
  $('switch').textContent='Previous sample';
  $('switch').href='/#review';
  $('preview').firstChild.textContent='Preview patch ';
  $('duration').textContent='00:20';
}
$('jump').onclick=()=>play(ceramics?15:10.2);
function inspect(card) {
  if (card?.manual) {
    studio(revisions.filter(c=>c.manual),card,false,play)
      .catch(()=>message('Preview could not load. Try again.'));
    return;
  }
  const demo=!currentFile && !ceramics;
  const list=revisions.filter(c=>!c.manual && (!demo || c.target));
  studio(list,card || list.find(c=>c.target==='At payment') || list.find(c=>c.replacement) || list[0],demo,play,!currentFile && ceramics)
    .catch(()=>message('Preview could not load. Try again.'));
}
$('preview').onclick=()=>inspect();
let revisions = [];
let currentFile;
let localUrl;
let available, localOnly=false;
let analyzing = false;
let request;
let unsavedCapture=false;
let sampleLoaded=false;
let changed = false;
let toastTimer;
let selected;
let filter = 'all';
let editingCard;
let editTrigger;
const editor = $('editor');
const visible = card => filter === 'all' || (filter === 'done' ? !!card.done : !card.done);
const cardRows = new Map();
const cardMarkers = new Map();

function message(text) {
  const toast=$('toast');
  toast.textContent = text;
  toast.classList.toggle('above', $('add').getBoundingClientRect().bottom > window.innerHeight-85 && $('add').getBoundingClientRect().top < window.innerHeight);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').textContent = '', 4200);
}
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function icon(button, name, label) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use = document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','/icons.svg#'+name);
  svg.append(use);
  button.replaceChildren(svg);
  button.setAttribute('aria-label',label);
  button.title = label;
}
async function play(at) {
  if (!video.src) return;
  if (video.error) return message('This video cannot play here. Try an MP4 with H.264 video.');
  if (typeof at === 'number') video.currentTime = at;
  try { await video.play(); }
  catch (error) {
    if (error.name !== 'AbortError') message('Press play to resume the recording.');
  }
}
function toggle() {
  if (video.paused) play();
  else video.pause();
}
function updateTime() {
  const t = video.currentTime;
  $('elapsed').textContent = $('stamp').textContent = time(t);
  $('seek').value = t;
  $('seek').setAttribute('aria-valuetext',time(t));
  const bars = $('wave').children;
  const progress = t / (video.duration || Number($('seek').max));
  for (let i=0; i<bars.length; i++) bars[i].classList.toggle('played',i < bars.length * progress);
  const index = revisions.findLastIndex(card => card.at <= t + 0.03);
  const current = revisions[index];
  if (current !== selected) {
    cardRows.get(selected)?.classList.remove('active');
    cardMarkers.get(selected)?.removeAttribute('aria-current');
    selected = current;
    cardRows.get(current)?.classList.add('active');
    cardMarkers.get(current)?.setAttribute('aria-current','true');
  }
}
function updateCount() {
  if(currentFile){
    updateAnalysis();
    keepNotes(revisions.map(reviewCard));
  }
  const done = revisions.filter(card=>card.done).length;
  $('count').textContent = done + ' of ' + revisions.length + ' done';
  $('preview').disabled=!revisions.some(c=>c.target) || $('seek').disabled || !!video.error;
  $('copy').disabled = !revisions.length;
  $('download').disabled = !revisions.length;
  $('empty').hidden = revisions.some(visible);
  $('empty').textContent = !revisions.length ? 'Pause the recording and add your first revision below the player.' :
    filter === 'done' ? 'No completed revisions yet.' : 'All revisions are done.';
}
function render() {
  selected = undefined;
  cardRows.clear();
  cardMarkers.clear();
  revisions.sort((a,b) => a.at-b.at);
  $('cards').replaceChildren();
  $('markers').replaceChildren();
  for (const card of revisions) {
    const row = node('li');
    const meta = node('div','','meta');
    const seek = node('button','','seek');
    seek.disabled = $('seek').disabled;
    icon(seek,'play','Play ' + card.label.toLowerCase() + ' feedback at ' + time(card.at));
    seek.append(time(card.at));
    seek.onclick = () => {
      play(card.at);
      if (window.matchMedia('(max-width: 920px)').matches) {
        $('player').scrollIntoView({block:'nearest'});
      }
    };
    const marker = node('button');
    marker.disabled = seek.disabled;
    marker.style.left = 100 * card.at / (video.duration || Number($('seek').max)) + '%';
    marker.title = time(card.at) + ' · ' + card.title;
    marker.setAttribute('aria-label',marker.title);
    marker.onclick = () => seek.click();
    $('markers').append(marker);
    cardMarkers.set(card,marker);
    if (!visible(card)) continue;
    cardRows.set(card,row);
    const done = node('button','','done');
    icon(done,'check','Complete ' + card.title);
    function reflect() {
      done.setAttribute('aria-pressed',String(!!card.done));
      row.classList.toggle('finished',!!card.done);
    }
    reflect();
    done.onclick = () => {
      card.done = !card.done;
      changed = true;
      if (filter === 'all') {
        reflect();
        updateCount();
      } else {
        render();
        $('filters').querySelector('[aria-pressed="true"]').focus();
      }
    };
    const edit = node('button','','edit');
    icon(edit,'pencil','Edit '+card.title);
    edit.onclick = () => {
      editingCard = card;
      editTrigger = edit;
      $('edit-title').value = card.title;
      $('edit-details').value = card.detail || '';
      video.pause();
      editor.showModal();
      $('edit-title').focus();
    };
    meta.append(seek,node('span',card.label,'kind'),edit,done);
    row.append(meta,node('h3',card.title));
    if (card.quote && (currentFile || !card.detail)) row.append(node('p','“' + card.quote + '”'));
    if (card.detail && card.quote) {
      const evidence = node('details');
      evidence.append(node('summary',currentFile?'Screen details':'Details'));
      if (!currentFile) evidence.append(node('p','“'+card.quote+'”'));
      evidence.append(node('p',card.detail));
      row.append(evidence);
    } else if (card.detail) row.append(node('p',card.detail));
    const view=node('button',card.manual?'View frame & draft issue':'View frame','viewFrame');
    view.disabled=seek.disabled;
    view.onclick=()=>inspect(card);
    row.append(view);
    $('cards').append(row);
  }
  updateCount();
  updateTime();
}
function selectFilter(value) {
  filter = value;
  for (const button of $('filters').querySelectorAll('button')) {
    button.setAttribute('aria-pressed',String(button.dataset.filter === value));
  }
  render();
}
for (const button of $('filters').querySelectorAll('button')) {
  button.onclick = () => selectFilter(button.dataset.filter);
}
$('cancel-edit').onclick = () => editor.close();
editor.onclose = () => {
  const replacement = cardRows.get(editingCard)?.querySelector('.edit');
  (editTrigger?.isConnected ? editTrigger : replacement || $('filters').querySelector('[aria-pressed="true"]')).focus();
  editingCard = editTrigger = null;
};
$('edit-form').onsubmit = event => {
  event.preventDefault();
  const title = $('edit-title').value.trim();
  if (!title) return $('edit-title').focus();
  editingCard.title = title;
  editingCard.detail = $('edit-details').value.trim();
  changed = true;
  render();
  editor.close();
  message('Revision updated.');
};
$('remove-card').onclick = () => {
  if (!confirm('Delete this revision?')) return;
  revisions = revisions.filter(card => card !== editingCard);
  changed = true;
  render();
  editor.close();
  message('Revision deleted.');
};
function updateAnalysis() {
  $('saveReview').disabled=!currentFile || analyzing || $('seek').disabled || !!video.error;
  // Without the analysis service this panel only has something to say about a broken file.
  $('uploadInfo').hidden=!currentFile || (localOnly && !video.error);
  updateVoice();
  if (!currentFile) return;
  const requests=revisions.filter(c=>!c.manual);
  const reviewed=requests.length>0 && !analyzing;
  $('cancelAnalysis').hidden=!analyzing;
  $('retryStatus').hidden=localOnly || available!==false || analyzing;
  $('analyze').hidden=analyzing || available===false;
  $('reviewRequests').hidden=!reviewed;
  $('reviewRequests').disabled=analyzing;
  // Only generated revisions are replaced by a successful repeat analysis.
  for(const [card,row] of cardRows) {
    if(card.manual)continue;
    for(const action of row.querySelectorAll('.edit,.done,.viewFrame')){
      action.disabled=analyzing || (action.classList.contains('viewFrame') && $('seek').disabled);
    }
  }
  $('analyze').className=reviewed?'outlined':'primary';
  const supported=currentFile.type==='video/mp4' && currentFile.size<=4000000 && video.duration<=60 && !video.error;
  $('analyze').disabled=analyzing || !available || !supported;
  $('analyze').textContent=analyzing?'Analyzing…':reviewed?'Analyze again':'Analyze recording';
  $('uploadTitle').textContent=video.error?'Recording could not be played':analyzing?'Finding the requested changes…':reviewed?requests.length+(requests.length===1?' requested change':' requested changes'):'Find requested changes';
  $('analysisInfo').textContent=video.error?'Choose a playable MP4 with audio to continue.':
    available===undefined?'Checking availability…':
    !available?'Live analysis unavailable. You can still add manual notes.':
    !supported?'Use an MP4 with audio, up to 4 MB and 60 seconds.':
    analyzing?'Stopping here may still count toward the daily limit. Your notes will be kept.':
    reviewed?'Check each highlighted frame against the spoken request.':
    'MP4 with audio · Up to 4 MB and 60 seconds · 3 reviews per network per day';
}
function showWave(levels=!currentFile && !ceramics && sampleWave) {
  const wave = $('wave');
  wave.replaceChildren();
  if (!levels) {
    const line = node('i');
    line.style.height = '4px';
    wave.append(line);
    return;
  }
  for (const level of levels) {
    const bar = node('i');
    bar.style.height = level+'px';
    wave.append(bar);
  }
}
// Spoken notes. The audio is decoded and transcribed on this device.
let sound,voiceWorker,voiceStep='',voiceResult='';
function listenTo(file) {
  return sound??=(async()=>{
    const decoded=await new OfflineAudioContext(1,16000,16000).decodeAudioData(await file.arrayBuffer());
    const mono=decoded.getChannelData(0);
    for(let c=1;c<decoded.numberOfChannels;c++){
      const other=decoded.getChannelData(c);
      for(let i=0;i<mono.length;i++)mono[i]+=other[i];
    }
    return mono;
  })();
}
function stopVoice() {
  voiceWorker?.terminate();
  voiceWorker=null;
  voiceStep='';
}
function updateVoice() {
  const spoken=revisions.filter(card=>card.label==='Voice').length;
  $('voicePanel').hidden=!currentFile || !!video.error || analyzing || revisions.some(card=>!card.manual);
  $('voiceStart').hidden=!!voiceStep || spoken>0;
  $('voiceStop').hidden=$('voiceProgress').hidden=!voiceStep;
  const title=voiceStep || (spoken?spoken+(spoken===1?' note':' notes')+' from your voice':voiceResult?'No notes yet':'Turn what you said into notes');
  if($('voiceTitle').textContent!==title)$('voiceTitle').textContent=title;
  if(!voiceStep)$('voiceInfo').textContent=spoken?'Play each one to check it, then edit the wording if you need to.':
    voiceResult || 'Works on this device, in English. The first time, your browser downloads a 77 MB speech model.';
}
function voiceProgress(step,info,value) {
  voiceStep=step;
  $('voiceInfo').textContent=info;
  if(value===undefined)$('voiceProgress').removeAttribute('value');
  else $('voiceProgress').value=value;
  updateVoice();
}
function voiceEnded(result='') {
  stopVoice();
  voiceResult=result;
  updateVoice();
}
async function writeNotes() {
  const file=currentFile;
  if(!file || voiceStep)return;
  // shortcut: whole clip decoded in memory, split the file if longer recordings are needed.
  if(file.size>300000000 || video.duration>1800)return voiceEnded('This recording is too long for voice notes. The limit is 30 minutes and 300 MB.');
  voiceProgress('Listening to your recording…','Your voice stays on this device.');
  const worker=voiceWorker=new Worker('/transcribe.js',{type:'module'});
  const active=()=>voiceWorker===worker;
  worker.onerror=()=>active() && voiceEnded('Voice notes could not start in this browser. Try Chrome or Edge, or type your notes below.');
  worker.onmessage=({data})=>{
    if(!active())return;
    if(data.total){
      const size=Math.max(data.total,77000000);
      voiceProgress('Getting the speech model…',Math.round(data.loaded/1e6)+' of '+Math.round(size/1e6)+' MB. Only needed the first time.',data.loaded/size);
    } else if(data.heard!==undefined)voiceProgress('Writing your notes…','You can play the recording while you wait.',data.heard);
    else if(data.failed)voiceEnded(data.failed==='model'?'The speech model could not be downloaded. Check your connection, wait a minute and try again.':'This recording could not be turned into notes. Try again, or type your notes below.');
    else {
      const cards=toCards(data.words);
      voiceEnded(cards.length?'':'No speech was found. Check that your microphone was on, or type your notes below.');
      if(!cards.length)return;
      revisions.push(...cards);
      changed=true;
      if(filter==='done')selectFilter('all');
      else render();
    }
  };
  try {
    const audio=await listenTo(file);
    if(active())worker.postMessage(audio);
  } catch {if(active())voiceEnded('No sound was found in this recording. Type your notes below.')}
}
$('voiceStart').onclick=writeNotes;
$('voiceStop').onclick=()=>voiceEnded();
function noteChangeAllowed() {
  if (revisions.some(hasUnsavedDraft)) return confirm('Switch recordings and discard unsaved patch edits, notes and any unsaved video? Checklists do not include patch edits.');
  if (unsavedCapture) return confirm('You have not saved this recording as a file. Discard the video and its notes? Cancel to save them first.');
  return !(changed || $('note').value.trim()) || confirm('Switch recordings and discard your changes? Copy the list first if you want to keep it.');
}
function warnBeforeLeaving(e) {
  if (!unsavedCapture && !changed && !revisions.some(hasUnsavedDraft) && !$('note').value.trim()) return;
  e.preventDefault();
  e.returnValue=true;
}
window.addEventListener('beforeunload',warnBeforeLeaving);
$('saveClip').onclick=()=>{unsavedCapture=false};
let autoAnalyze=false;
let opening=0;
function openFile(file,recorded=false,auto=false,cards=[]) {
  opening++;
  if (analyzing || (!recorded && !noteChangeAllowed())) return;
  autoAnalyze=auto;
  unsavedCapture=recorded;
  clearFiles();
  sampleRequest.abort();
  stopVoice();
  voiceResult='';
  sound=null;
  video.pause();
  if (localUrl) URL.revokeObjectURL(localUrl);
  revisions = cards;
  currentFile = file;
  changed = false;
  $('note').value = '';
  if (!file) {
    history.replaceState(null,'',location.pathname+location.search);
    return forget().finally(()=>location.reload());
  }
  $('feedbackClip')?.pause();
  $('trySample')?.replaceWith($('record'));
  $('welcome').hidden=$('story').hidden=true;
  $('review').scrollIntoView({block:'start'});
  localUrl = URL.createObjectURL(file);
  video.removeAttribute('poster');
  video.replaceChildren();
  video.src = localUrl;
  video.setAttribute('aria-label', file.name);
  $('title').textContent = recorded?'Screen review':file.name;
  $('reset').hidden = $('myClip').hidden = false;
  $('saveClip').hidden=!recorded && !cards.length;
  $('saveClip').href=localUrl;
  $('saveClip').download='recording.'+({'video/webm':'webm','video/quicktime':'mov'}[file.type]||'mp4');
  $('progress').textContent='';
  $('progress').removeAttribute('data-error');
  $('preview').parentElement.hidden=true;
  $('intro').hidden=true;
  $('sample').hidden = $('captions').hidden = true;
  $('player').removeAttribute('aria-busy');
  $('source').textContent = auto?'Preparing your review…':'This clip stays on your device.';
  keep(file,recorded,cards).then(kept=>{
    if(kept && !auto && currentFile===file && !video.error)$('source').textContent='This clip stays on your device. It will still be here if you refresh.';
  });
  $('duration').textContent = '–:––';
  video.muted=false;
  icon($('sound'),'volume-2','Mute');
  video.playbackRate=1;
  setSpeedLabel();
  playbackReady(false);
  selectFilter('all');
  showWave();
  if(file.size<=100000000)listenTo(file).then(audio=>{if(currentFile===file)showWave(peaks(audio))},()=>{});
  updateAnalysis();
}
$('open').onclick = () => $('file').click();
$('openReview').onclick=()=>$('file').click();
$('file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (!/\.cueframe$/i.test(file.name)) return openFile(file);
  const ticket=++opening;
  try {
    const review=await unpack(file);
    // Validate before discarding the current session, even for a truncated clip.
    const duration=await probeDuration(review.file);
    if(review.cards.some(c=>c.at>duration+0.1)) throw Error('Invalid timestamp');
    if(ticket===opening && !document.querySelector('dialog[open]')) openFile(review.file,false,false,review.cards);
  } catch {
    if(ticket===opening) message('Cannot open this review. Check the file and video format. Your current review is unchanged.');
  }
};
function probeDuration(file) {
  const probe=document.createElement('video');
  const url=URL.createObjectURL(file);
  let timer;
  return new Promise((resolve,reject)=>{
    timer=setTimeout(reject,12000);
    probe.onloadedmetadata=()=>Number.isFinite(probe.duration) && probe.videoWidth ? resolve(probe.duration) : reject();
    probe.onerror=reject;
    probe.preload='metadata';
    probe.src=url;
    probe.load();
  }).finally(()=>{
    clearTimeout(timer);
    probe.onerror=probe.onloadedmetadata=null;
    probe.removeAttribute('src');
    probe.load();
    URL.revokeObjectURL(url);
  });
}
$('saveReview').onclick=()=>{
  if($('note').value.trim()){
    $('note').focus();
    return message('Add your unfinished revision before saving.');
  }
  video.pause();
  $('reviewSummary').textContent=time(video.duration)+' · '+revisions.length+' revision'+(revisions.length===1?'':'s')+' · '+revisions.filter(c=>c.done).length+' done';
  $('reviewExport').showModal();
};
$('closeExport').onclick=()=>$('reviewExport').close();
function saveFile(data,name) {
  const link=node('a');
  link.href=URL.createObjectURL(data);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  revisions.forEach(markDraftSaved);
  changed=unsavedCapture=false;
}
$('exportPage').onclick=async()=>{
  const button=$('exportPage'),file=currentFile;
  button.disabled=true;
  button.textContent='Preparing…';
  try {
    const page=await sharePage($('title').textContent,file,revisions.map(reviewCard));
    if(currentFile!==file)return;
    saveFile(page,'cueframe-review.html');
    message('Page downloaded. Send the file, or open it in any browser.');
  } catch {
    message('This recording is too large for a web page. Download the .cueframe file instead.');
  } finally {
    button.disabled=false;
    button.textContent='Download page';
    $('reviewExport').close();
  }
};
$('exportReview').onclick=()=>{
  $('reviewExport').close();
  try {
    saveFile(bundle(currentFile,revisions.map(reviewCard)),'review.cueframe');
    message('Review downloaded. Reopen the .cueframe file here to continue.');
  } catch {
    message('Could not save this review. Save the video and Markdown checklist separately.');
  }
};
$('reset').onclick = () => openFile(null);
$('help').setAttribute('aria-label','How it works');
$('help').onclick = () => $('guide').showModal();
$('close').onclick = () => $('guide').close();
$('play').onclick = video.onclick = toggle;
video.onplay = () => icon($('play'),'pause','Pause');
video.onpause = () => icon($('play'),'play','Play');
video.ontimeupdate = updateTime;
video.onseeked = updateTime;
function playbackReady(ready) {
  for (const control of document.querySelectorAll('#player button,#seek,#note,#add button,#jump')) {
    control.disabled=!ready;
  }
}
video.onerror = () => {
  // Some media engines reject a sample Blob but can play the same MP4 over HTTP.
  if (!currentFile && localUrl && video.src === localUrl) {
    URL.revokeObjectURL(localUrl);
    localUrl = null;
    video.src = video.dataset.sample;
    return;
  }
  $('player').removeAttribute('aria-busy');
  $('captions').hidden = true;
  $('source').textContent = 'This recording could not be played. Open an H.264 MP4 or a supported WebM.';
  playbackReady(false);
  render();
  updateAnalysis();
};
function ready() {
  const duration = video.duration;
  if (!Number.isFinite(duration)) return;
  $('player').removeAttribute('aria-busy');
  playbackReady(true);
  if (!currentFile) caption();
  $('seek').max = duration;
  $('duration').textContent = time(duration);
  render();
  updateAnalysis();
}
video.onloadedmetadata = ()=>{
  ready();
  if (!autoAnalyze)return;
  autoAnalyze=false;
  if (!$('analyze').disabled) analyze();
  else $('source').textContent='Recording ready. Analysis unavailable for this clip. Save the video or add notes below.';
};
$('seek').oninput = event => {
  video.currentTime = Number(event.target.value);
  updateTime();
};
$('sound').onclick = () => {
  video.muted = !video.muted;
  icon($('sound'),video.muted?'volume-x':'volume-2',video.muted?'Unmute':'Mute');
};
function setSpeedLabel() {
  const label=video.playbackRate+'×';
  $('speed').textContent=label;
  $('speed').setAttribute('aria-label','Playback speed '+label);
}
$('speed').onclick = () => {
  const speeds = [1,1.25,1.5,2,0.75];
  video.playbackRate = speeds[(speeds.indexOf(video.playbackRate)+1)%speeds.length];
  setSpeedLabel();
};
$('full').hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen;
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await $('player').requestFullscreen();
    else video.webkitEnterFullscreen();
  } catch {message('Full screen is unavailable in this browser.');}
};
document.onfullscreenchange = () => {
  const expanded = !!document.fullscreenElement;
  icon($('full'),expanded?'shrink':'expand',expanded?'Exit full screen':'Full screen');
};
const track = video.textTracks[0];
track.mode = 'hidden';
function caption() {
  if (!video.src) {
    $('captions').textContent = 'Loading the sample recording…';
    return;
  }
  $('captions').textContent = track.activeCues?.[0]?.text || 'Select a timestamp to replay a request.';
}
track.oncuechange = caption;
caption();
$('note').onfocus = () => {video.pause();$('toast').textContent='';};
$('add').onsubmit = event => {
  event.preventDefault();
  const title = $('note').value.trim();
  if (!title || $('note').disabled) return $('note').focus();
  revisions.push({at:video.currentTime,label:'Note',title,manual:true});
  changed = true;
  $('note').value = '';
  if (filter === 'done') selectFilter('open');
  else render();
  message('Revision added at '+time(video.currentTime));
};
function checklist() {
  const safe = text => text.replace(/[\\`*_{}\[\]<>#|]/g,'\\$&').replace(/\s+/g,' ').trim();
  const lines = revisions.map(card => {
    const line = '- ['+(card.done?'x':' ')+'] '+time(card.at)+' '+safe(card.title);
    return card.detail ? line+'\n  '+safe(card.detail) : line;
  });
  return '# '+safe($('title').textContent)+'\n\n'+lines.join('\n')+'\n';
}
function downloadChecklist(list) {
  const link = node('a');
  link.href = URL.createObjectURL(new Blob([list],{type:'text/markdown;charset=utf-8'}));
  link.download = 'cueframe-revisions.md';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
$('download').onclick = () => {
  downloadChecklist(checklist());
  changed=false;
  message('Checklist downloaded as Markdown.');
};
$('copy').onclick = async () => {
  const list = checklist();
  try {
    await navigator.clipboard.writeText(list);
    if (list===checklist()) changed=false;
    message('Full revision checklist copied.');
  } catch {
    downloadChecklist(list);
    if (list===checklist()) changed=false;
    message('Clipboard unavailable. Downloaded the checklist as Markdown.');
  }
};
$('reviewRequests').onclick=()=>inspect(revisions.find(c=>!c.manual && !c.done));
$('analyze').onclick = () => {
  video.pause();
  $('toast').textContent='';
  $('consent').showModal();
};
$('keepLocal').onclick=()=>$('consent').close();
$('sendClip').onclick=()=>{$('consent').close();analyze()};
$('cancelAnalysis').onclick=()=>request?.abort();
function validReview(cards) {
  return Array.isArray(cards) && cards.length<=12 && cards.every(card=>
    card && !card.manual && Number.isFinite(card.at) && card.at>=0 && card.at<video.duration &&
    Number.isFinite(card.frameAt) && card.frameAt>=0 && card.frameAt<video.duration &&
    ['label','title','detail','quote'].every(key=>typeof card[key]==='string' && card[key].trim()) &&
    ['target','replacement'].every(key=>card[key]==null || typeof card[key]==='string'));
}
async function analyze() {
  if (analyzing) return;
  if (revisions.some(card=>!card.manual && (changed || hasUnsavedDraft(card))) && !confirm('Replace the current generated or sample revisions? Your manual notes will be kept.')) return;
  analyzing = true;
  request=new AbortController();
  const timeout=setTimeout(()=>request.abort(new DOMException('Analysis timed out','TimeoutError')),160000);
  $('source').textContent='Reviewing your screen and voice together…';
  $('progress').removeAttribute('data-error');
  $('progress').textContent=revisions.some(c=>!c.manual)
    ?'Checking again. You can add notes while existing requests are locked.'
    :'Checking the recording for requested changes…';
  $('record').disabled = $('open').disabled = $('reset').disabled = true;
  updateAnalysis();
  try {
    const response = await fetch('/api/astra/analyze',{method:'POST',headers:{'X-Cueframe':'analyze'},body:currentFile,signal:request.signal});
    const result = await response.json().catch(()=>null);
    request.signal.throwIfAborted();
    if (!response.ok) throw new Error(result?.error || 'Analysis failed. Please try again.');
    if (!validReview(result?.cards)) throw new Error('The response was incomplete. Your existing notes are safe. Please try again.');
    if (!result.cards.length && revisions.some(card=>!card.manual)) {
      $('progress').textContent='No new requests found. Your previous review has been kept.';
      $('source').textContent='Select a timestamp to check the request against the recording.';
      return;
    }
    revisions = [...result.cards,...revisions.filter(card => card.manual)];
    changed = true;
    selectFilter('all');
    $('progress').textContent=result.cards.length?'':'No clear requests found. Add notes or try speaking closer to the microphone.';
    $('source').textContent = result.cards.length ? 'Select a timestamp to check the request against the recording.' : 'No clear requests found. Pause the recording to add a note.';
  } catch (error) {
    $('source').textContent='The clip is still open. Add notes or retry analysis.';
    $('progress').dataset.error='true';
    $('progress').textContent=request.signal.aborted ?
      (request.signal.reason?.name==='TimeoutError'?'Analysis timed out. Retry when your connection is stable.':'Stopped waiting. The server may still finish this request.') :
      error.name==='TypeError'?'Analysis was interrupted. Check your connection and try again.':error.message || 'Analysis failed. Please try again.';
  } finally {
    clearTimeout(timeout);
    request=null;
    analyzing = false;
    $('record').disabled = $('open').disabled = $('reset').disabled = false;
    updateAnalysis();
  }
};
const sampleRequest = new AbortController();
async function loadSample() {
  // Static hosts may stream the MP4 without supporting byte-range seeks.
  $('player').setAttribute('aria-busy','true');
  playbackReady(false);
  try {
    const signal=sampleRequest.signal;
    // The native media pipeline handles range requests and seeking. In
    // particular, WebKit may reject a large in-memory video on a second read.
    const head=await fetch(video.dataset.sample,{method:'HEAD',signal});
    if(currentFile || signal.aborted)return;
    if(head.ok && head.headers.get('accept-ranges')==='bytes'){
      video.src=video.dataset.sample;
      return;
    }
    const response = await fetch(video.dataset.sample, {signal});
    if (!response.ok) throw new Error('Sample unavailable');
    const sampleVideo = await response.blob();
    if (currentFile) return;
    localUrl = URL.createObjectURL(sampleVideo);
    video.src = localUrl;
  } catch {
    if (currentFile) return;
    video.src = video.dataset.sample;
  }
}
function sampleAvailability() {
  if (currentFile || video.error || !sampleLoaded) return;
  $('source').textContent=!localOnly && available===false?'You can replay this sample. Analysis of new recordings is temporarily unavailable.':
    ceramics?'This sample includes the HTML for the checkout button.':'';
}
async function checkAvailability(){
  available=undefined;
  $('recordAI').disabled=true;
  $('recordAI').hidden=true;
  $('retryRecorder').hidden=true;
  updateAnalysis();
  try{
    const res=await fetch('/api/astra/status',{signal:AbortSignal.timeout(8000),cache:'no-store'});
    const status=res.ok && await res.json();
    localOnly=!!status.localOnly;
    available=!localOnly && status.available===true;
  }catch{available=false}
  $('recordAI').disabled=!available;
  $('retryRecorder').hidden=localOnly || available || $('choices').hidden;
  $('recordAI').hidden=!available;
  $('recordLocal').className=!available?'primary':'outlined';
  $('recordLocal').textContent=localOnly?'Start recording':'Record only';
  $('terms').hidden=!available;
  $('recLimits').hidden=!available;
  $('localInfo').hidden=available;
  if($('recorder').open && !$('setup').hidden && !$('choices').hidden){
    const error=$('recordError');
    if(!error.textContent || error.textContent.startsWith('Automatic analysis')) {
      error.hidden=available || localOnly;
      error.textContent=available || localOnly?'':'Automatic analysis is unavailable. You can still record locally.';
    }
  }
  sampleAvailability();
  updateAnalysis();
}
$('retryStatus').onclick=$('retryRecorder').onclick=checkAvailability;
function openLinkedPreview(){
  if(location.hash==='#preview' && !currentFile && sampleLoaded && video.readyState>=1 && !$('studio').open)inspect();
}
function clearLink(hash){
  if(location.hash===hash)history.replaceState(null,'',location.pathname+location.search);
}
$('studio').addEventListener('close',()=>{
  clearLink('#preview');
  if(currentFile)keepNotes(revisions.map(reviewCard));
});
$('film').addEventListener('close',()=>clearLink('#demo'));
window.addEventListener('hashchange',()=>{
  if(location.hash==='#demo' && !$('film').open) $('watch').click();
  else openLinkedPreview();
});
async function initialize() {
  loadSample();
  showWave();
  render();
  const get = async url => {
    try {
      const response = await fetch(url,{signal:AbortSignal.timeout(8000)});
      if (response.ok) return await response.json();
    } catch {return null;}
  };
  // Service availability must not delay playback or disable the saved reviews.
  checkAvailability();
  const [saved,raw] = await Promise.all([ceramics?null:get('/astra-result.json'),get(ceramics?'/ceramics-analysis.json':'/checkout-analysis.json')]);
  if (raw?.cards?.length && !currentFile) {
    const notes=revisions.filter(card=>card.manual);
    // Preserve the three spoken requests while linking all four verified visual targets.
    if (ceramics) revisions=raw.cards;
    else revisions=[0,2,3].filter(index=>raw.cards[index]).map((index,i)=>({
      ...raw.cards[index],...saved?.cards?.[i],
      related:i===0 && raw.cards[1]?[raw.cards[1]]:[]
    }));
    $('sample').textContent = ceramics?'Sample · 20s':'Sample · 26s';
    revisions.push(...notes);
    sampleLoaded=true;
    render();
    if(video.readyState>=1)openLinkedPreview();
    else video.addEventListener('loadedmetadata',openLinkedPreview,{once:true});
  } else if (!currentFile && !changed) $('source').textContent = 'The sample revisions could not load. Reload to try again.';
  sampleAvailability();
  updateAnalysis();
}
initialize();
setupRecording({
  canReplace:()=>!analyzing && noteChangeAllowed(),
  online:()=>!!available,
  localOnly:()=>localOnly,
  load:(file,auto)=>{
    openFile(file,true,auto);
    if(!auto && $('voiceNotes').checked)writeNotes();
  }
});
lastReview().then(review=>{
  if(!review || currentFile)return;
  const count=review.cards.length;
  $('resumeInfo').textContent=(review.recorded?'Screen review':review.file.name)+' · '+count+(count===1?' note':' notes');
  $('resume').hidden=false;
  $('resumeReview').onclick=()=>{
    if(noteChangeAllowed()){
      changed=false;
      $('note').value='';
      openFile(review.file,review.recorded,false,review.cards);
    }
  };
  $('forgetReview').onclick=()=>{
    if(!confirm('Delete this review from your browser?'))return;
    forget();
    $('resume').hidden=true;
    $('record').focus();
  };
});

$('watch').onclick=()=>{
  video.pause();
  $('film').showModal();
  $('movie').play().catch(()=>{});
};
$('stop').onclick=()=>$('film').close();
$('film').onclose=()=>$('movie').pause();
if(location.hash==='#demo') $('watch').click();

// Preserve the recording and unsaved notes while consulting another page.
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]');
  if (!link || link.hasAttribute('download') || link.origin!==location.origin || link.getAttribute('href').startsWith('#')) return;
  if(link.getAttribute('href')==='/#demo'){
    event.preventDefault();
    $('watch').click();
  } else if(currentFile || changed || $('note').value.trim()){
    link.target='_blank';
    link.rel='noopener';
  }
});

// Phones and browsers without screen capture: lead with opening a file instead.
if(!navigator.mediaDevices?.getDisplayMedia){$('open').className='primary';$('record').className='outlined';}
