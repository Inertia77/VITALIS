const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{for(const width of [320,360,1280]){
 const p=await b.newPage({viewport:{width,height:800}});
 p.setDefaultTimeout(7000);
 p.on('dialog',d=>d.accept());
 let rows=[];
 await p.route('https://*.supabase.co/**',r=>{
 const q=r.request();
 if(q.url().includes('/rest/')&&q.method()==='POST')rows=[{revision:'mock',...q.postDataJSON()}];
 return r.fulfill({json:q.url().includes('/auth/')?{access_token:'mock',expires_in:600}:rows,headers:{'Access-Control-Allow-Origin':'*'}})
 });
 await p.goto('http://localhost:8080/?utm_source=test');
 assert.equal(await p.locator('#stats strong').first().innerText(),'—');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.click('#bars button:last-child');
 await p.selectOption('[name=kind]','拳击');await p.fill('[name=mins]','15');await p.click('#submit');
 assert.match(await p.innerText('#stats'),/15/);
 await p.fill('#email','demo@example.invalid');await p.fill('#pwd','synthetic');await p.click('#signin button');await p.click('#upload');
 await p.getByText(/已上传并回读/).waitFor();await p.click('#list button:last-child');await p.click('#restore');
 await p.getByText('恢复完成').waitFor();assert.match(await p.innerText('#stats'),/15/);
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.context().setOffline(true);await p.reload();await p.waitForSelector('#submit');
 console.log('passed',width);await p.close();
 }}finally{await b.close()}
})();
