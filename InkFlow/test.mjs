import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {initialize,writer} from './dist/model.js';
import {layout} from './dist/render.js';
initialize(readFileSync(new URL('./dist/weights.txt',import.meta.url),'utf8'));
const s={text:'Big dreams start\nwith small steps.',seed:6,style:0,size:74,thick:2,align:1,ink:'#2845b8',mode:0,paper:1,decor:true};
for(let i=0;i<3;i++){
  const draw=writer(6,i);
  for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'){
    const g=draw(c,0);
    assert.ok(g.paths.flat().length&&g.width>0&&Number.isFinite(g.width));
  }
  for(const mode of [0,1,2]){
    const book=layout({...s,style:i,mode});
    for(const page of book.pages)for(const st of page.strokes){
      assert.ok(st.path.every(([x,y])=>x>=0&&x<book.W&&y>=0&&y<book.H));
    }
  }
}
assert.deepEqual(layout(s),layout(s));
assert.notDeepEqual(layout(s),layout({...s,seed:7}));
const many={...s,text:'Test\n'.repeat(64)};
assert.equal(layout({...many,mode:1}).pages.length,3);
assert.ok(layout({...many,mode:2}).pages.length>3);
assert.ok(layout(many).H>900);
assert.equal(layout({...s,text:''}).pages[0].strokes.length,0);
console.log('InkFlow model and layout checks passed');

import {align,timeline,keywords} from './dist/timing.js';
const words=[{text:'Water',start:.2,end:.48},{text:'turns',start:.8,end:1.1},{text:'to',start:1.3,end:1.45},{text:'steam.',start:2.8,end:3.3}];
const narration=words.map(w=>w.text).join(' ');
assert.deepEqual(align(narration,words,4),[.2,.8,1.3,2.8]);
const modified=align('Water turns into hot steam!',words,4);
assert.equal(modified[0],.2);assert.equal(modified.at(-1),2.8);
assert.ok(modified.every((t,i)=>!i||t>modified[i-1]));
assert.deepEqual(align('',words,4),[]);
assert.ok(keywords('Gravity pulls us towards the Earth. Gravity is a force.').has('gravity'));
assert.ok(!keywords('Gravity pulls us towards the Earth.').has('towards'));
assert.deepEqual([...keywords(narration,'Water, STEAM!')],['water','steam']);
for(const tall of [true,false])for(const sketch of ['none','flow','teacher']){
  const settings={...s,mode:2,decor:false,tall,sketch,text:narration,narrated:true,terms:'water',emphasis:'underline'};
  const book=layout(settings),score=timeline(book,narration,words,4);
  assert.equal(book.W,tall?720:1280);
  assert.equal(book.H,tall?1280:720);
  assert.equal(book.words.length,4);
  assert.equal(book.pages[0].marks.length,1);
  assert.equal(score.distance(0),0);
  assert.equal(score.distance(.2),0);
  assert.ok(score.distance(.34)>0);
  assert.equal(score.distance(2),score.distance(2.7));
  assert.equal(score.distance(4),book.total);
  let d=0;
  for(let t=0;t<=4;t+=.01){const val=score.distance(t);assert.ok(val>=d-1e-7);d=val}
}
const hindi=layout({...s,mode:2,tall:true,decor:false,text:'नमस्ते दुनिया।'});
assert.equal(hindi.pages.flatMap(p=>p.strokes).length,2);
const long=layout({...s,mode:2,tall:true,sketch:'flow',text:narration.repeat(8)});
assert.ok(long.pages.length>1);
assert.ok(long.words.every((w,i)=>w.to>w.from&&(!i||long.words[i-1].to<=w.from)));
console.log('Voice synchronization, transcript edits, keywords, Shorts and Hindi layout passed');

import {loadAkshar,shape,sampleStyle,aksharWriter} from './dist/akshar.js?v=ak2';
import {closest} from './dist/match.js?v=ak2';
await loadAkshar(readFileSync(new URL('./dist/akshar.txt',import.meta.url),'utf8'));
import {loadGlyphs,generateGlyph} from "./dist/glyphs.js";
const classes=await loadGlyphs(readFileSync(new URL("./dist/glyphs.txt",import.meta.url),"utf8"));
const phrase='नमस्ते दुनिया। शिक्षा विद्यालय पढ़ाई पेड़ हिंदी माँ किताब प्रश्न स्वास्थ्य स्क्रीन राष्ट्र मित्र श्री कृष्ण क्षत्रिय ज्ञान गुरुत्वाकर्षण ०१२३४५६७८९।';
assert.equal(shape('कि').length,1);
assert.equal(shape('क्‍ष'),null);
assert.equal(shape('क्षि').length,1);
assert.deepEqual(shape('फ़िल्म'),shape('फ़िल्म'));
assert.ok(shape('कृष्ण').length===2);
assert.ok(shape('विद्यार्थी').length===3);
assert.equal(shape('x'),null);
assert.deepEqual(sampleStyle(77),sampleStyle(77));
assert.notDeepEqual(sampleStyle(0),sampleStyle(77));
for(const token of phrase.split(' '))assert.ok(shape(token),token);
const demo=layout({...s,text:phrase});
assert.deepEqual(demo,layout({...s,text:phrase}));
assert.notDeepEqual(demo,layout({...s,text:phrase,seed:777}));
const traced=aksharWriter(12,1)('क',0,100)[0].paths;
assert.deepEqual(closest(traced),{seed:12,style:1,loss:0});
assert.equal(closest([[[0,0],[0,1]]]),null);
for(const style of [0,1,2])for(const mode of [0,1,2])for(const tall of [false,true]){
  const text=phrase+' आज हम Physics सीखेंगे। क-ख, कक्षा!\n'+'शिक्षा'.repeat(15);
  const b=layout({...s,text,mode,style,tall,size:104,decor:false,emphasis:'highlight',terms:'शिक्षा'});
  assert.ok(b.pages[0].strokes.length>1);
  for(const p of b.pages)for(const st of p.strokes){
    assert.ok(!st.fallback,st.fallback);
    for(const [x,y] of st.path)assert.ok(x>=0&&x<b.W&&y>=0&&y<b.H,[style,mode,x,y]);
  }
  assert.ok(b.words.every((w,i)=>w.to>w.from&&(!i||b.words[i-1].to<=w.from)));
  assert.equal(b.words.length,text.match(/\S+/gu).length);
}
const voiced=layout({...s,mode:2,tall:true,text:'नमस्ते दुनिया।',narrated:true,decor:false});
const score=timeline(voiced,'नमस्ते दुनिया।',[{text:'नमस्ते',start:0,end:.5},{text:'दुनिया।',start:1,end:1.8}],2);
assert.equal(score.distance(.8),voiced.words[0].to);
assert.equal(score.distance(1),voiced.words[1].from);
assert.ok(score.distance(1.4)>voiced.words[1].from);
assert.equal(score.distance(2),voiced.total);
console.log('Akshar strokes, conjuncts, style inference, matching, layout and narration passed');
import {splitRuns} from './dist/personal.js';
assert.equal(classes.length,46);
for(const key of classes){
  const a=generateGlyph(key,[0,0,0,0,0]);
  assert.ok(a.length&&a.every(p=>p.length>=4&&p.every(Number.isFinite)),key);
  assert.notDeepEqual(a,generateGlyph(key,[.8,-1,.6,.3,-.2]),key);
}
assert.notDeepEqual(layout({...s,text:'क',glyphs:true}),layout({...s,text:'क',glyphs:false}));
const trace=[[[0,44],[10,0],[30,43]],[[5,18],[20,17]]];
const samples=new Map(['क','शिक्षा','A','Hello'].map(x=>[x,trace]));
assert.deepEqual(splitRuns('शिक्षा।',samples),['शिक्षा','।']);
assert.deepEqual(splitRuns('किताब',samples),['किताब']);
assert.deepEqual(splitRuns('BAA',samples),['B','A','A']);
for(const mode of [0,1,2])for(const text of samples.keys()){
  const t={...s,text,mode,samples,decor:false};
  const book=layout(t);
  assert.equal(book.pages[0].strokes.length,2);
  assert.deepEqual(book,layout({...t,seed:777}));
  assert.notDeepEqual(book,layout({...t,samples:null}));
}
console.log('All 46 learned shapes, saved samples, script boundaries and output modes passed');
