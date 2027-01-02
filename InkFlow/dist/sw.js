const key='inkflow-studio-v8';
const files=['./','./index.html','./icon.svg','./app.js?v=03','./style.css?v=03','./render.js?v=ak2','./export.js?v=03','./model.js','./style-model.js','./match.js?v=ak2','./akshar.js?v=ak2','./akshar.txt','./glyphs.js','./glyphs.txt','./personal.js','./personal.js?v=03','./sheets.js','./scan.js','./akshar-credits.txt','./weights.txt','./voice.js','./timing.js','./illustrations.js','./recognizer.js','./tinyasr-license.txt','./silero-license.txt'];
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.delete('inkflow-studio-v1'),caches.delete('inkflow-studio-v2'),caches.delete('inkflow-studio-v3'),caches.delete('inkflow-studio-v4'),caches.delete('inkflow-studio-v5'),caches.delete('inkflow-studio-v6'),caches.delete('inkflow-studio-v7')])));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(url.href.split('?')[0]===self.registration.scope&&url.searchParams.get('lang')==='hi')url.search='';
  if(e.request.method!=='GET'||!files.some(f=>new URL(f,self.registration.scope).href===url.href))return;
  e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(url.href))));
});
