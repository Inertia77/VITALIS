const name='vitalis-static-3',files=['./','index.html','app.js?v=3','app.webmanifest','icon.svg'].map(p=>new URL(p,self.registration.scope).href);
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)));
self.onactivate=e=>e.waitUntil(self.clients.claim());
self.onfetch=e=>{
 const url=new URL(e.request.url);if(e.request.mode==='navigate')url.search='';if(e.request.method==='GET'&&files.includes(url.href))
 e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(url.href))));
};
