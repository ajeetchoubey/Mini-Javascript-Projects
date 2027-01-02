import {render} from './render.js?v=ak2';
export function download(blob,file){
  if(!blob?.size) throw Error('No export data');
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
// One JPEG XObject per A4 page. Calculate xref entries using byte offsets.
export async function pdf(book,s,draw=render){
  const buf=[],offsets=[0];let offset=0;
  function push(data){
    const bytes=typeof data==='string'?new TextEncoder().encode(data):data;
    buf.push(bytes);offset+=bytes.length;
  }
  function obj(id,data){offsets[id]=offset;push(id+' 0 obj\n'+data+'\nendobj\n')}
  const canvas=document.createElement('canvas');
  canvas.width=book.W;canvas.height=book.H;
  const ctx=canvas.getContext('2d');
  push('%PDF-1.4\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids ['+book.pages.map((_,i)=>(4+2*i)+' 0 R').join(' ')+'] /Count '+book.pages.length+' >>');
  const command='q 595 0 0 842 0 0 cm /Note Do Q';
  obj(3,'<< /Length '+command.length+' >>\nstream\n'+command+'\nendstream');
  for(let i=0;i<book.pages.length;i++){
    const id=4+i*2;
    draw(ctx,book,s,i);
    const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
    obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Note '+(id+1)+' 0 R >> >> /Contents 3 0 R >>');
    offsets[id+1]=offset;
    push((id+1)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+book.W+' /Height '+book.H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.size+' >>\nstream\n');
    push(new Uint8Array(await jpg.arrayBuffer()));push('\nendstream\nendobj\n');
  }
  const start=offset;
  push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(const v of offsets.slice(1))push(String(v).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF');
  return new Blob(buf,{type:'application/pdf'});
}
export function format(audio=false){
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return null;
  const types=audio?['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus','video/mp4','video/webm']:['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp8','video/webm'];
  return types.find(t=>MediaRecorder.isTypeSupported(t));
}
export async function record(canvas,draw,duration,dialog,audio){
  const type=format(!!audio);
  if(!type)throw Error('This browser cannot record video. Try a recent Chrome or Safari.');
  let recorder,context,track,clock,interrupted=false;
  const stream=canvas.captureStream(30),chunks=[];
  function background(){if(document.hidden){interrupted=true;dialog.close()}}
  try{
    if(audio){
      context=new AudioContext();
      await context.resume();
      const mix=context.createMediaStreamDestination();
      track=context.createBufferSource();track.buffer=audio;track.connect(mix);
      stream.addTrack(mix.stream.getAudioTracks()[0]);
    }
    recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5000000,audioBitsPerSecond:128000});
    let failure;
    const result=new Promise(resolve=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onstop=()=>resolve(new Blob(chunks,{type}));
      recorder.onerror=e=>{failure=e.error||Error('Recording failed');resolve(null)};
    });
    const bar=dialog.querySelector('progress');
    bar.value=0;dialog.showModal();
    document.addEventListener('visibilitychange',background);
    draw(0);recorder.start(500);
    if(track){
      const start=context.currentTime+.10;
      track.start(start);clock=()=>context.currentTime-start;
    }else{
      const start=performance.now();clock=()=>(performance.now()-start)/1000;
    }
    while(dialog.open&&recorder.state==='recording'&&!failure){
      const t=Math.max(0,clock());
      draw(Math.min(1,t/duration));bar.value=t/duration;
      if(t>duration+.65)break;
      await new Promise(resolve=>setTimeout(resolve,30));
    }
    if(recorder.state==='recording')recorder.stop();
    const blob=await result;
    if(failure)throw failure;
    if(interrupted)throw Error('Recording stopped. Keep InkFlow visible during export.');
    if(dialog.open)download(blob,'InkFlow.'+(type.includes('mp4')?'mp4':'webm'));
  }finally{
    document.removeEventListener('visibilitychange',background);
    if(recorder?.state==='recording')recorder.stop();
    stream.getTracks().forEach(t=>t.stop());
    if(context)await context.close();
    if(dialog.open)dialog.close();
  }
}
