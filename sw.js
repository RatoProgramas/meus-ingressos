/* Abre sem internet. Arquivos do aplicativo: rede primeiro. Pôsteres e letras: a cópia guardada primeiro. */
const APP='app-1',PIC='posteres-1',B=self.registration.scope;
const FILES=['./','style.css','app.js','manifest.webmanifest','icone-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
 // miniaturas da busca (w154) não são guardadas
 if((u.host==='image.tmdb.org'&&!u.pathname.includes('/w154/'))||u.host==='fonts.gstatic.com'||u.host==='fonts.googleapis.com')
  return e.respondWith(caches.open(PIC).then(async c=>{const h=await c.match(r.url);if(h)return h;const n=await fetch(r);if(n.ok&&n.type!=='opaque')e.waitUntil(c.put(r.url,n.clone()).catch(()=>{}));return n}));
 if(!r.url.startsWith(B))return;
 e.respondWith((async()=>{const c=await caches.open(APP);try{const n=await fetch(r,{cache:'no-cache'});if(n.ok)e.waitUntil(c.put(r.url,n.clone()));return n}catch(x){return await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'&&await c.match('./'))||Response.error()}})());
});
