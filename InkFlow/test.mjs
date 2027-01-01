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
