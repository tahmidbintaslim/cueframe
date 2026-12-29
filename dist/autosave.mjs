// One review is kept in this browser so a refresh or a crash cannot lose it.
// Nothing leaves the device. The newest opened recording replaces the previous one.
const week=7*24*60*60*1000;
const largest=300*1000*1000;
let current;
async function store(work) {
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('cueframe',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('review');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('review','readwrite');
      const result={};
      work(tx.objectStore('review'),result);
      tx.oncomplete=()=>resolve(result);
      tx.onerror=tx.onabort=()=>reject(tx.error);
    });
  } finally {db.close()}
}
export async function keep(file,recorded,cards) {
  const id=current=crypto.randomUUID();
  try {
    await store(s=>{
      s.clear();
      if(file.size>largest)return;
      s.put({id,file,recorded,saved:Date.now()},'file');
      s.put({id,cards},'notes');
    });
    return file.size<=largest && current===id;
  } catch {return false}
}
export function keepNotes(cards) {
  const id=current;
  if(!id)return;
  store(s=>{
    // Another tab may have opened a different recording since.
    s.get('file').onsuccess=e=>{if(e.target.result?.id===id)s.put({id,cards},'notes')};
  }).catch(()=>{});
}
export async function lastReview() {
  try {
    const {file,notes}=await store((s,out)=>{
      s.get('file').onsuccess=e=>{out.file=e.target.result};
      s.get('notes').onsuccess=e=>{out.notes=e.target.result};
    });
    if(!file || Date.now()-file.saved>week)return void(file && await forget());
    return {...file,cards:notes?.id===file.id?notes.cards:[]};
  } catch {return}
}
export async function forget() {
  current=null;
  await store(s=>s.clear()).catch(()=>{});
}
