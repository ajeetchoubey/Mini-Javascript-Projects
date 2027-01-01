import {render} from './render.js';
export function download(blob,file){
  if(!blob?.size) throw Error('No export data');
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
// One JPEG XObject per A4 page. Calculate xref entries using byte offsets.
export async function pdf(book,s){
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
    render(ctx,book,s,i);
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
export function format(){
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return null;
  return ['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
}
export async function record(canvas,draw,duration,dialog){
  const type=format();
  if(!type)throw Error('This browser cannot record video. Try Chrome or Safari.');
  const stream=canvas.captureStream(30),chunks=[];
  let recorder;
  try{
    recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5000000});
    const result=new Promise((resolve,reject)=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onstop=()=>resolve(new Blob(chunks,{type}));
      recorder.onerror=e=>reject(e.error||Error('Recording failed'));
    });
    const bar=dialog.querySelector('progress');
    bar.value=0;dialog.showModal();draw(0);recorder.start(500);
    const start=performance.now();
    while(dialog.open&&recorder.state==='recording'){
      const t=(performance.now()-start)/1000;
      draw(Math.min(1,t/duration));bar.value=t/duration;
      if(t>duration+.75)break;
      await new Promise(resolve=>setTimeout(resolve,32));
    }
    if(recorder.state==='recording')recorder.stop();
    const blob=await result;
    if(dialog.open)download(blob,'InkFlow.'+(type.includes('mp4')?'mp4':'webm'));
  }finally{
    stream.getTracks().forEach(t=>t.stop());
    if(dialog.open)dialog.close();
  }
}
