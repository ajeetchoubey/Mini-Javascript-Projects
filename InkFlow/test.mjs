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
