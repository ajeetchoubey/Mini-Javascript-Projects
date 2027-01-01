import {aksharWriter} from './akshar.js?v=ak2';

// Center a trace without removing its aspect ratio or lean. Sample by path
// length instead of input event count so pauses do not overweight a point.
function signature(paths){
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const path of paths)for(const [x,y] of path){
    l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
  }
  if(r<=l||b<=t)return null;
  const scale=23/Math.max(r-l,b-t);
  const bins=new Float32Array(28*28);
  for(const path of paths){
    for(let k=1;k<path.length;k++){
      const [x,y]=path[k-1],dx=path[k][0]-x,dy=path[k][1]-y;
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*scale*2));
      for(let j=0;j<=n;j++){
        const u=(x+dx*j/n-(l+r)/2)*scale+13.5;
        const v=(y+dy*j/n-(t+b)/2)*scale+13.5;
        for(let a=Math.round(u)-2;a<=Math.round(u)+2;a++)
          for(let q=Math.round(v)-2;q<=Math.round(v)+2;q++){
            const idx=q*28+a;
            bins[idx]=Math.max(bins[idx],1-((a-u)**2+(q-v)**2)/6);
          }
      }
    }
  }
  return bins;
}
export function closest(trace,natural=true){
  const target=signature(trace);
  if(!target)return null;
  let best={loss:Infinity};
  for(let style=0;style<3;style++)for(let seed=0;seed<96;seed++){
    const ref=signature(aksharWriter(seed,style,natural)('क',0,100)[0].paths);
    let loss=0;
    for(let j=0;j<ref.length;j++)loss+=(ref[j]-target[j])**2;
    if(loss<best.loss)best={style,seed,loss};
  }
  return best;
}
export function bindPad(apply,model){
  const $=id=>document.getElementById(id);
  const dialog=$('matchDialog'),pad=$('pad'),ctx=pad.getContext('2d');
  let paths=[],pointer=null;
  const point=e=>{
    const box=pad.getBoundingClientRect();
    return [(e.clientX-box.left)/box.width*pad.width,(e.clientY-box.top)/box.height*pad.height];
  };
  function clear(){
    paths=[];pointer=null;
    ctx.clearRect(0,0,pad.width,pad.height);
    $('matchApply').disabled=true;
    $('matchHelp').textContent='Draw क with your finger, mouse or pen.';
  }
  $('matchOpen').onclick=()=>{clear();dialog.showModal()};
  $('matchClear').onclick=clear;
  $('matchClose').onclick=()=>dialog.close();
  dialog.onclose=clear;
  pad.onpointerdown=e=>{
    if(pointer!==null||e.button!==0)return;
    pointer=e.pointerId;pad.setPointerCapture(pointer);
    const p=point(e);paths.push([p]);
    ctx.lineCap='round';ctx.lineWidth=8;ctx.strokeStyle='#2845b8';
    ctx.beginPath();ctx.moveTo(...p);
  };
  pad.onpointermove=e=>{
    if(e.pointerId!==pointer)return;
    const p=point(e);
    paths.at(-1).push(p);ctx.lineTo(...p);ctx.stroke();
  };
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
    if(e.pointerId!==pointer)return;
    pointer=null;
    $('matchApply').disabled=!paths.some(p=>p.length>2);
  };
  $('matchApply').onclick=()=>{
    const xy=paths.flat(),span=i=>Math.max(...xy.map(p=>p[i]))-Math.min(...xy.map(p=>p[i]));
    if(span(0)<50||span(1)<50){$('matchHelp').textContent='Please draw a larger क in the box.';return}
    const match=closest(paths,model());
    if(match){dialog.close();apply(match)}
  };
}
