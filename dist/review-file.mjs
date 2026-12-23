// A small, bounded UTF-8 manifest followed by the original video bytes.
// Keep the media as a Blob slice, including when reopening a large recording.
const signature='CUEFRAME';
const maxHeader=2*1024*1024;
const types=['video/mp4','video/webm','video/quicktime'];
function check(ok){
  if(!ok) throw Error('Invalid Cueframe review');
}
function cleanCard(c) {
  check(c && Number.isFinite(c.at) && c.at>=0 && typeof c.title==='string' && c.title.trim());
  const out={at:c.at,title:c.title,manual:!!c.manual,done:!!c.done};
  for(const key of ['label','detail','quote','target','replacement']){
    if(c[key]==null) continue;
    check(typeof c[key]==='string');
    out[key]=c[key];
  }
  check(out.label);
  for(const key of ['frameAt','x','y','w','h']) if(Number.isFinite(c[key]))out[key]=c[key];
  return out;
}
export function bundle(file,cards){
  const type=file.type.split(';')[0] || ({mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm'})[file.name.split('.').pop().toLowerCase()];
  check(types.includes(type) && file.size && cards.length<=2000);
  const header=new TextEncoder().encode(JSON.stringify({
    version:1,name:file.name,type,size:file.size,cards:cards.map(cleanCard)
  }));
  check(header.length<=maxHeader);
  const length=new DataView(new ArrayBuffer(4));
  length.setUint32(0,header.length);
  return new Blob([signature,length,header,file],{type:'application/octet-stream'});
}
export async function unpack(blob){
  const head=await blob.slice(0,12).arrayBuffer();
  check(head.byteLength===12 && new TextDecoder().decode(head.slice(0,8))===signature);
  const n=new DataView(head).getUint32(8);
  check(n<=maxHeader && n+12<blob.size);
  const doc=JSON.parse(await blob.slice(12,12+n).text());
  check(doc.version===1 && types.includes(doc.type) && doc.size===blob.size-12-n);
  check(typeof doc.name==='string' && doc.name.length<=1024 && Array.isArray(doc.cards) && doc.cards.length<=2000);
  const cards=doc.cards.map(cleanCard);
  const file=new File([blob.slice(12+n)],doc.name,{type:doc.type});
  return {file,cards};
}
