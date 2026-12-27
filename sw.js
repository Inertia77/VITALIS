const name='vitalis-static-1',files=['./','index.html','app.js','app.webmanifest','icon.svg'].map(p=>new URL(p,self.registration.scope).href);
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)));
self.onactivate=e=>e.waitUntil(self.clients.claim());
self.onfetch=e=>{
 if(e.request.method==='GET'&&files.includes(e.request.url))
 e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(e.request))));
};
