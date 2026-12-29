// Turn timed words into review notes. No network, no browser APIs: the speech
// worker and the unit tests both use this file.
const verbs='add|align|break|bring|bump|capitali[sz]e|center|centre|change|check|clean|combine|cut|darken|decrease|delete|disable|drop|enable|enlarge|fix|get rid|group|hide|highlight|include|increase|keep|leave|lighten|link|lose|lower|make|merge|move|open|pick|place|pull|push|put|raise|reduce|remove|rename|reorder|replace|resize|reword|rewrite|round|separate|set|shorten|show|shrink|simplify|sort|split|start|stop|swap|switch|take|tighten|try|turn|update|use|widen|write';
const request=new RegExp(
  // An instruction at the start of a sentence or clause…
  `(?:^|[,;:]\\s+)(?:(?:okay|ok|so|and|then|also|now|next|here|please|just|maybe|let's|let’s)[, ]+)*(?:please\\s+)?(?:${verbs})\\b`+
  // …or a sentence that asks for something.
  `|\\b(?:please|should(?:n['’]t)?|needs?|must|has to|have to|can (?:we|you)|could (?:we|you)|let['’]s|instead|would (?:like|prefer)|don['’]t (?:show|use|put)|want (?:this|that|it|the|these|those|you))\\b`,'i');
const longPause=1.5;
// The model marks a word slightly late. Start the replay just before it.
const lead=.5;

export const isRequest=text=>request.test(text.trim());

function sentences(words){
  const out=[];
  let row,open=false,last=-Infinity;
  for(const word of words){
    if(!word.text.trim())continue;
    const gap=word.start-last;
    if(!open || gap>longPause){
      row={start:word.start,text:'',gap};
      out.push(row);
    }
    row.text+=word.text;
    last=word.end;
    open=!/[.?!]["'”’)]*$/.test(word.text);
  }
  return out;
}
function heading(text){
  const clean=text.trim().replace(/^(?:(?:um+|uh+|okay|ok|so|alright)\b[, ]*)+/i,'').replace(/\.$/,'')||text.trim();
  return clean[0].toUpperCase()+clean.slice(1);
}
// One note per request. Whatever is said around it, without a long pause, becomes
// its details, so nothing the reviewer said is dropped.
export function toCards(words){
  const cards=[];
  let group=[];
  const flush=()=>{
    const starts=group.flatMap((s,i)=>isRequest(s.text) && !(i && /^\s*it\b/i.test(s.text))?[i]:[]);
    if(!starts.length)starts.push(0);
    starts.forEach((from,i)=>{
      const rest=group.slice(from+1,starts[i+1]);
      if(!i)rest.unshift(...group.slice(0,from));
      cards.push({at:Math.max(0,Math.round((group[from].start-lead)*100)/100),label:'Voice',manual:true,
        title:heading(group[from].text),detail:rest.map(s=>s.text.trim()).join(' ')});
    });
    group=[];
  };
  for(const s of sentences(words)){
    if(group.length && s.gap>longPause)flush();
    group.push(s);
  }
  if(group.length)flush();
  return cards;
}

const loudness=(audio,from,to)=>{
  let sum=0;
  for(let i=from;i<to;i++)sum+=audio[i]*audio[i];
  return Math.sqrt(sum/Math.max(1,to-from));
};
// The speech model hears at most 30 seconds at once. Cut at the quietest moment
// near the end of each stretch, and leave out silence: the model invents words for it.
export function stretches(audio,rate=16000){
  const step=rate/10,out=[];
  for(let start=0;start<audio.length;){
    let end=Math.min(audio.length,start+28*rate);
    if(end<audio.length){
      let quiet=Infinity,cut=end;
      for(let at=end-10*rate;at<end;at+=step){
        const level=loudness(audio,at,at+step);
        if(level<quiet){quiet=level;cut=at+step/2}
      }
      end=cut;
    }
    let peak=0;
    for(let at=start;at<end;at+=step)peak=Math.max(peak,loudness(audio,at,Math.min(end,at+step)));
    if(peak>.004)out.push([start,end]);
    start=end;
  }
  return out;
}
export function peaks(audio,count=180){
  const size=Math.max(1,Math.floor(audio.length/count));
  const levels=Array.from({length:count},(_,i)=>loudness(audio,i*size,Math.min(audio.length,(i+1)*size)));
  const top=Math.max(...levels,.01);
  return levels.map(l=>Math.round(4+26*Math.sqrt(l/top)*(l>.002)));
}
