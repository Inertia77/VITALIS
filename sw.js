const name='vitalis-static-9',files=['./','index.html','session.js?v=1','app.js?v=training2','app.webmanifest','icon.svg?v=volt1','icon-192.png','icon-512.png','apple-touch-icon.png'].map(p=>new URL(p,self.registration.scope).href);
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'})))));
self.onactivate=e=>e.waitUntil(self.clients.claim());
self.onfetch=e=>{
 const url=new URL(e.request.url);if(e.request.mode==='navigate')url.search='';if(e.request.method==='GET'&&files.includes(url.href))
 e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(url.href))));
};
