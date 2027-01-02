import {drawSheet,extract} from './scan.js';
import {download,pdf} from './export.js?v=03';

export function bindSheets(has,commit){
  const $=id=>document.getElementById(id);
  const modal=$('sheets'),status=$('scanStatus'),grid=$('letters'),apply=$('importLetters');
  let selected=new Map(),request=0;
  function reset(){
    request++;selected.clear();grid.replaceChildren();$('reviewSheet').hidden=true;
    status.textContent='';
  }
  $('openSheet').onclick=()=>{reset();modal.showModal()};
  $('fromPad').onclick=()=>$('openSheet').click();
  $('exitSheet').onclick=()=>modal.close();
  modal.onclose=reset;
  $('getSheet').onclick=async()=>{
    const lang=+$('alphabet').value;
    try{
      if(lang&&document.fonts)await document.fonts.ready;
      const blob=await pdf({W:2160,H:3056,pages:[0]},null,ctx=>drawSheet(ctx,lang));
      download(blob,'InkFlow-'+(lang?'Hindi':'English')+'.pdf');
    }catch{status.textContent='Could not create PDF. Close other tabs and retry.'}
  };
  function count(){
    apply.disabled=!selected.size;
    apply.textContent='Save '+selected.size+' sample'+(selected.size===1?'':'s');
  }
  function review({items,lang}){
    status.textContent=(lang?'Hindi':'English')+' sheet · '+items.length+' detected. Tap a tile to include or skip it. Select a saved letter only to replace it.';
    for(const [key,paths] of items){
      const tile=document.createElement('button'),canvas=document.createElement('canvas');
      canvas.width=180;canvas.height=120;
      const ctx=canvas.getContext('2d');
      ctx.scale(.31,.31);ctx.translate(-160,10);
      ctx.strokeStyle='#21358a';ctx.lineJoin=ctx.lineCap='round';ctx.lineWidth=10;
      for(const line of paths){
        ctx.beginPath();ctx.moveTo(...line[0]);
        for(const pt of line)ctx.lineTo(...pt);
        if(line.length===1)ctx.lineTo(line[0][0]+1,line[0][1]);
        ctx.stroke();
      }
      tile.append(canvas,key+(has(key)?' · saved':''));
      if(!has(key))selected.set(key,paths);
      tile.setAttribute('aria-pressed',selected.has(key));
      tile.onclick=()=>{
        if(selected.has(key))selected.delete(key);else selected.set(key,paths);
        tile.setAttribute('aria-pressed',selected.has(key));count();
      };
      grid.append(tile);
    }
    count();$('reviewSheet').hidden=false;
    status.scrollIntoView({block:'nearest'});
  }
  apply.onclick=()=>{
    const error=commit(selected);
    if(error){status.textContent=error;status.scrollIntoView({block:'nearest'});return}
    $('scanNotice').textContent=selected.size+' saved · Type matching letters to use them.';
    $('scanNotice').hidden=false;modal.close();
  };
  async function scan(input){
    const file=input.files[0];input.value='';
    if(!file)return;
    reset();const token=request;
    status.textContent='Reading your sheet…';
    const img=new Image();
    img.src=URL.createObjectURL(file);
    try{
      await img.decode();
      if(token!==request)return;
      const scale=Math.min(1,2100/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=img.naturalWidth*scale;canvas.height=img.naturalHeight*scale;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      review(extract(ctx));
    }catch(e){
      if(token===request)status.textContent=e instanceof DOMException?'Choose a readable JPEG or PNG photo of the filled sheet.':e.message;
    }finally{URL.revokeObjectURL(img.src)}
  }
  for(const name of ['camera','upload']){
    const input=$(name+'File');
    $(name).onclick=()=>input.click();
    input.onchange=()=>scan(input);
  }
}
