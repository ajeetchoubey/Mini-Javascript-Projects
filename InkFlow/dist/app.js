import {bindSheets} from './sheets.js';
import {bindPersonal} from './personal.js?v=03';
let savedSamples;
import {loadGlyphs} from './glyphs.js';
import {loadAkshar} from './akshar.js?v=ak2';
import {bindPad} from './match.js?v=ak2';
import {initialize,writer} from './model.js';
import {layout,render} from './render.js?v=ak2';
import {download,pdf,format,record} from './export.js?v=03';
import {timeline} from './timing.js';
import {setupVoice} from './voice.js';
let take=null,sync=null,context,source,boardInk='#f6f8ef',paperInk='#2845b8',epoch=0;
const $=id=>document.getElementById(id);
const icons={
  mic:'M8 6a4 4 0 1 1 8 0v6a4 4 0 1 1-8 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3 M9 22h6',
  upload:'M12 15V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  close:'M6 6l12 12M18 6 6 18',
  wide:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2z',
  tall:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2z M10 19h4',
  photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M3 17l5-5 5 5 3-3 5 5 M14 8a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0',
  book:'M5 3h13q2 0 2 2v14q0 2-2 2H5z M9 3v18 M3 7h3 M3 12h3 M3 17h3 M12.5 8h4',
  film:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M10 8l6 4-6 4z',
  reset:'M3 5v6h6 M3 11a9 9 0 1 1 2 7',
  download:'M12 3v12m-5-5 5 5 5-5 M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  shuffle:'M3 6h2q3 0 6 6t6 6h4m-3-3 3 3-3 3M3 18h2q2 0 4-3m4-6q2-3 4-3h4m-3-3 3 3-3 3',
  dice:'M3 6q0-3 3-3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3z M7 7h.5v.5H7z M12 12h.5v.5H12z M17 17h.5v.5H17z M7 17h.5v.5H7z M17 7h.5v.5H17z',
  left:'M3 5h18M3 10h11M3 15h18M3 20h14',center:'M3 5h18M6 10h12M3 15h18M6 20h12',right:'M3 5h18M10 10h11M3 15h18M7 20h14',
  stars:'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9z M19 2v6M16 5h6M4 3v4M2 5h4',
  expand:'M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5',exit:'M8 4v5H3M21 9h-5V4M8 20v-5H3M21 15h-5v5',
  play:'M6.5 4.5q0-1.5 1.5-.6l12 7.3q1 .8 0 1.6L8 20.1q-1.5.9-1.5-.6z',pause:'M6 4h3v16H6z M15 4h3v16h-3z',
  down:'M6 9l6 6 6-6',minus:'M5 12h14',plus:'M5 12h14M12 5v14',check:'M5 12l4 4L19 6',prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6'
};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause'].includes(name)?'currentColor':'none')+'"><path d="'+icons[name]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)));
const examples=['Big dreams start\nwith small steps.','One day at a time.','Notes for tomorrow\n1. Water the plants\n2. Call a friend\n3. Start a new book','Hello, world!','Make something\nbeautiful today.'];
const hindiExamples=['छोटे कदमों से ही\nबड़े सपने पूरे होते हैं।','शिक्षा से मिलती है\nसोचने की आज़ादी।','आज हम Physics सीखेंगे।\nविषय है गुरुत्वाकर्षण।'];
let trained=false,hindiExample=0,haveAtlas=false,showingHindi=false;
const palette={'Blue':'#2845b8','Black':'#202332','Violet':'#7950db','Ruby':'#e44f63','Orange':'#ef9136','Teal':'#139b80'};
const styleSeeds=[6,5,0],text=$('text'),canvas=$('paper'),ctx=canvas.getContext('2d');
let s,book,num=0,zoom=1,progress=1,playing=false,frame,example=0,timer,editing,busy=false;
function toast(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4000)}
function group(id,fn){Array.from($(id).children).forEach((b,i)=>b.onclick=()=>fn(i))}
function active(id,index){Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))}
function time(t){t=Math.round(t);return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function gradient(el){el.style.setProperty('--pct',100*(el.value-el.min)/(el.max-el.min)+'%')}
function fit(){
  if(!book)return;
  const stage=$('sheet').parentElement;
  const padding=matchMedia('(max-width:800px)').matches?[24,20]:[32,36];
  const ratio=Math.min((stage.clientWidth-padding[0])/book.W,(stage.clientHeight-padding[1])/book.H);
  const width=Math.max(1,Math.round(book.W*ratio*zoom));
  $('sheet').style.width=width+'px';$('sheet').style.height=width*book.H/book.W+'px';
  document.querySelector('.below').style.width=Math.min(stage.clientWidth-padding[0],Math.max(width,350))+'px';
  $('fit').textContent=Math.round(zoom*100)+'%';
  $('minus').disabled=zoom<=.5;$('plus').disabled=zoom>=3;
}
function duration(){return sync?take.duration:Math.max(.5,book.total/(1450*Number($('speed').value)))}
function draw(value=progress){
  progress=value;
  const distance=sync?sync.distance(progress*take.duration):progress*book.total;
  if(s.mode===2)num=Math.max(0,book.pages.findIndex(p=>p.end+1e-6>=distance));
  const page=book.pages[num];
  const portion=s.mode===2?(distance-page.start)/page.length:progress;
  render(ctx,book,s,num,portion);
  $('scrub').value=progress*1000;gradient($('scrub'));
  const total=duration();
  $('elapsed').textContent=time(progress*total);$('duration').textContent=time(total);
  $('page').textContent=(num+1)+' / '+book.pages.length;
  $('pager').hidden=book.pages.length===1;
  $('prev').disabled=num===0;$('next').disabled=num===book.pages.length-1;
}
function stop(){
  epoch++;cancelAnimationFrame(frame);playing=false;
  if(source){source.stop();source.disconnect();source=null}
  $('play').innerHTML=icon('play');$('play').setAttribute('aria-label','Play handwriting');
}
async function play(start=progress){
  stop();playing=true;
  if(start>=1)start=0;
  $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Pause');
  const token=epoch;
  let elapsed;
  if(sync){
    try{
      context??=new AudioContext();await context.resume();
      if(epoch!==token)return;
      source=context.createBufferSource();source.buffer=take.audio;source.connect(context.destination);
      const begin=context.currentTime;
      source.start(begin,Math.min(take.duration-.001,start*take.duration));
      elapsed=()=>context.currentTime-begin;
    }catch{stop();toast('Could not play narration. Check your browser audio settings.');return}
  }else{
    const then=performance.now();elapsed=()=>(performance.now()-then)/1000;
  }
  function tick(now){
    draw(Math.min(1,start+Math.max(0,elapsed())/duration()));
    if(progress<1)frame=requestAnimationFrame(tick);else stop();
  }
  tick();
}
function update(){
  clearTimeout(editing);stop();
  s.text=text.value;s.size=Number($('size').value);s.thick=Number($('thick').value);
  const video=s.mode===2;
  const board=video?$('board').value:'';
  if(!!s.board!==!!board){
    if(board){paperInk=s.ink;s.ink=boardInk}else{boardInk=s.ink;s.ink=paperInk}
    $('color').value=s.ink;
  }
  Object.assign(s,{board,narrated:video&&!!take,sketch:video?$('sketch').value:'none',
    emphasis:video?$('emphasis').value:'off',terms:$('terms').value,labels:$('labels').value});
  $('lesson').hidden=!video;
  $('terms').hidden=s.emphasis==='off';
  $('flowEdit').hidden=s.sketch!=='flow';
  document.querySelector('.papers').hidden=!!board;
  $('decor').hidden=s.sketch!=='none';
  $('voiceTitle').textContent=take?'Replace narration':'Add narration';
  $('detach').hidden=$('voiceInfo').hidden=!take;
  if(take)$('voiceInfo').textContent=time(take.duration)+' · '+(video?(s.text===take.original?'Synced to speech':'Edited · approximate timing'):'Narration in Animation mode');
  document.querySelector('.speed').hidden=s.narrated;$('synced').hidden=!s.narrated;
  $('synced').textContent=take&&s.text!==take.original?'Edited':'Synced';
  $('examples').hidden=!!take;
  $('modelChoice').value=s.glyphs?'trained':'classic';
  const hasHindi=haveAtlas&&/[\u0900-\u097f]/u.test(s.text);
  $('hindiTools').hidden=!hasHindi;
  $('modelBox').hidden=!hasHindi||!trained;
  if(hasHindi!==showingHindi){showingHindi=hasHindi;samples()}
  active('ratios',Number(s.tall));
  $('count').textContent=text.value.length+' / 4000';
  $('sizeOut').textContent=s.size+' px';$('thickOut').textContent=s.thick+' px';
  gradient($('size'));gradient($('thick'));
  active('modes',s.mode);active('styles',s.style);active('align',s.align);active('papers',s.paper);
  $('decor').setAttribute('aria-pressed',String(s.decor));
  $('clear').hidden=s.mode!==0;
  $('sheet').classList.toggle('clear',s.paper===4);
  document.querySelector('.controls').hidden=s.mode===1;
  $('action').textContent=['Export PNG','Export PDF',format(s.narrated)?.includes('mp4')?'Export MP4':'Export WebM'][s.mode];
  Array.from($('palette').children).forEach((b,i)=>{
    const v=Object.values(palette)[i],on=v===s.ink;
    if(v){b.setAttribute('aria-pressed',String(on));b.innerHTML=on?icon('check'):''}
    else if(!Object.values(palette).includes(s.ink)){b.style.setProperty('--swatch',s.ink);b.setAttribute('aria-pressed','true')}
    else{b.style.removeProperty('--swatch');b.removeAttribute('aria-pressed')}
  });
  s.samples=savedSamples?.();
  const next=layout(s);
  const invalid=next.H>10000||next.pages.length>80;
  const fallback=next.pages.some(page=>page.strokes.some(item=>item.fallback));
  $('warning').hidden=!invalid&&!fallback;
  $('warning').textContent=invalid?(s.mode===0?'Image too tall. Switch to Notebook or reduce the text size.':'Keep your export under 81 pages.'):'Some words use a system font to preserve unsupported characters.';
  $('export').disabled=busy||invalid||!s.text.trim();
  if(invalid){ctx.clearRect(0,0,canvas.width,canvas.height);$('resolution').textContent='Too much text';$('pager').hidden=true;document.querySelector('.controls').hidden=true;return}
  book=next;
  sync=s.narrated?timeline(book,s.text,take.words,take.duration):null;
  num=Math.min(num,book.pages.length-1);
  if(canvas.width!==book.W||canvas.height!==book.H){canvas.width=book.W;canvas.height=book.H}
  $('resolution').textContent=s.mode===1?'A4 · Portrait':book.W+' × '+book.H+' px';
  fit();
  if(sync&&book.pages.length>1){
    // Keep the first frame legible before the first playback.
    draw(0);render(ctx,book,s,0,1);
  }else draw(1);
}
function reset(){
  take=sync=null;paperInk=palette.Blue;boardInk='#f6f8ef';
  $('board').value='';$('sketch').value='none';$('emphasis').value='off';
  $('terms').value='';$('labels').value='Idea, Action, Result';
  $('modelChoice').value=trained?'trained':'classic';
  s={glyphs:trained,mode:0,tall:false,style:0,ink:palette.Blue,seed:styleSeeds[0],align:1,paper:1,decor:true};
  example=num=hindiExample=0;zoom=1;text.value=examples[0];$('size').value=74;$('thick').value=2;$('color').value=s.ink;$('speed').value=1;update();
}
function bind(){
  savedSamples=bindPersonal(update,bindSheets);
  setupVoice(clip=>{
    const takeBefore=take;take=clip;text.value=take.text;
    if(s.mode===1)[s.decor,s.align]=s.last;
    if(!takeBefore){s.decor=false;if($('emphasis').value==='off')$('emphasis').value='highlight'}
    s.mode=2;if(s.paper===4)s.paper=0;
    $('size').value=Math.min(60,Number($('size').value));
    zoom=1;num=0;update();
    document.querySelector('aside').scrollTop=0;window.scrollTo(0,0);
    toast('Narration synced. Press Play to preview.');
  },stop);
  $('detach').onclick=()=>{stop();take=null;update();toast('Audio removed. Your text is still here.')};
  group('ratios',i=>{s.tall=!!i;zoom=1;update()});
  for(const id of ['board','sketch','emphasis'])$(id).onchange=update;
  for(const id of ['terms','labels'])$(id).oninput=update;

  for(const [name,color] of Object.entries(palette)){
    const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);
    b.style.background=color;b.style.setProperty('--swatch',color);b.onclick=()=>{s.ink=color;$('color').value=color;update()};
    $('palette').insertBefore(b,$('color').parentElement);
  }
  $('color').oninput=e=>{s.ink=e.target.value;update()};
  group('modes',mode=>{
    if(mode===s.mode)return;
    if(mode===1){s.last=[s.decor,s.align];s.decor=false;s.align=0}
    else if(s.mode===1)[s.decor,s.align]=s.last;
    s.mode=mode;if(s.paper===4&&mode)s.paper=0;
    zoom=1;num=0;update();
  });
  group('styles',i=>{s.style=i;s.seed=styleSeeds[i];update()});
  group('align',i=>{s.align=i;update()});group('papers',i=>{s.paper=i;update()});
  $('tryHindi').onclick=()=>{
    if(take)return;
    text.value=hindiExamples[hindiExample++%hindiExamples.length];
    num=0;update();
  };
  $('modelChoice').onchange=()=>{s.glyphs=$('modelChoice').value==='trained';samples();update()};
  bindPad(({seed,style})=>{
    s.style=style;s.seed=seed;update();
    toast('Closest style applied to the page.');
  },()=>s.glyphs);
  $('sample').onclick=()=>{if(take){toast('Remove narration before switching examples.');return}example=(example+1)%examples.length;text.value=examples[example];num=0;update()};
  $('shuffle').onclick=()=>{s.seed=(s.seed+1+Math.floor(Math.random()*999999))%1000001;update()};
  $('decor').onclick=()=>{s.decor=!s.decor;update()};
  text.oninput=()=>{stop();clearTimeout(editing);num=0;$('export').disabled=true;editing=setTimeout(update,70)};
  $('size').oninput=$('thick').oninput=update;
  $('minus').onclick=()=>{zoom-=.25;fit()};$('plus').onclick=()=>{zoom+=.25;fit()};
  $('fit').onclick=()=>{zoom=1;fit()};
  $('focus').onclick=()=>{
    const on=document.body.classList.toggle('focus');
    $('focus').innerHTML=icon(on?'exit':'expand');$('focus').title=on?'Exit focus mode':'Focus mode';
    $('focus').setAttribute('aria-label',$('focus').title);
    document.querySelector('aside').inert=on;document.querySelector('header').inert=on;fit();
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('focus'))$('focus').click()});
  $('play').onclick=()=>playing?stop():play();$('replay').onclick=()=>play(0);
  $('scrub').oninput=e=>{stop();draw(e.target.value/1000)};
  $('speed').onchange=()=>playing?play():draw();
  function page(delta){
    stop();num+=delta;
    if(sync){
      const current=book.pages[num];
      const last=sync.segments.filter(seg=>seg.from<current.end).at(-1);
      draw(last?Math.min(1,(last.finish-.0001)/take.duration):0);
    }else draw(s.mode===2?book.pages[num].end/book.total:1);
  }
  $('prev').onclick=()=>page(-1);$('next').onclick=()=>page(1);
  $('reset').onclick=()=>{$('confirm').returnValue='';$('confirm').showModal()};
  $('confirm').onclose=()=>{if($('confirm').returnValue==='yes')reset()};
  $('export').onclick=async()=>{
    stop();draw(1);busy=true;$('export').disabled=true;
    try{
      if(s.mode===0)download(await new Promise(resolve=>canvas.toBlob(resolve)),'InkFlow.png');
      else if(s.mode===1)download(await pdf(book,{...s}),'InkFlow.pdf');
      else await record(canvas,draw,duration(),$('busy'),sync?take.audio:null);
    }catch(err){toast(err.message||'Export failed. Try a shorter note.')}
    finally{busy=false;update()}
  };
  new ResizeObserver(fit).observe($('sheet').parentElement);
}
function samples(){
  document.querySelectorAll('#styles canvas').forEach((el,i)=>{
    const sample=layout({glyphs:s?.glyphs??trained,text:showingHindi?'कल':'Aa',seed:styleSeeds[i],style:i,size:56,thick:2.1,align:1,paper:4,mode:0,ink:'#252638'});
    const cx=el.getContext('2d');cx.setTransform(1,0,0,1,85-720,38-450);
    render(cx,sample,{paper:4},0);
  });
}
try{
  const response=await fetch('./weights.txt');
  if(!response.ok)throw Error('Missing weights');
  initialize(await response.text());
  try{
    const pack=await fetch('./akshar.txt');
    if(!pack.ok)throw Error('Missing Akshar data');
    await loadAkshar(await pack.text());
    haveAtlas=true;
    const glyphs=await fetch('./glyphs.txt');
    if(glyphs.ok){await loadGlyphs(await glyphs.text());trained=true}
  }catch(error){console.warn('Using system Hindi text',error)}
  samples();bind();reset();
  if(new URLSearchParams(location.search).get('lang')==='hi'){
    $('tryHindi').click();$('lang').value='hi';
  }
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
}catch(error){console.error(error);$('warning').hidden=false;$('warning').textContent='Could not start InkFlow. Refresh the page to retry.'}
