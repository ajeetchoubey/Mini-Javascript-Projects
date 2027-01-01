const $=id=>document.getElementById(id);
const limit=180;
export const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
export function setupVoice(onApply,halt){
  const dialog=$('voiceDialog'),listen=$('listen'),mic=$('record'),choose=$('upload'),go=$('process'),locale=$('lang');
  let worker,recording,timer,stream,url,take,phase='empty',generation=0;
  function message(m='',error=false){
    $('voiceMessage').textContent=m;
    $('voiceMessage').classList.toggle('error',error);
  }
  function state(next){
    phase=next;
    const live=next==='live',wait=next==='working'||next==='decoding',review=next==='review';
    mic.disabled=wait||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder;
    choose.disabled=locale.disabled=live||wait;
    $('micLabel').textContent=live?'Stop':take?'Re-record':'Record';
    mic.classList.toggle('live',live);
    $('review').hidden=!review;
    $('voiceHint').hidden=review;
    go.disabled=live||wait||!take;
    go.textContent=review?'Use narration':next==='working'?'Transcribing…':'Transcribe';
    $('clip').hidden=!take;
  }
  function stopMic(){
    clearInterval(timer);
    if(recording?.state==='recording')recording.stop();
    stream?.getTracks().forEach(t=>t.stop());stream=null;
  }
  function clear(){
    generation++;stopMic();worker?.terminate();worker=null;
    listen.pause();listen.removeAttribute('src');listen.load();
    URL.revokeObjectURL(url);take=null;recording=null;
    $('transcript').value='';$('audioFile').value='';$('saveClip').removeAttribute('href');
    state('empty');message();
  }
  async function decode(file){
    clear();const job=generation;
    state('decoding');message('Reading audio…');
    try{
      if(file.size>48*1024*1024)throw Error('Please choose a file under 48 MB.');
      // Reject long compressed recordings before allocating a full PCM buffer.
      const probe=document.createElement('audio'),probeURL=URL.createObjectURL(file);
      try{
        await new Promise(done=>{
          const timeout=setTimeout(done,2000);
          probe.onloadedmetadata=probe.onerror=()=>{clearTimeout(timeout);done()};
          probe.preload='metadata';probe.src=probeURL;
        });
        if(job!==generation)return;
        if(Number.isFinite(probe.duration)&&probe.duration>limit+.5)throw Error('Please choose a recording up to 3 minutes long.');
      }finally{probe.removeAttribute('src');probe.load();URL.revokeObjectURL(probeURL)}
      const decoder=new OfflineAudioContext(1,1,44100);
      const audio=await decoder.decodeAudioData(await file.arrayBuffer());
      if(job!==generation)return;
      if(audio.duration>limit+.5||audio.duration<.4)throw Error('Choose a clip between 0.4 seconds and 3 minutes.');
      take={file,audio,duration:audio.duration};
      url=URL.createObjectURL(file);listen.src=url;
      $('filename').textContent=file.name||'Voice recording';
      $('saveClip').href=url;$('saveClip').download=file.name||'InkFlow-voice.'+(file.type.includes('mp4')?'m4a':file.type.includes('ogg')?'ogg':'webm');
      state('ready');message(clock(Math.round(audio.duration))+' · Ready to transcribe');
    }catch(e){
      if(job!==generation)return;
      state('empty');message(e.name==='EncodingError'?'Cannot read this file. Try an MP3 or WAV recording.':e.message,true);
    }
  }
  $('voice').onclick=()=>{
    halt();clear();dialog.showModal();
    if(mic.disabled)message('This browser cannot record. Choose an audio file instead.');
  };
  $('closeVoice').onclick=()=>dialog.close();
  dialog.onclose=clear;
  window.addEventListener('pagehide',()=>{if(dialog.open){clear();dialog.close()}});
  choose.onclick=()=>{$('audioFile').value='';$('audioFile').click()};
  $('audioFile').onchange=e=>{const file=e.target.files[0];if(file)decode(file)};
  locale.onchange=()=>{if(take){state('ready');message('Ready to transcribe in the selected language.')}};
  mic.onclick=async()=>{
    if(phase==='live'){state('decoding');stopMic();return}
    clear();const job=generation;
    state('decoding');message('Waiting for microphone access…');
    try{
      const input=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
      if(job!==generation){input.getTracks().forEach(t=>t.stop());return}
      stream=input;
      const recorder=recording=new MediaRecorder(stream),chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onstop=()=>{
        if(generation!==job)return;
        stopMic();decode(new Blob(chunks,{type:recorder.mimeType||chunks[0]?.type}));
      };
      recorder.onerror=()=>{if(job===generation){clear();message('Recording interrupted. Try again or choose an audio file.',true)}};
      recorder.start();state('live');const start=performance.now();
      message('Recording · 0:00');
      timer=setInterval(()=>{
        const elapsed=(performance.now()-start)/1000;
        message('Recording · '+clock(elapsed)+' / 3:00');
        if(elapsed>=limit){state('decoding');stopMic()}
      },200);
    }catch(e){
      if(generation!==job)return;
      clear();message('Microphone unavailable. Check browser permissions or choose an audio file.',true);
    }
  };
  go.onclick=async()=>{
    if(phase==='review'){
      const text=$('transcript').value.trim();
      if(!text){message('Enter some text before using this recording.',true);return}
      listen.pause();onApply({...take,text});dialog.close();return;
    }
    if(phase!=='ready')return;
    const job=generation;
    listen.pause();state('working');message('Preparing audio…');
    const fail=error=>{
      if(job!==generation)return;
      worker?.terminate();worker=null;state('ready');message(error,true);
    };
    try{
      const offline=new OfflineAudioContext(1,Math.ceil(take.duration*16000),16000);
      const source=offline.createBufferSource();source.buffer=take.audio;source.connect(offline.destination);source.start();
      const pcm=(await offline.startRendering()).getChannelData(0).slice();
      if(job!==generation)return;
      worker=new Worker(new URL('./recognizer.js',import.meta.url),{type:'module'});
      worker.onerror=()=>fail('Speech engine unavailable. Reload in a recent browser and try again.');
      worker.onmessage=({data})=>{
        if(job!==generation)return;
        if(data.error)return fail(data.error);
        if(data.status)return message(data.status);
        const words=data.words,original=words.map(w=>w.text.trim()).join(' ');
        worker.terminate();worker=null;
        if(original.length>4000)return fail('The transcript exceeds 4,000 characters. Try a shorter recording.');
        take.words=words;take.original=original;take.language=locale.value;
        $('transcript').value=original;state('review');
        message(words.length+' words · '+clock(Math.round(take.duration))+' · Timings ready');
        go.scrollIntoView({block:'nearest'});
      };
      worker.postMessage({language:locale.value,pcm},[pcm.buffer]);
    }catch(e){fail('Could not process audio. Try a shorter clip or a recent Chrome browser.')}
  };
}
