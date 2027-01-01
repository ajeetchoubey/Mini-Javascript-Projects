import {sampleGlyph,splitRuns} from './personal.js';
import {writer} from './model.js';
import {clean,keywords} from './timing.js';
import {sketch} from './illustrations.js';
import {aksharWriter} from './akshar.js?v=ak2';
let measure;
function wordGlyph(token){
  if(typeof document!=='undefined'){
    measure??=document.createElement('canvas').getContext('2d');
    measure.font='20px sans-serif';
    return {fallback:token,width:Math.max(8,measure.measureText(token).width+2)};
  }
  return {fallback:token,width:token.length*13};
}
export function layout(s){
  const doc=s.mode===1,video=s.mode===2;
  const tall=video&&s.tall,illustrated=video&&s.sketch&&s.sketch!=='none';
  const W=doc?1240:tall?720:video?1280:1440;
  let H=doc?1754:tall?1280:video?720:900;
  const scale=s.size/20*(doc?.49:tall?.71:1),gap=scale*36;
  const margin=W*(s.paper===1&&!s.board?.108:.075),limit=W-margin*2;
  const letter=writer(s.seed,s.style);
  let hindi;
  let index=0,line={items:[],width:0},spaces=0;
  const lines=[];
  function newline(){lines.push(line);line={items:[],width:0};spaces=0}
  const text=s.text.replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-');
  const words=[],keys=video&&s.emphasis!=='off'?keywords(text,s.terms):new Set();
  const tokens=text.match(/\n|[^\S\n]+|[^\s]+/gu)||[];
  for(const token of tokens){
    if(token==='\n'){newline();continue}
    if(/^\s/.test(token)){spaces+=token.length*10*scale;continue}
    const id=words.length;
    words.push({token});
    const chars=[];
    for(const run of splitRuns(token,s.samples)){
      if(s.samples?.has(run)){
        chars.push(sampleGlyph(run,s.samples.get(run),limit/scale));index++;continue;
      }
      if(/[\u0900-\u097f]/u.test(run)){
        hindi??=aksharWriter(s.seed,s.style,s.glyphs);
        const strokes=hindi(run,index++,limit/scale);
        chars.push(...(strokes||[wordGlyph(run)]));
      }else for(const c of run)chars.push(letter(c,index++));
    }
    for(let j=0;j<chars.length;j++)if(chars[j].width*scale>limit)chars[j]={...chars[j],width:limit/scale};
    const width=chars.reduce((v,c)=>v+c.width*scale,0);
    if(line.width+spaces+width>limit && line.width)newline();
    if(line.width+spaces+chars[0].width*scale>limit)spaces=0;
    line.width+=spaces; spaces=0;
    for(const char of chars){
      const width=char.width*scale;
      if(line.width+width>limit&&line.width)newline();
      line.items.push({char,left:line.width,id});line.width+=width;
    }
  }
  newline();
  const deco=s.decor&&!illustrated;
  const pad=doc?100:deco?H*.22:tall?135:H*.08;
  const reserve=illustrated?(tall?235:145):0;
  if(!doc&&!video)H=Math.max(H,2*Math.ceil((lines.length*gap+2*pad)/2));
  const per=s.mode?Math.max(1,Math.floor((H-pad*2-reserve)/gap)):lines.length;
  const pages=[];
  for(let i=0;i<lines.length;i+=per){
    const group=lines.slice(i,i+per);
    let baseline=doc?pad+gap*.76:(H-reserve-group.length*gap)/2+gap*.72;
    const page={baseline,strokes:[],marks:[],length:0,start:pages.at(-1)?.end||0};
    function add(path,weight,ink=s.ink,fill=null,fallback=null){
      const distances=[0];
      let length=0;
      for(let j=1;j<path.length;j++){
        length+=Math.hypot(path[j][0]-path[j-1][0],path[j][1]-path[j-1][1]);
        distances.push(length);
      }
      const span=Math.max(8,length);
      page.strokes.push({path,distances,span,ink,weight,fill,fallback,offset:page.length});
      page.length+=span+6;
    }
    for(const row of group){
      const left=[margin,(W-row.width)/2,W-margin-row.width][s.align];
      let mark;
      for(const {char,left:x,id} of row.items){
        const word=words[id];
        word.from??=page.start+page.length;
        if(keys.has(clean(word.token))){
          if(mark?.id!==id){
            mark={id,x:left+x,y:baseline,start:page.length};
            page.marks.push(mark);
          }
          mark.right=left+x+char.width*scale;
        }
        const width=s.thick*scale*(char.weight||1)*(s.style===2?1.38:1);
        if(char.fallback)add([[left+x,baseline],[left+x+scale*char.width,baseline]],width,s.ink,null,char.fallback);
        else for(const path of char.paths)add(path.map(([u,v])=>[left+x+u*scale,baseline+v*scale]),width);
        word.to=page.start+page.length;
        if(mark?.id===id)mark.end=page.length;
      }
      baseline+=gap;
    }
    page.content=page.length;
    if(deco&&page.strokes.length)decorate(add,W,H,s.ink,doc);
    page.length+=250;page.end=page.start+page.length;
    pages.push(page);
  }
  return {W,H,gap,pages,words,total:pages.at(-1).end,scale};
}
function decorate(add,W,H,ink,doc){
  const f=Math.min(W/1440,H/900,doc?.55:1);
  function star(x,y,r){
    const points=[[0,-1],[.18,-.32],[.32,-.17],[.98,0],[.35,.16],[.19,.31],[.02,1],[-.16,.36],[-.32,.19],[-.93,.02],[-.32,-.16],[-.16,-.31],[0,-1]];
    add(points.map(([u,v])=>[x+r*u*f,y+r*v*f]),4*f,ink,'#ffdd68');
  }
  star(W*.175,doc?50:Math.min(155,H*.17),42);star(W*.218,doc?68:Math.min(115,H*.13),20);
  const X=W*.83,Y=doc?H-55:H-Math.min(132,H*.16);
  const plane=p=>p.map(([x,y])=>[X+x*f,Y+y*f]);
  const line=p=>add(plane(p),4.6*f,ink);
  const curve=(a,b,c,d)=>Array.from({length:41},(_,i)=>{
    const t=i/40,k=1-t;
    return a.map((x,j)=>x*k**3+3*b[j]*t*k*k+3*c[j]*k*t*t+d[j]*t**3);
  });
  const trail=[...curve([-340,18],[-215,128],[-106,-13],[-163,-12]),...curve([-163,-12],[-212,-12],[-159,113],[-24,24])];
  for(let i=0;i<trail.length-2;i+=4)line(trail.slice(i,i+3));
  line([[-54,-9],[88,-67],[49,40],[-11,9],[-54,-9]]);
  line([[-11,9],[88,-67],[5,17],[-3,49],[-11,9]]);
  line([[-3,49],[23,27]]);
}
export function render(ctx,book,s,num,progress=1){
  const {W,H,gap,pages,scale}=book,page=pages[num];
  ctx.clearRect(0,0,W,H);
  if(s.board){
    ctx.fillStyle=s.board==='slate'?'#202836':'#113e38';
    ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffffff08';
    for(let k=0;k<2400;k++)ctx.fillRect((k*12347)%W,(k*k*29+k)%H,2,2);
  }else if(s.paper!==4){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    ctx.lineWidth=1.6;ctx.beginPath();
    if(s.paper===1){
      ctx.strokeStyle='#cedef4';
      for(let y=(page.baseline+5)%gap;y<H;y+=gap){ctx.moveTo(0,y);ctx.lineTo(W,y)}
      ctx.stroke();ctx.beginPath();ctx.strokeStyle='#f5bcbc';
      ctx.moveTo(W*.078,0);ctx.lineTo(W*.078,H);
    }else if(s.paper===2){
      ctx.strokeStyle='#d6e4f4';
      for(let x=0;x<W;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,H)}
      for(let y=0;y<H;y+=40){ctx.moveTo(0,y);ctx.lineTo(W,y)}
    }else if(s.paper===3){
      ctx.fillStyle='#c7cfe1';
      for(let x=20;x<W;x+=40)for(let y=20;y<H;y+=40)ctx.fillRect(x-2,y-2,4,4);
    }
    ctx.stroke();
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  const distance=page.length*progress;
  const marks=underline=>{
    if(!s.emphasis||s.emphasis==='off'||(s.emphasis==='underline')!==underline)return;
    for(const m of page.marks){
      const ratio=Math.min(1,Math.max(0,(distance-m.start)/(m.end-m.start)));
      if(!ratio)continue;
      const y=m.y+(underline?8:-7)*scale;
      ctx.strokeStyle=underline?(s.board?'#ffe48c':'#ec643a'):(s.board?'#fcd95748':'#ffe371b0');
      ctx.lineWidth=scale*(underline?1.55:17);
      ctx.beginPath();ctx.moveTo(m.x,y);
      ctx.quadraticCurveTo(m.x+(m.right-m.x)*ratio*.5,y-scale*1.15,m.x+(m.right-m.x)*ratio,y+.25*scale);ctx.stroke();
    }
  };
  marks(false);
  for(const item of page.strokes){
    const {weight,ink,offset,span,path,distances,fill,fallback}=item;
    const available=offset>=page.content&&s.narrated?(progress*2*(page.length-page.content)-(offset-page.content)):distance-offset;
    if(available<=0)break;
    if(fallback){
      ctx.save();ctx.fillStyle=ink;ctx.font=20*scale+'px sans-serif';
      ctx.beginPath();ctx.rect(path[0][0],0,Math.min(span,available),H);ctx.clip();
      ctx.fillText(fallback,...path[0],span);ctx.restore();continue;
    }
    ctx.beginPath();ctx.moveTo(...path[0]);
    for(let j=1;j<path.length;j++){
      if(distances[j]<=available)ctx.lineTo(...path[j]);
      else{
        const f=(available-distances[j-1])/(distances[j]-distances[j-1]);
        ctx.lineTo(...path[j].map((p,k)=>p*f+path[j-1][k]*(1-f)));break;
      }
    }
    if(fill&&available>=span){ctx.fillStyle=fill;ctx.fill()}
    ctx.lineWidth=weight;ctx.strokeStyle=ink;ctx.stroke();
  }

  marks(true);
  if(s.mode===2&&s.sketch&&s.sketch!=='none')sketch(ctx,s,book,Math.min(1,distance/Math.max(1,page.content)));
}
