// Single-threaded TinyASR v10, off the UI thread. Audio never leaves this worker.
// Only verified engine/model bytes are cached. No isolation headers required.
const rev='caecfc07cc1ebc5cc13337642ae7641c56455a6d';
const hashes={
  'web/tinyasr.wasm':'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  'models/silero_vad.onnx.gz':'4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
  'models/en-ru-uk.tzf.gz':'5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53',
  'models/hi-mr-ur.tzf.gz':'5f537351717b1770462a9d5b5c073e02a8f861b7610afcf517f7b7127cff3840'
};
async function verified(bytes,path){
  const result=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(result),b=>b.toString(16).padStart(2,'0')).join('')===hashes[path];
}
async function get(path,status){
  const url='https://raw.githubusercontent.com/dkaraush/tinyasr/'+rev+'/'+path;
  let cache;
  try{
    cache=await caches.open('inkflow-asr-v10');
    const entry=await cache.match(url);
    if(entry){
      const data=await entry.arrayBuffer();
      if(await verified(data,path))return data;
      await cache.delete(url);
    }
  }catch{}
  for(const endpoint of [url,'https://dkaraush.github.io/tinyasr/'+path]){
    try{
      const res=await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(120000)});
      if(!res.ok)continue;
      const reader=res.body.getReader(),chunks=[];
      let loaded=0,last=-1;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        chunks.push(value);loaded+=value.length;
        const mb=Math.floor(loaded/1e6);
        if(last!==mb){status('Downloading speech tools · '+mb+' MB');last=mb}
      }
      const data=await new Blob(chunks).arrayBuffer();
      if(!await verified(data,path))continue;
      try{await cache?.put(url,new Response(data))}catch{}
      return data;
    }catch{}
  }
  throw Error('Could not load the speech pack. Check your connection or allow GitHub downloads and retry.');
}
async function unzip(bytes){
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
export function recognize(wasm,model,vad,pcm,language,status=()=>{}){
  const x=new WebAssembly.Instance(new WebAssembly.Module(wasm),{env:{now:()=>performance.now()/1000}}).exports;
  if(x.tinyasr_version()!==10)throw Error('Unexpected speech engine version.');
  const memory=()=>new Uint8Array(x.memory.buffer);
  function write(data){const p=x.tinyasr_alloc(data.length);memory().set(data,p);return p}
  function read(p){const b=memory(),end=b.indexOf(0,p);return new TextDecoder().decode(b.subarray(p,end))}
  const err=x.tinyasr_alloc(512);
  memory()[err]=0;
  const m=write(model),v=write(vad);
  const handle=x.tinyasr_load(m,model.length,v,vad.length,err,512);
  if(!handle)throw Error(read(err)||'Speech model unavailable');
  x.tinyasr_dealloc(m,model.length);x.tinyasr_dealloc(v,vad.length);
  const l=write(new TextEncoder().encode(language+'\0'));
  const file=x.tinyasr_file_new(handle,l,4,err,512);
  if(!file)throw Error(read(err)||'Cannot start transcription');
  const words=[];
  function drain(){
    for(let p;(p=x.tinyasr_file_next(file));)words.push(...JSON.parse(read(p)));
  }
  const size=80000,ptr=x.tinyasr_alloc(size*4);
  try{
    for(let i=0;i<pcm.length;i+=size){
      const chunk=pcm.subarray(i,i+size);
      new Float32Array(x.memory.buffer,ptr,chunk.length).set(chunk);
      x.tinyasr_file_push(file,ptr,chunk.length);drain();
      status('Transcribing · '+Math.min(99,Math.floor(100*(i+chunk.length)/pcm.length))+'%');
    }
    x.tinyasr_file_finish(file);drain();
  }finally{
    x.tinyasr_file_free(file);
    x.tinyasr_dealloc(ptr,size*4);
  }
  // Each transcription has a dedicated worker. Termination releases the model.
  return words.filter(w=>w.text.trim()&&Number.isFinite(w.start));
}
if(typeof self!=='undefined')self.onmessage=async ({data:{pcm,language}})=>{
  const report=status=>self.postMessage({status});
  try{
    if(!globalThis.DecompressionStream||!globalThis.WebAssembly||!globalThis.crypto?.subtle||!AbortSignal.timeout)
      throw Error('This browser lacks speech support. Try an up-to-date Chrome, Safari or Firefox.');
    const model=language==='en'?'en-ru-uk':'hi-mr-ur';
    report('Preparing TinyASR…');
    const wasm=await get('web/tinyasr.wasm',report);
    const vad=await unzip(await get('models/silero_vad.onnx.gz',report));
    const pack=await unzip(await get('models/'+model+'.tzf.gz',report));
    report('Recognizing speech on this device…');
    const words=recognize(wasm,pack,vad,pcm,language,report);
    if(!words.length)throw Error('No speech detected. Check the language or try a clearer recording.');
    self.postMessage({words});
  }catch(err){self.postMessage({error:err.message||'Could not recognize this recording.'})}
};
