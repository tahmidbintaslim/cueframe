// A review as one HTML file: the video, the notes and a small player. It opens in
// any browser, offline, without Cueframe.
const escape=text=>text.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';');
const base64=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.slice(reader.result.indexOf(',')+1));
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(file);
});
export async function sharePage(title,file,cards) {
  const notes=cards.map(({at,title,detail,quote,target,replacement,done})=>({at,title,detail,quote,target,replacement,done:!!done}));
  const type=file.type.split(';')[0]||'video/mp4';
  return new Blob([page(escape(title),JSON.stringify({type,notes}).replace(/</g,'\\u003c')),await base64(file),'</script>\n'+script+'</body>\n</html>\n'],{type:'text/html'});
}
const page=(title,data)=>`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
*{box-sizing:border-box}
:root{color-scheme:dark}
body{margin:0;background:#101019;color:#f3f1fb;font:16px/1.5 Inter,system-ui,sans-serif}
main{max-width:1280px;margin:auto;padding:28px 24px;display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:24px;align-items:start}
header{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:baseline;justify-content:space-between}
h1{font-size:24px;line-height:1.25;margin:0;letter-spacing:-.02em;overflow-wrap:anywhere}
header p,footer{margin:0;color:#aaa6bf;font-size:14px}
.stage{position:sticky;top:20px}
video{display:block;width:100%;max-height:78vh;background:#000;border-radius:12px}
ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}
li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;padding:14px;background:#1b1a27;border:1px solid #302f42;border-radius:10px;transition:border-color .18s cubic-bezier(.23,1,.32,1)}
li.now{border-color:#c8baff}
li button{all:unset;cursor:pointer;overflow-wrap:anywhere}
li button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #c8baff;outline-offset:3px;border-radius:4px}
time{display:inline-block;font:600 13px ui-monospace,Menlo,Consolas,monospace;color:#c8baff;margin-bottom:2px}
b{display:block;font-weight:600}
small{display:block;font-size:14px;color:#c2bfd3;margin-top:4px}
input{width:20px;height:20px;margin:2px 0 0;accent-color:#8b74f5}
li:has(:checked) b{text-decoration:line-through;color:#aaa6bf}
footer{grid-column:1/-1}
a{color:#c8baff}
@media(max-width:860px){main{grid-template-columns:minmax(0,1fr);padding:16px;gap:16px}.stage{top:0;z-index:1;margin:0 -16px;background:#101019}video{border-radius:0;max-height:46vh}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
</head>
<body>
<main>
<header><h1>${title}</h1><p id="count"></p></header>
<div class="stage"><video id="video" controls playsinline aria-label="${title}"></video></div>
<ol id="notes" aria-label="Notes"></ol>
<footer>Choose a note to play that moment. Made with <a href="https://cueframe.tahmid.space">Cueframe</a>.</footer>
</main>
<noscript><p style="padding:24px">Open this file in a web browser with JavaScript on to play the review.</p></noscript>
<script type="application/json" id="data">${data}</script>
<script type="text/plain" id="clip">`;
const script=`<script>
const $=id=>document.getElementById(id),video=$('video'),{type,notes}=JSON.parse($('data').textContent);
const clip=$('clip').textContent,parts=[];
for(let i=0;i<clip.length;i+=1048576){
  const text=atob(clip.slice(i,i+1048576)),bytes=new Uint8Array(text.length);
  for(let j=0;j<text.length;j++)bytes[j]=text.charCodeAt(j);
  parts.push(bytes);
}
$('clip').remove();
video.src=URL.createObjectURL(new Blob(parts,{type}));
const stamp=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':');
const add=(parent,tag,text)=>{const el=document.createElement(tag);if(text)el.textContent=text;parent.append(el);return el};
const count=()=>{$('count').textContent=notes.filter(n=>n.done).length+' of '+notes.length+' done'};
const rows=notes.map(note=>{
  const row=add($('notes'),'li'),done=add(row,'input'),go=add(row,'button');
  done.type='checkbox';done.checked=note.done;done.setAttribute('aria-label','Done: '+note.title);
  done.onchange=()=>{note.done=done.checked;count()};
  add(go,'time',stamp(note.at));add(go,'b',note.title);
  if(note.quote)add(go,'small','“'+note.quote+'”');
  if(note.detail)add(go,'small',note.detail);
  if(note.target&&note.replacement)add(go,'small','“'+note.target+'” → “'+note.replacement+'”');
  go.onclick=()=>{video.currentTime=note.at;video.play().catch(()=>{})};
  return row;
});
video.ontimeupdate=()=>{const now=notes.findLastIndex(n=>n.at<=video.currentTime+.03);rows.forEach((row,i)=>row.classList.toggle('now',i===now))};
count();
</script>
`;
