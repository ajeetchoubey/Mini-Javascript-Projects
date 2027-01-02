// Saved pen traces are opt-in per device. Keep stroke order and the aspect
// ratio of each sample. Never upload samples or split conjuncts into letters.
const storage='inkflow-local-lettering-1';
const valid=key=>/^(?:[a-zA-Z0-9]+|[\u0904-\u0939\u0958-\u0961\u0966-\u096f][\u0900-\u0963\u0966-\u096f]*)$/u.test(key)&&key.length<=36;
export function sampleGlyph(key,paths,limit){
  const points=paths.flat();
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  // Keep full-resolution originals in storage. Bound the cost of rendering
  // a dense trace many times within the 4,000-character document limit.
  const stride=Math.ceil(points.length/384);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const hindi=/[\u0900-\u097f]/u.test(key);
  const raised=hindi&&/[िईीेैोौॉंँॅ]/u.test(key),below=hindi?/[ुूृ़]/u.test(key):/[gpqy]/.test(key);
  const height=hindi?(raised?22:15):/^[acemnorsuvwxz]$/.test(key)?14:20;
  const drop=below?5:0;
  const scale=Math.min((height+drop)/Math.max(h,1),(limit-3)/Math.max(1,w),Math.max(1,key.length)*24/Math.max(1,w));
  return {width:w*scale+3,weight:hindi?.81:1,paths:paths.map(p=>{
    const line=stride===1?p:p.filter((_,i)=>i%stride===0||i===p.length-1);
    const a=line.map(([u,v])=>[(u-x)*scale,(v-y-h)*scale+drop]);
    if(a.length===1)a.push([a[0][0]+.03,a[0][1]]);
    return a;
  })};
}
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('hi',{granularity:'grapheme'}):null;
export function splitRuns(token,bank){
  if(!bank?.size)return token.match(/[\u0900-\u097f\u200c\u200d]+|[^\u0900-\u097f\u200c\u200d]+/gu)||[];
  const runs=token.normalize('NFC').match(/[\u0900-\u0963\u0966-\u097f\u200c\u200d]+|[a-zA-Z0-9]+|[^a-zA-Z0-9\u0900-\u0963\u0966-\u097f\u200c\u200d]+/gu)||[];
  return runs.flatMap(run=>{
    if(bank.has(run)||!segmenter)return [run];
    const result=[];
    let buffer='';
    for(const {segment} of segmenter.segment(run)){
      if(bank.has(segment)){
        if(buffer)result.push(buffer);
        result.push(segment);buffer='';
      }else buffer+=segment;
    }
    if(buffer)result.push(buffer);
    return result;
  });
}

export function bindPersonal(refresh,bindSheets){
  const $=id=>document.getElementById(id),dialog=$('myDialog'),canvas=$('trace'),ctx=canvas.getContext('2d');
  let saved=new Map(),enabled=true;
  try{
    const data=JSON.parse(localStorage.getItem(storage));
    if(data?.items){
      saved=new Map(data.items.filter(([k,p])=>valid(k)&&p.length&&p.flat().length<=3000&&p.every(a=>a.length&&a.every(v=>v.length===2&&v.every(Number.isFinite)))));
      enabled=!!data.enabled;
    }
  }catch{}
  let paths=[],active=null,key='';
  function setState(message=''){
    $('traceStatus').textContent=message;
    $('saveTrace').disabled=active!==null||!paths.length||!key;
    $('saveTrace').textContent=saved.has(key)?'Replace sample':'Save sample';
    $('undoTrace').disabled=$('clearTrace').disabled=!paths.length;
    $('deleteTrace').hidden=!saved.has(key);
  }
  function list(){
    $('myCount').textContent=saved.size?(enabled?saved.size+' active':saved.size+' saved'):'Add samples';
    $('enableMine').checked=enabled;$('enableMine').disabled=!saved.size;
    $('mineList').replaceChildren();
    for(const letter of saved.keys()){
      const b=document.createElement('button');b.textContent=letter;
      b.onclick=()=>select(letter);b.setAttribute('aria-pressed',key===letter);
      $('mineList').append(b);
    }
  }
  function store(){
    try{localStorage.setItem(storage,JSON.stringify({enabled,items:[...saved]}));return true}
    catch{return false}
  }
  function paint(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#2845b8';ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=7;
    for(const path of paths){
      ctx.beginPath();ctx.moveTo(...path[0]);
      for(const p of path)ctx.lineTo(...p);
      if(path.length===1)ctx.lineTo(path[0][0]+.1,path[0][1]);
      ctx.stroke();
    }
  }
  function select(value){
    $('traceLabel').value=value;key=valid(value)?value:'';
    $('writeTarget').textContent=key?'Write “'+key+'” below':'Enter a letter or word';
    paths=(saved.get(key)||[]).map(p=>p.slice());active=null;paint();list();
    setState(key?'':'Use one Hindi or English word, letter or number.');
  }
  $('myOpen').onclick=()=>{
    const first=$('text').value.match(/[\u0904-\u0939\u0958-\u0961\u0966-\u096f][\u0900-\u0963\u0966-\u096f]*|[a-zA-Z0-9]+/u)?.[0]?.normalize('NFC');
    select(first&&valid(first)?first:'क');dialog.showModal();
  };
  $('traceLabel').oninput=e=>{
    const pos=e.target.selectionStart;
    if(e.isComposing)return;
    select(e.target.value.trim().normalize('NFC'));e.target.setSelectionRange(pos,pos);
  };
  $('traceLabel').oncompositionend=e=>select(e.target.value.trim().normalize('NFC'));
  $('traceClose').onclick=()=>dialog.close();
  dialog.onclose=()=>{paths=[];active=null;paint()};
  function add(e){
    const box=canvas.getBoundingClientRect(),path=paths.at(-1);
    const x=Math.round((e.clientX-box.left)/box.width*canvas.width),y=Math.round((e.clientY-box.top)/box.height*canvas.height);
    if(x<0||y<0||x>canvas.width||y>canvas.height||path.length>=900)return;
    if(!path.length||Math.hypot(path.at(-1)[0]-x,path.at(-1)[1]-y)>1.5)path.push([x,y]);
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||active!==null||paths.length>=80)return;
    active=e.pointerId;canvas.setPointerCapture(active);paths.push([]);add(e);
    if(!paths.at(-1).length){paths.pop();active=null;return}paint();setState();
  };
  canvas.onpointermove=e=>{if(active===e.pointerId){add(e);paint()}};
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(active===e.pointerId){if(e.type==='pointerup')add(e);active=null;paint();setState()}
  };
  $('undoTrace').onclick=()=>{paths.pop();active=null;paint();setState()};
  $('clearTrace').onclick=()=>{active=null;paths=[];paint();setState()};
  $('saveTrace').onclick=()=>{
    const p=paths.flat(),ys=p.map(q=>q[1]);
    if(!key||Math.max(...ys)-Math.min(...ys)<16)return setState('Please draw a taller sample.');
    if(p.length>3000)return setState('Too many points. Try fewer strokes.');
    if(!saved.has(key)&&saved.size>=160)return setState('Remove a sample to make room.');
    const previous=saved.get(key),was=enabled;
    saved.set(key,paths.map(line=>line.slice()));enabled=true;
    if(!store()){
      if(previous)saved.set(key,previous);else saved.delete(key);
      enabled=was;return setState('Storage unavailable. Allow site storage or free space.');
    }
    list();refresh();setState('Saved “'+key+'”. Type it in your text to use these strokes.');
  };
  $('deleteTrace').onclick=()=>{
    const old=saved.get(key);saved.delete(key);
    if(!store()){saved.set(key,old);return setState('Storage is unavailable.')}
    select(key);refresh();setState('Removed. Save again to add this sample.');
  };
  $('enableMine').onchange=e=>{
    enabled=e.target.checked;
    if(!store()){enabled=!enabled;setState('Storage is unavailable.')}
    list();refresh();
  };
  list();
  bindSheets(k=>saved.has(k),items=>{
    const old=saved,was=enabled;
    saved=new Map([...old,...items]);enabled=true;
    if(saved.size>160||!store()){
      const full=saved.size>160;
      saved=old;enabled=was;
      return full?'Limit of 160 samples. Select fewer letters or remove old samples.':'Storage unavailable. Free space or allow site storage.';
    }
    if(dialog.open){select(items.keys().next().value);setState('Samples saved to this browser.')}
    else list();
    refresh();
  });
  return ()=>enabled?saved:null;
}
