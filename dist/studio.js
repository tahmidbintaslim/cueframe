import {delivery,propose} from './checkout.mjs';
import {patch} from './patch.mjs';

const $ = id => document.getElementById(id);
const drafts=new WeakMap();
const savedDrafts=new WeakMap();
export function hasUnsavedDraft(card) {
  const draft=drafts.get(card);
  const saved=savedDrafts.get(card) ?? card;
  return !!draft && (draft.target!==(saved.target??'') || draft.replacement!==(saved.replacement??''));
}
let cards=[], position=0, current, wavefold, settings, proposed, base, replay;
let fileSelection=0,previewProblem='';
let sourceFiles=[], selectedFile, diff, priceMode, express, excluded, view, frameVersion=0;
const player=document.createElement('video');
player.muted=true;
player.playsInline=true;
// WebKit may report seeked yet draw a transparent frame from a detached video.
player.setAttribute('aria-hidden','true');
player.tabIndex=-1;
player.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
document.body.append(player);
const money = cents=>'$'+(cents/100).toFixed(2);
const active = (btn,on)=>$(btn).setAttribute('aria-pressed',String(on));

export function clearFiles() {
  fileSelection++;
  view=null;
  sourceFiles=[];
  selectedFile=null;
  $('files').value='';
  $('path').value='';
  $('repo').value='';
  player.removeAttribute('src');
  player.load();
}

async function frame(card) {
  const version=++frameVersion;
  const canvas=$('shot');
  canvas.width=800;
  const marker=$('mark');
  marker.hidden=true;
  const clip=$('video');
  if (!clip.videoWidth) {
    clip.addEventListener('loadeddata',()=>{if(version===frameVersion)frame(card)},{once:true});
    return;
  }
  canvas.height=Math.round(800*clip.videoHeight/clip.videoWidth);
  const at=Math.max(0,Math.min(clip.duration-0.05,card.frameAt??card.at));
  let painted=false;
  const draw=(source=player)=>{
    if(version!==frameVersion || painted || source.readyState<2 || source.seeking) return;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    if(!ctx.getImageData(10,10,1,1).data[3]) return;
    painted=true;
    if ([card.x,card.y,card.w,card.h].every(Number.isFinite) && card.x>=0 && card.y>=0 &&
        card.w>0 && card.h>0 && card.x+card.w<=101 && card.y+card.h<=101) {
      Object.assign(marker.style,{left:card.x+'%',top:card.y+'%',width:card.w+'%',height:card.h+'%'});
      marker.hidden=false;
    }
  };
  // Prefer the already-decoded frame when the review is paused on its own note.
  if (card.manual && Math.abs(clip.currentTime-at)<0.001) draw(clip);
  if (painted) return;
  const seek=()=>{
    if(version!==frameVersion)return;
    if (Math.abs(player.currentTime-at)<0.001 && player.readyState>=2 && !player.seeking) draw();
    else player.currentTime=Math.max(0,at);
  };
  // A note at the first frame may not trigger a seek when the playhead is already at zero.
  player.onloadeddata=()=>{if (Math.abs(player.currentTime-at)<0.001) draw()};
  player.oncanplay=player.onloadeddata;
  player.onseeked=()=>draw();
  player.onloadedmetadata=seek;
  player.onerror=()=>{
    if(version!==frameVersion)return;
    $('previewFailure').hidden=false;
    $('previewFailure').textContent='The still frame could not load. Choose Replay request to see the recording.';
  };
  if(player.src!==clip.src || player.error) player.src=clip.src;
  else if(player.readyState>=1) seek();
}

function displayPatch(value,note) {
  diff=value;
  $('diffPane').hidden=!value;
  $('savePatch').disabled=!value;
  $('prHelp').hidden=!value;
  $('patchNote').textContent=note;
  $('diff').replaceChildren();
  for (const text of value.split('\n')) {
    const el=document.createElement('span');
    el.textContent=text+'\n';
    if(text.startsWith('+')) el.className='plus';
    if(text.startsWith('-')) el.className='minus';
    $('diff').append(el);
  }
}
function checkout(){
  const chosen=cards.filter(card=>!excluded.has(card));
  proposed=propose(settings,chosen.flatMap(c=>[c,...(c.related||[])]));
  const cart=delivery(priceMode ? proposed : settings,express);
  active('after',priceMode);
  active('before',!priceMode);
  active('standard',!express);
  active('express',express);
  for (const id of ['standard','express']) $(id).querySelector('small').textContent=cart[id];
  $('total').textContent=cart.total===null?'At payment':money(cart.total);
  $('pay').textContent=cart.button;
  $('payNote').textContent='Try both shipping options to check the total.';
  $('include').checked=!excluded.has(current);
  $('checkout').dataset.focus=current.target==='At payment'?'total':current.target==='Continue'?'button':'dates';
  const updated=JSON.stringify(proposed,null,2)+'\n';
  displayPatch(updated===base?'':patch('dist/checkout.json',base,updated),
    chosen.length?chosen.length+' selected · dist/checkout.json · Sample checkout':'Include a fix to download a patch.');
}
$('include').onchange=()=>{
  if ($('include').checked) excluded.delete(current);
  else excluded.add(current);
  priceMode=true;
  checkout();
};
$('before').onclick=()=>{priceMode=false;checkout();};
$('after').onclick=()=>{priceMode=true;checkout();};
$('standard').onclick=()=>{express=false;checkout();};
$('express').onclick=()=>{express=true;checkout();};
$('pay').onclick=()=>{$('payNote').textContent='Payment step reached. This demo never charges a card.';};

function match(reset=false) {
  const old=$('target').value, next=$('replacement').value;
  const matches=sourceFiles.filter(f=>old && f.text.includes(old));
  const matched=matches.length===1?matches[0]:null;
  if(reset || selectedFile!==matched) $('path').value=matched?(matched.path??matched.name):'';
  selectedFile=matched;
  const unique=matched && matched.text.indexOf(old)===matched.text.lastIndexOf(old);
  $('found').textContent=!sourceFiles.length?'No source files selected.':!old?'Enter the control’s original label.':
    !matches.length?'No exact match in these files.':matches.length>1?'Multiple files match. Choose just one.':
    !unique?'Multiple matches. Use a more specific phrase.':
    'One match in '+selectedFile.name+' · line '+(selectedFile.text.split(old)[0].split('\n').length);
  displayPatch('','Enter the new text and match the label in one place.');
  if (!unique || !next.trim() || next===old) return;
  if (/[<>{}`$\\]/.test(next)) return displayPatch('','Use plain text for this replacement.');
  try {
    const after=selectedFile.text.replace(old,()=>next);
    displayPatch(patch($('path').value,selectedFile.text,after),'Review the diff before running git apply --check cueframe.patch.');
  } catch(e) {displayPatch('',e.message);}
}

$('choose').onclick=()=>$('files').click();
$('files').onchange=async()=>{
  const files=Array.from($('files').files);
  $('files').value='';
  if(!files.length) return;
  // Invalidate the previous match before validation or any asynchronous read.
  const selection=++fileSelection;
  sourceFiles=[];
  match(true);
  if(files.length>30 || files.some(f=>f.size>500000 || !/\.(jsx?|tsx?|vue|html|svelte|json|astro)$/i.test(f.name))) {
    $('found').textContent='Choose up to 30 text source files, each under 500 KB.';
    return;
  }
  const version=view;
  $('found').textContent='Reading source files…';
  try {
    const loaded=await Promise.all(files.map(async f=>({name:f.name,text:await f.text()})));
    if (version!==view || selection!==fileSelection) return;
    sourceFiles=loaded;
    match(true);
  } catch {
    if (version===view && selection===fileSelection) $('found').textContent='Could not read these files. Choose them again.';
  }
};
for(const id of ['target','replacement']) $(id).oninput=()=>{
  drafts.set(current,{target:$('target').value,replacement:$('replacement').value});
  match();
};
$('path').oninput=()=>{
  if(selectedFile)selectedFile.path=$('path').value;
  match();
};
$('savePatch').onclick=()=>{
  if(!diff) return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([diff],{type:'text/plain'}));
  a.download='cueframe.patch';
  a.click();
  if(!wavefold) markDraftSaved(current);
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('issue').onclick=()=>{
  const label=wavefold?current.target:$('target').value;
  $('issueTitle').value=current.title.slice(0,200);
  $('issueBody').value=[
    'Recording '+$('moment').textContent.split(' · ')[0],
    current.quote?'“'+current.quote+'”':'',current.detail,
    label?'Visible text — '+label:'',
    !wavefold && $('replacement').value?'Proposed text — '+$('replacement').value:'',
    diff?'File — '+(wavefold?'dist/checkout.json':$('path').value):''
  ].filter(Boolean).join('\n\n').slice(0,1200);
  $('github').showModal();
};
$('dismiss').onclick=()=>$('github').close();
$('issueForm').onsubmit=e=>{
  e.preventDefault();
  const repo=$('repo').value;
  if(!/^[\w-]+\/[\w-][\w.-]*$/.test(repo)) return $('repo').focus();
  const params=new URLSearchParams({title:$('issueTitle').value,body:$('issueBody').value});
  window.open('https://github.com/'+repo+'/issues/new?'+params,'_blank','noopener,noreferrer');
  $('github').close();
};

function show(){
  current=cards[position];
  $('moment').textContent=new Date(current.at*1000).toISOString().slice(14,19)+' · '+(position+1)+' of '+cards.length;
  $('prev').disabled=position===0;
  $('next').disabled=position===cards.length-1;
  $('shot').setAttribute('aria-label',current.manual?'Recording at the selected note':'Recording at the selected request');
  $('heard').hidden=!current.quote;
  $('heard').textContent=current.quote?'“'+current.quote+'”':'';
  $('change').textContent=current.title;
  $('why').textContent=current.detail || '';
  $('diffPane').open=$('prHelp').open=false;
  $('previewFailure').hidden=!previewProblem;
  $('previewFailure').textContent=previewProblem;
  $('checkout').hidden=!wavefold || !settings;
  $('match').hidden=wavefold;
  $('studioTitle').textContent=wavefold?'Preview fixes':'Review the change';
  $('sampleNote').hidden=!wavefold;
  frame(current);
  if(wavefold && !settings) displayPatch('','Close and reopen the preview to retry.');
  else if(wavefold) checkout();
  else {
    const draft=drafts.get(current) ?? current;
    $('target').value=draft.target||'';
    $('replacement').value=draft.replacement||'';
    match(true);
  }
}
$('prev').onclick=()=>{if(position>0){position--;show();}};
$('next').onclick=()=>{if(position<cards.length-1){position++;show();}};
$('exit').onclick=()=>$('studio').close();
$('listen').onclick=()=>{$('studio').close();replay(current.at);};
$('studio').onclose=()=>{view=null; frameVersion++;};
export async function studio(list,chosen,isDemo,play,ceramics=false) {
  $('video').pause();
  view=Symbol();
  const version=view;
  replay=play;
  cards=list;
  wavefold=isDemo;
  position=Math.max(0,cards.indexOf(chosen));
  priceMode=true;
  express=true;
  excluded=new Set();
  previewProblem='';
  settings=null;
  try {
    if (wavefold) {
      const response=await fetch('/checkout.json',{signal:AbortSignal.timeout(6500)});
      if(!response.ok) throw Error('Checkout unavailable');
      const text=await response.text();
      const next=JSON.parse(text);
      if(['standard','express','button'].some(k=>typeof next?.[k]!=='string') ||
         typeof next.includeShipping!=='boolean') throw Error('Incomplete checkout');
      if(version!==view)return;
      base=text;
      settings=next;
    } else if(ceramics && !sourceFiles.length) {
      const sample=await fetch('/ceramics',{signal:AbortSignal.timeout(6500)});
      if (!sample.ok) throw Error('Sample unavailable');
      const text=await sample.text();
      if (version!==view) return;
      sourceFiles=[{name:'dist/ceramics.html',text}];
    }
  } catch {
    if(version!==view)return;
    previewProblem=wavefold?'The example checkout could not load. You can still replay the request or draft an issue.':
      'The example HTML could not load. Choose a local source file to continue.';
  }
  if(version!==view) return;
  show();
  $('studio').showModal();
}

// A review stores only the edited label pair, never selected source files or paths.
export function reviewCard(card) {
  return {...card,...drafts.get(card)};
}
export function markDraftSaved(card) {
  if(drafts.has(card))savedDrafts.set(card,drafts.get(card));
}
