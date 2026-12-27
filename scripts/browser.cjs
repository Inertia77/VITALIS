const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{for(const width of [320,360,1280]){
 const p=await b.newPage({viewport:{width,height:800}});
 p.setDefaultTimeout(7000);
 p.on('dialog',d=>d.accept());
 let rows=[],conflict=false;
 await p.route('https://*.supabase.co/**',r=>{
 const q=r.request();
 if(q.url().includes('/rest/')&&q.method()==='POST')rows=[{revision:'mock',...q.postDataJSON()}];
 if(q.method()==='PATCH'){
 if(conflict)return r.fulfill({json:[],headers:{'Access-Control-Allow-Origin':'*'}});
 rows=[{revision:'next',...q.postDataJSON()}]
 }
 return r.fulfill({json:q.url().includes('/auth/')?{access_token:'mock',expires_in:600}:rows,headers:{'Access-Control-Allow-Origin':'*'}})
 });
 await p.goto('http://localhost:8080/?utm_source=test');
 assert.equal(await p.locator('#stats strong').first().innerText(),'—');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.click('#bars button:last-child');
 await p.locator('#file').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,days:[{day:'2000-01-01',kind:'休息',mins:null,rpe:null,sleep:null,kg:null,waist:null,reps:null,feel:'',note:''}]}))});
 await p.getByText('2000-01-01 · 休息').waitFor();
 await p.click('#settings summary');
 for(const [k,x] of Object.entries({base:60,aim:50,count:3,energy:1500}))await p.fill('[name='+k+']',String(x));
 await p.click('#targets button');
 await p.fill('[name=kg]','55');await p.fill('[name=kcal]','900');
 await p.selectOption('[name=kind]','拳击');await p.fill('[name=mins]','15');await p.click('#submit');
 assert.match(await p.innerText('#stats'),/15/);
 await p.fill('#email','demo@example.invalid');await p.fill('#pwd','synthetic');await p.click('#signin button');await p.click('#upload');
 await p.getByText(/已上传并回读/).waitFor();await p.locator('#list article').first().locator('button').last().click();await p.click('#restore');
 await p.getByText('恢复完成').waitFor();assert.match(await p.innerText('#stats'),/15/);
 assert.match(await p.innerText('#progress'),/50 .*100/);assert.match(await p.innerText('#progress'),/900 .*1500/);
 await p.check('#auto');await p.getByText(/已自动备份/).waitFor();
 conflict=true;await p.fill('[name=protein]','30');await p.click('#submit');await p.getByText(/自动备份已暂停/).waitFor();
 assert.equal(rows[0].payload.days.find(d=>d.kind==='拳击').protein,null);
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.context().setOffline(true);await p.reload();await p.waitForSelector('#submit');
 console.log('passed',width);await p.close();
 }}finally{await b.close()}
})();
