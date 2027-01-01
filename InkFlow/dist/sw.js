const key='inkflow-studio-v3';
const files=['./','./index.html','./icon.svg','./app.js','./style.css','./render.js','./export.js','./model.js','./weights.txt','./voice.js','./timing.js','./illustrations.js','./recognizer.js','./tinyasr-license.txt','./silero-license.txt'];
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.delete('inkflow-studio-v1'),caches.delete('inkflow-studio-v2')])));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!files.some(f=>new URL(f,self.registration.scope).href===e.request.url))return;
  e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(e.request))));
});
