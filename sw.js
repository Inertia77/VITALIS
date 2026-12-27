const name='vitalis-static-2',files=['./','index.html','app.js','app.webmanifest','icon.svg'].map(p=>new URL(p,self.registration.scope).href);
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)));
self.onactivate=e=>e.waitUntil(self.clients.claim());
self.onfetch=e=>{
 const url=new URL(e.request.url);url.search='';if(e.request.method==='GET'&&files.includes(url.href))
 e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(url.href))));
};
