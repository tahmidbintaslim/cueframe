import test from 'node:test';
import assert from 'node:assert/strict';
import {toCards,stretches,peaks,isRequest} from '../dist/voice-notes.mjs';
// "3.8 Show" is the format the timings below were captured in from the sample recordings.
const words=text=>text.trim().split(/\s+(?=\d+\.?\d*\s)/).map(p=>{
  const [,start,word]=/^(\S+)\s+(.+)$/.exec(p);
  return {start:+start,end:+start+.3,text:' '+word};
});
const checkout=words("0.58 I'm 0.86 buying 1.14 these 1.42 headphones 1.92 for 2 a 2.3 birthday. 3.8 Show 3.9 me 4.04 when 4.16 they'll 4.52 arrive. 5.86 Dates 6.2 make 6.38 it 6.72 easier. 10.7 When 10.84 I 11 pick 11.4 Express, 12.1 add 12.22 the 12.34 $12 13.06 to 13.18 my 13.44 total 13.76 right 14.06 here. 15.28 I 15.42 want 15.56 to 15.68 see 15.82 what 15.9 I'll 16.08 pay. 19.74 Change 20.12 this 20.36 button 20.7 to 21.02 continue 21.22 to 21.38 payment. 22.86 That 23.04 way, 23.42 I 23.56 know.");
test('one note per spoken request, with the reasoning kept as details',()=>{
  assert.deepEqual(toCards(checkout).map(c=>[c.at,c.title,c.detail]),[
    [3.3,'Show me when they\'ll arrive',"I'm buying these headphones for a birthday. Dates make it easier."],
    [10.2,'When I pick Express, add the $12 to my total right here',"I want to see what I'll pay."],
    [19.24,'Change this button to continue to payment','That way, I know.']
  ]);
});
test('feedback without an instruction still becomes a note',()=>{
  const cards=toCards(words('1 This 1.3 is 1.6 confusing. 9 Um, 9.4 the 9.7 price 10 looks 10.3 wrong'));
  assert.deepEqual(cards.map(c=>[c.at,c.title]),[[.5,'This is confusing'],[8.5,'The price looks wrong']]);
  assert.deepEqual(toCards([]),[]);
});
test('a follow-up about the same thing stays with its request',()=>{
  const cards=toCards(words('1 Put 1.3 this 1.6 in 1.9 bold. 2.3 It 2.6 should 2.9 stand 3.2 out. 3.6 Then 3.9 move 4.2 the 4.5 logo.'));
  assert.deepEqual(cards.map(c=>c.title),['Put this in bold','Then move the logo']);
  assert.equal(cards[0].detail,'It should stand out.');
});
test('requests are recognised by how they are phrased',()=>{
  for(const text of ['Make this bigger.','Okay, now rename the tab','Can we lose the banner?','This should be blue.','I want this on the left'])assert(isRequest(text),text);
  for(const text of ['That way, I know.','I want to see the total.','Dates make it easier.'])assert(!isRequest(text),text);
});
test('long audio is cut in the quiet parts and silence is skipped',()=>{
  const rate=1000,audio=new Float32Array(90*rate);
  for(let i=0;i<50*rate;i++)audio[i]=Math.floor(i/rate)===22?0:.2;
  const parts=stretches(audio,rate);
  assert.equal(parts[0][0],0);
  assert(parts[0][1]>=22*rate && parts[0][1]<=23*rate,'cut at '+parts[0][1]);
  assert(parts.every(([a,b])=>b-a<=28*rate));
  assert(parts.at(-1)[0]<50*rate,'silence was kept');
  assert.deepEqual(stretches(new Float32Array(5000),rate),[]);
  const bars=peaks(audio,90);
  assert.equal(bars.length,90);
  assert(bars[5]>20 && bars[80]===4);
});
