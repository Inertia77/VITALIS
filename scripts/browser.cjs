const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
async function sessionChecks(browser,remember){
 const ctx=await browser.newContext({serviceWorkers:'block'});
 let passwords=0,refreshes=0,writes=0,reject=false;
 const url='http://localhost:8080/';
 await ctx.route('https://*.supabase.co/**',async route=>{
   const req=route.request(),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,GET,PATCH,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(req.url().includes('/token?')){
     if(req.url().includes('grant_type=password'))passwords++;else refreshes++;
     return route.fulfill({headers,json:{access_token:'sample'+refreshes,refresh_token:'fixture'+refreshes,expires_in:3600}});
   }
   if(req.url().includes('/rest/')){
     if(req.method()!=='GET')writes++;
     if(reject&&req.headers().authorization==='Bearer sample0')return route.fulfill({headers,status:401,json:{}});
   }
   return route.fulfill({headers,json:[]});
 });
 ctx.setDefaultTimeout(7000);
 let p=await ctx.newPage();await p.goto(url);
 
 await p.fill('#email','demo@example.invalid');await p.fill('#pwd','synthetic');
 if(remember)await p.check('#remember');
 await p.click('#signin button');
 const ready=()=>p.locator('#info').filter({hasText:/当前账号未读取到备份/}).waitFor();
 await ready();reject=true;
 for(let n=0;n<4;n++){await p.reload();await ready()}
 assert.equal(passwords,1);assert.equal(refreshes,1);
 await p.close();p=await ctx.newPage();await p.goto(url);
 if(remember){
   await ready();
   assert.equal(await p.isChecked('#auto'),false);p.on('dialog',d=>d.accept());await Promise.all([p.waitForEvent('load'),p.click('#logout')]);
 }
 await p.waitForSelector('#signin');
 assert.equal(writes,0);assert.equal(passwords,1);assert.equal(refreshes,1);
 await ctx.close();
}
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{for(const remember of [false,true])await sessionChecks(b,remember);for(const width of [320,360,1280]){
 const p=await b.newPage({viewport:{width,height:800}});
 p.setDefaultTimeout(7000);
 p.on('dialog',d=>d.accept());
 let rows=[],conflict=false,minutes=0;
 await p.route('https://*.supabase.co/**',r=>{
 const q=r.request();
 if(q.url().endsWith('/rpc/vitalis_training_day')&&q.method()==='POST'){
  const v=q.postDataJSON();
  assert.ok(Object.keys(v).every(k=>['p_day','p_minutes','p_expected'].includes(k)));
  if(v.p_minutes!==undefined){assert.equal(v.p_expected,minutes);minutes=v.p_minutes}
  return r.fulfill({json:minutes,headers:{'Access-Control-Allow-Origin':'*'}})
 }
 if(q.url().includes('/rest/')&&q.method()==='POST')rows=[{revision:'mock',...q.postDataJSON()}];
 if(q.method()==='PATCH'){
 if(conflict)return r.fulfill({json:[],headers:{'Access-Control-Allow-Origin':'*'}});
 rows=[{revision:'next',...q.postDataJSON()}]
 }
 return r.fulfill({json:q.url().includes('/auth/')?{access_token:'mock',refresh_token:'fixture',expires_in:600}:rows,headers:{'Access-Control-Allow-Origin':'*'}})
 });
 await p.goto('http://localhost:8080/?utm_source=test');
  await p.evaluate(() => {
    const link = document.querySelector('a.iap');
    const rect = link.getBoundingClientRect();
    if (link.href !== 'https://inertia77.github.io/IAP/' || link.target !== '_blank' ||
        !link.relList.contains('noopener') || !link.relList.contains('noreferrer') ||
        rect.width < 40 || rect.height < 36 || rect.left < 0 || rect.right > innerWidth ||
        !link.contains(document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2))) {
      throw Error('IAP portal link unavailable at width ' + innerWidth);
    }
  });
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
 await p.locator('#log summary').click();
 await p.fill('[name=day]','2001-01-01');await p.locator('[name=day]').blur();
 await p.selectOption('[name=kind]','拳击');await p.fill('[name=mins]','17');
 await p.check('#shareDay');await p.click('#submit');
 await p.getByText(/已同步 17 分钟/).waitFor();assert.equal(minutes,17);
 await p.click('#undoShare');await p.getByText(/已撤回 VITALIS/).waitFor();assert.equal(minutes,0);
 await p.click('#today');
 await p.check('#auto');await p.getByText(/已自动备份/).waitFor();
 conflict=true;await p.fill('[name=protein]','30');await p.click('#submit');await p.getByText(/自动备份已暂停/).waitFor();
 assert.equal(rows[0].payload.days.find(d=>d.kind==='拳击').protein,null);
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.context().setOffline(true);await p.reload();await p.waitForSelector('#submit');
 console.log('passed',width);await p.close();
 }}finally{await b.close()}
})();
