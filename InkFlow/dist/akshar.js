import {generateGlyph} from './glyphs.js';
// Akshar • Devanagari stroke rendering. Licensing in akshar-credits.txt.
import weights from './style-model.js';

let atlas;
export async function loadAkshar(encoded){
  const bytes=Uint8Array.from(atob(encoded.trim()),c=>c.charCodeAt(0));
  const raw=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const [marks,bases,tables,edits,runs,strokes]=await new Response(raw).json();
  atlas={marks,bases,tables,edits,runs,strokes};
  independent.clear();
  for(const key of [...'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह०१२३४५६७८९','क्ष','त्र','ज्ञ']){
    const base=bases[key];
    if(base.length===2)independent.set(runs[base[0]][0],key);
  }
}
const [W,V]=weights.map(([scale,q])=>Float32Array.from(q,x=>x*scale));
const clip=x=>Math.max(-2,Math.min(2,x));
function noise(seed){
  let state=seed|0;
  return ()=>{
    state=(Math.imul(state,1664525)+1013904223)|0;
    return (state>>>0)/4294967296;
  };
}
// Integrate a cosine-schedule velocity model backwards through 16 steps.
export function sampleStyle(seed){
  const rand=noise(seed);
  const x=Array.from({length:6},()=>Math.sqrt(-2*Math.log(1-rand()))*Math.cos(2*Math.PI*rand()));
  const h=new Float32Array(48),dt=Math.PI/32;
  for(let step=16;step>0;step--){
    const t=step*dt;
    const a=[...x,t,Math.cos(2*t),Math.sin(2*t),Math.cos(4*t),1];
    for(let i=0;i<48;i++){
      let sum=0;
      for(let j=0;j<a.length;j++)sum+=W[j*48+i]*a[j];
      h[i]=Math.tanh(sum);
    }
    for(let j=0;j<6;j++){
      let velocity=0;
      for(let i=0;i<48;i++)velocity+=h[i]*V[i*6+j];
      x[j]=x[j]*Math.cos(dt)-velocity*Math.sin(dt);
    }
  }
  return x.map(clip);
}

const independent=new Map();
const syllable=/[क-हक़-य़]़?(?:्[क-हक़-य़]़?)*|[अ-औॐ०-९।॥]/uy;
const vowel=/्|[ािीुूृॄॅेैॉोौ]?[ंँः]?/uy;
// Never split a conjunct in the middle. Unsupported runs use InkFlow's
// whole-word fallback, which retains browser shaping.
export function shape(text){
  if(!atlas)return null;
  const {marks,bases,tables,edits,runs}=atlas;
  text=text.normalize('NFC');
  let i=0;
  const clusters=[];
  while(i<text.length){
    syllable.lastIndex=i;
    const key=syllable.exec(text)?.[0];
    if(!key||!Object.hasOwn(bases,key))return null;
    vowel.lastIndex=syllable.lastIndex;
    const suffix=vowel.exec(text)[0];
    i=vowel.lastIndex;
    const base=bases[key],index=marks.indexOf(suffix);
    if(index<0||suffix&&/[०-९।॥]/u.test(key))return null;
    const ids=edits[tables[base.at(-1)][index]];
    clusters.push(ids.map(j=>runs[j<0?base[-j-1]:j]));
  }
  return clusters;
}
export function aksharWriter(seed,style,natural=true){
  const shared=sampleStyle(seed*919+171),pal=[];
  return function draw(text,position,limit){
    const clusters=shape(text);
    if(!clusters)return null;
    const variant=position%23;
    const local=pal[variant]??=sampleStyle(seed*757+variant*14771);
    const [width,lean,density,bow,center,balance]=shared.map((v,i)=>clip(.82*v+.32*local[i]));
    const sx=23.6*(1+.065*width)*[1,.96,1.06][style];
    const sy=23.6*(1-.032*center);
    const slant=[-.085,.12,-.15][style]+.052*lean;
    const weight=(1+.072*density)*[.79,.78,.71][style];
    const rand=noise(seed*15121+position*1453);
    const phase=rand()*6,baseShift=rand()*.7-.35;
    const result=[];
    let pen=0,body=[],top=[];
    function flush(){
      if(!pen)return;
      const paths=body.concat(top);
      // Shrink a single very wide conjunct only if it cannot fit a line.
      const fit=Math.min(1,limit/(pen*sx+3));
      if(fit<1)for(const p of paths)for(const pt of p)pt[0]*=fit;
      result.push({paths,weight,width:(pen*sx+3)*fit});
      pen=0;body=[];top=[];
    }
    for(const group of clusters){
      const advance=group.reduce((sum,g)=>sum+g[3]/1000,0);
      if((pen+advance)*sx+3>limit)flush();
      for(const [gid,dx,dy,w] of group){
        const key=natural&&independent.get(gid);
        const sampled=key&&w>0&&generateGlyph(key,Array.from({length:5},(_,i)=>
          clip(.48*shared[i]+.28*local[i]+.85*(rand()-.5))),w);
        for(const raw of sampled||atlas.strokes[gid]){
          const p=[];
          let headline=true;
          for(let i=0;i<raw.length;i+=2){
            const u=pen+(raw[i]+dx)/1000,v=(raw[i+1]+dy)/1000;
            if(v>-.50||v<-.73)headline=false;
            // Warp the entire word continuously so attached marks stay joined.
            const x=sx*u-sy*slant*v+bow*.44*Math.sin(5*v)+.15*Math.sin(13*v+phase+u);
            const y=sy*v+baseShift+.31*Math.sin(2.1*u+phase)+.14*Math.sin(8*u+v)+balance*.32*Math.sin(5*v);
            p.push([x,y]);
          }
          if(headline&&p.at(-1)[0]<p[0][0])p.reverse();
          (headline?top:body).push(p);
        }
        pen+=w/1000;
      }
    }
    flush();
    return result.length?result:null;
  };
}
