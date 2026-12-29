
'use strict';
const $=id=>document.getElementById(id),f=$('entry'),el=f.elements,key='vitalis.days.v1';
const dateAt=(n=0)=>new Date(Date.now()+32400000+n*86400000).toISOString().slice(0,10);
const ranges={kcal:[0,50000,1],protein:[0,5000,10],mins:[1,1440,1],rpe:[1,10,1],sleep:[0,24,10],kg:[.1,999,10],waist:[.1,999,10],reps:[0,9999,1]};
function check(r){
 if(!r||typeof r.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.day)||r.day<'1900-01-01'||r.day>dateAt()||new Date(r.day).toISOString().slice(0,10)!==r.day)throw Error('日期无效或晚于今天');
 const v={day:r.day};
 for(const k of ['kind','feel']){
 if(!Array.from(el[k].options).some(o=>o.value===r[k]))throw Error('分类无效');v[k]=r[k]}
 for(const [k,[min,max,s]] of Object.entries(ranges)){
 const x=r[k]===undefined?null:r[k];if(x!==null&&(!Number.isFinite(x)||x<min||x>max||!Number.isInteger(x*s)))throw Error('数值超出范围');v[k]=x}
 if(typeof r.note!=='string'||r.note.length>1500)throw Error('备注无效');v.note=r.note.trim();
 if(['休息','未记录'].includes(v.kind)?v.mins!==null||v.rpe!==null:v.mins===null)throw Error('训练请填写类型和分钟，休息或未记录请留空分钟和用力程度');
 if(v.kind==='未记录'&&!v.feel&&!v.note&&Object.keys(ranges).every(k=>v[k]===null))throw Error('请至少填写一项');
 return v
}
const targets=$('targets');
let working=false,planDirty=false,timer;
function stopAuto(){$('auto').checked=false;$('auto').disabled=true;clearTimeout(timer)}
function schedule(){
 clearTimeout(timer);
 if(!$('auto').checked)return;
 $('info').textContent='等待自动备份…';
 timer=setTimeout(async()=>{
  if(!$('auto').checked)return;
  if(working){schedule();return}
  await run(async()=>{
   try{
    const snapshot=pack(days);
    const [saved]=await req(endpoint+'&revision=eq.'+revision,'PATCH',{payload:JSON.parse(snapshot)});
    if(!saved)throw Error('版本冲突');
    const [back]=await req(endpoint+',payload');
    if(back?.revision!==saved.revision||pack(unpack(JSON.stringify(back.payload)))!==snapshot)throw Error('未确认');
    revision=back.revision;
    return '已自动备份并回读 '+new Date().toLocaleTimeString('zh-CN',{timeZone:'Asia/Tokyo'});
   }catch{stopAuto();return '自动备份已暂停。请导出本机数据，再核对云端版本。'}
  })
 },800)
}
$('auto').onchange=()=>{if($('auto').checked)schedule();else{clearTimeout(timer);$('info').textContent='已关闭自动备份'}};
function validatePlan(raw){
 const v={};
 for(const input of targets.elements){
  const k=input.name;if(!k)continue;
  const x=raw[k];
  if(k==='measure'){if(!['kg','waist','reps'].includes(x))throw Error('指标无效');v[k]=x}
  else if(k==='routine'){if(typeof x!=='string'||x.length>800)throw Error('计划无效');v[k]=x.trim()}
  else{
   const n=x===''||x===null?null:Number(x);
   if(n!==null&&(n<Number(input.min)||n>Number(input.max)||!Number.isInteger(n*(input.step==='0.1'?10:1))))throw Error('请检查目标范围');
   v[k]=n
  }
 }
 if(v.base!==null||v.aim!==null){
  const [low,high,scale]=ranges[v.measure];
  if([v.base,v.aim].some(n=>n===null||n<low||n>high||!Number.isInteger(n*scale))||v.base===v.aim)throw Error('请填写不同的起点和目标，次数需为整数');
 }
 return v
}
targets.oninput=()=>planDirty=true;
function fillPlan(){targets.reset();if(days.plan)for(const [k,v] of Object.entries(days.plan))targets.elements[k].value=v??'';planDirty=false}
targets.onsubmit=e=>{
 e.preventDefault();
 try{const next=new Map(days);next.plan=validatePlan(Object.fromEntries(new FormData(targets)));save(next,'计划已更新');fillPlan();$('settings').open=false}
 catch(e){say(e.message)}
};
function showProgress(){
 const box=$('progress');box.replaceChildren();
 const plan=days.plan||{},today=days.get(dateAt());
 const start=dateAt(-((new Date(dateAt()).getUTCDay()+6)%7));
 const week=[...days.values()].filter(r=>r.day>=start),known=week.some(r=>r.mins||r.kind==='休息');
 function card(title,x,y,unit){
  const c=node(box,'div','');node(c,'small',title);node(c,'b',(x??'—')+(y?' / '+y:'')+' '+unit);
  if(y&&x!=null){const bar=node(c,'progress','');bar.max=y;bar.value=x;bar.setAttribute('aria-label',title)}
 }
 card('本周训练',known?week.filter(r=>r.mins).length:null,plan.count,'天');
 card('本周时长',known?week.reduce((a,r)=>a+(r.mins||0),0):null,plan.duration,'分钟');
 card('今天摄入',today?.kcal,plan.energy,'kcal');card('今天蛋白质',today?.protein,plan.proteinGoal,'g');
 if(plan.aim!=null){
  const k=plan.measure,last=[...days.values()].filter(r=>r[k]!=null).sort((a,b)=>b.day.localeCompare(a.day))[0];
  const pct=last?Math.max(0,Math.min(100,Math.round(100*(last[k]-plan.base)/(plan.aim-plan.base)))):null;
  card(({kg:'体重',waist:'腰围',reps:'俯卧撑'})[k]+' '+plan.base+' → '+plan.aim,pct,100,'%');
  node(box.lastChild,'small',last?last.day+' 实测 '+last[k]:'待测量')
 }
 if(plan.routine){const c=node(box,'div','');c.style.whiteSpace='pre-wrap';node(c,'small','训练安排');node(c,'span',plan.routine)}
}

function unpack(s){const a=JSON.parse(s);if(a.version!==1||!Array.isArray(a.days))throw Error('备份格式无效');
 const m=new Map();for(const raw of a.days){const v=check(raw);if(m.has(v.day))throw Error('备份内日期重复');m.set(v.day,v)}m.plan=a.plan?validatePlan(a.plan):null;return m}
const pack=m=>JSON.stringify({version:1,plan:m.plan||null,days:[...m.values()]});
let days=new Map(),dirty=false,current="";
const say=s=>$('status').textContent=s;
function save(next,msg){
 if(next.plan===undefined)next.plan=days.plan;

 if($('keep').checked)localStorage.setItem(key,pack(next));
 days=next;render();schedule();say(msg+($('keep').checked?' · 已写入本机':' · 临时模式，请导出备份'))
}
function edit(day){current=day;dirty=false;f.reset();el.day.max=dateAt();el.day.value=day;
 const r=days.get(day);if(r)for(const [k,v] of Object.entries(r))el[k].value=v??'';
 $('submit').textContent=r?'更新当天':'记录当天'}
function node(parent,tag,s){const n=document.createElement(tag);n.textContent=s;parent.append(n);return n}
function render(){showProgress();
 const week=Array.from({length:7},(_,i)=>dateAt(i-6)),a=week.map(d=>days.get(d)),mins=a.map(r=>r?.mins??0),sleep=a.filter(r=>r?.sleep!=null);
 $('span').textContent=week[0].slice(5)+' — '+week[6].slice(5)+' JST';
 const known=a.some(r=>r?.mins!=null||r?.kind==='休息');
 $('stats').replaceChildren();for(const [label,value] of [['训练分钟',known?mins.reduce((x,y)=>x+y,0):'—'],['训练天数',known?mins.filter(Boolean).length:'—'],['平均睡眠 (h)',sleep.length?(sleep.reduce((x,r)=>x+r.sleep,0)/sleep.length).toFixed(1):'—']])node(node($('stats'),'div',label),'strong',value);
 $('bars').replaceChildren();week.forEach((d,i)=>{const box=node($('bars'),'button',mins[i]||(a[i]?.kind==='休息'?'休':'—'));box.setAttribute('aria-label','记录 '+d);box.onclick=()=>{switchDay(d);$('log').scrollIntoView()};node(box,'i','').style.height=(mins[i]?Math.max(3,65*mins[i]/Math.max(...mins)):1)+'px';node(box,'span',i===6?'今天':d.slice(5))});
 $('detail').textContent=a.some(Boolean)?'已记录 '+a.filter(Boolean).length+' 天 · 睡眠记录 '+sleep.length+' 条 · 点击日期可编辑':'点击日期开始记录，未填项目显示为 —，休息日请选「休息」。';
 const rows=[...days.values()].sort((a,b)=>b.day.localeCompare(a.day));
 const k=$('metric').value,pts=rows.filter(r=>r.day>=dateAt(-29)&&r[k]!=null).reverse(),vals=pts.map(r=>r[k]),lo=Math.min(...vals),hi=Math.max(...vals);
 $('plot').replaceChildren();$('caption').textContent=!pts.length?'还没有该指标记录。':pts[0].day.slice(5)+' 至 '+pts.at(-1).day.slice(5)+'　最新 '+vals.at(-1)+(pts.length>1?'　变化 '+Number((vals.at(-1)-vals[0]).toFixed(1))+'　范围 '+lo+' ~ '+hi:'　仅一条记录');
 if(pts.length){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 300 90');for(const r of pts){const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',295-(Date.parse(dateAt())-Date.parse(r.day))/8640000);dot.setAttribute('cy',hi===lo?45:80-70*(r[k]-lo)/(hi-lo));dot.setAttribute('r',4);dot.setAttribute('fill','#caff60');svg.append(dot)}$('plot').append(svg)}
 $('list').textContent=rows.length?'':'尚无记录。';
 for(const r of rows){const box=node($('list'),'article','');node(box,'b',r.day+' · '+r.kind);node(box,'p',Object.entries({kcal:'能量 kcal',protein:'蛋白质 g',mins:'训练分钟',rpe:'用力',kg:'体重 kg',sleep:'睡眠 h',waist:'腰围 cm',reps:'俯卧撑',feel:'恢复'}).filter(([k])=>r[k]!=null&&r[k]!=='').map(([k,l])=>l+' '+r[k]).join('　'));if(r.note)node(box,'p',r.note);
 const row=node(box,'div','');row.className='row';node(row,'button','编辑').onclick=()=>{switchDay(r.day);f.scrollIntoView()};node(row,'button','删除').onclick=()=>{if(confirm('删除 '+r.day+' 的记录？')){const m=new Map(days);m.delete(r.day);save(m,'已删除');if(el.day.value===r.day&&!dirty)edit(r.day)}}}
 $('mode').textContent=$('keep').checked?'本机明文保存':'临时模式 · 刷新会清空'
}
f.onsubmit=e=>{e.preventDefault();try{const raw=Object.fromEntries(new FormData(f));for(const k in ranges)raw[k]=raw[k]===''?null:Number(raw[k]);const r=check(raw);if(days.has(r.day)&&!confirm('替换 '+r.day+' 的记录？'))return;const share=$('shareDay').checked;save(new Map(days).set(r.day,r),'已记录 '+r.day);edit(r.day);if(share)syncDay(r.day,r.mins||0)}catch(e){say(e.message)}};
f.oninput=e=>{if(e.target!==el.day)dirty=true};
function switchDay(d){if(!d){el.day.value=current;return}
if(dirty){if(!days.has(d)&&d!==current){current=d;el.day.value=d;$('submit').textContent='记录当天';return}
if(!confirm('放弃未提交的输入，读取所选日期？')){el.day.value=current;return}}
edit(d)}
el.day.onchange=()=>switchDay(el.day.value);
$('today').onclick=()=>switchDay(dateAt());$('metric').onchange=render;
$('keep').onchange=()=>{try{if($('keep').checked)localStorage.setItem(key,pack(days));else{if(!confirm('清除本机持久副本？当前页面记录保留。')){$('keep').checked=true;return}localStorage.removeItem(key)}render();say($('mode').textContent)}catch{$('keep').checked=!$('keep').checked;say('本机存储不可用，请导出备份')}};
$('out').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pack(days)],{type:'application/json'}));a.download='VITALIS-'+dateAt()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
$('file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>10000000)throw Error('文件过大');const m=unpack(await file.text()),n=[...m.keys()].filter(d=>days.has(d)).length;if(confirm('导入 '+m.size+' 条，覆盖 '+n+' 条同日记录？')){const merged=new Map([...days,...m]);if(m.plan&&confirm('同时使用备份中的计划？'))merged.plan=m.plan;save(merged,'已导入');fillPlan();if(!dirty)edit(el.day.value)}}catch(e){say('导入失败 '+e.message)}finally{e.target.value=''}};
try{const s=localStorage.getItem(key);if(s){days=unpack(s);$('keep').checked=true}}catch{$('keep').disabled=true;say('无法读取本机记录，已禁用持久写入')}
edit(dateAt());fillPlan();render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>say('离线缓存不可用'));
const api='https://tmktgfhynunrmftlgmnl.supabase.co',apikey='sb_publishable_iWdF6XT9XuPsmZANPYGZSw_NihW3l_X';
let token='',revision,epoch=0;
function disconnect(){
 $('dayStatus').textContent='';$('shareDay').checked=false;
 $('retrySession').hidden=true;epoch++;stopAuto();token='';revision=undefined;
 $('signin').hidden=false;$('actions').hidden=true;
 $('info').textContent='请重新登录，本页记录保留。';
}
const session=inertiaSession('vitalis',api,apikey,disconnect);
const endpoint='/rest/v1/vitalis_backup?select=revision';
async function req(path,method='GET',body,retry=true){
 const stamp=epoch;
 const headers={apikey,'Content-Type':'application/json'};
 if(token){
  const active=await session.access();
  if(stamp!==epoch)throw Error('登录已变更。');
  token=active;headers.Authorization='Bearer '+token;
 }
 if(path.startsWith('/rest'))headers.Prefer='return=representation';
 const res=await fetch(api+path,{headers,method,body:JSON.stringify(body),cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
 if(stamp!==epoch)throw Error('登录已变更。');
 if(res.status===401&&token&&retry){
  const active=await session.access(token);
  if(stamp!==epoch)throw Error('登录已变更。');
  token=active;return req(path,method,body,false);
 }
 if(!res.ok)throw Error(res.status===409?'备份已变化，请重新登录核对。':'请求失败，请核对账号、网络和登录状态。');
 return res.json()
}
let sharing=false;
async function syncDay(day,minutes){
 const status=$('dayStatus'),stamp=epoch;
 if(sharing){status.textContent='上次同步仍在进行，请稍后重试。';return}
 if(!token){status.textContent='请登录后同步已存训练。';return}
 if(!day||day>new Date(Date.now()+5*3600000).toISOString().slice(0,10)){
  status.textContent='请检查日期。TaskRing 每日 04:00 JST 换日。';return
 }
 const rpc='/rest/v1/rpc/vitalis_training_day';
 const read=()=>req(rpc,'POST',{p_day:day});
 sharing=true;
 for(const id of ['submit','shareSaved','undoShare'])$(id).disabled=true;
 status.textContent='正在核对运动分钟…';
 try{
  const prior=await read();
  if(stamp!==epoch)return;
  if(!Number.isInteger(prior))throw Error();
  if(prior!==minutes){
   if(prior&&!confirm(day+' · 将 TaskRing 中来自 VITALIS 的 '+prior+' 分钟更新为 '+minutes+' 分钟？')){
    status.textContent='已取消同步。';return
   }
   const result=await req(rpc,'POST',{p_day:day,p_minutes:minutes,p_expected:prior});
   if(stamp!==epoch||result!==minutes||await read()!==minutes)throw Error()
  }
  if(stamp===epoch)status.textContent=day+' · TaskRing '+(minutes?'已同步 '+minutes+' 分钟':'已撤回 VITALIS 分钟');
 }catch{
  if(stamp===epoch)status.textContent='同步未确认，请检查网络后重试。本机记录不受影响。'
 }finally{
  sharing=false;
  for(const id of ['submit','shareSaved','undoShare'])$(id).disabled=false
 }
}
$('shareSaved').onclick=()=>{
 const day=el.day.value,record=days.get(day);
 if(dirty||!record?.mins){$('dayStatus').textContent='请先保存所选日的训练分钟。';return}
 syncDay(day,record.mins)
};
$('undoShare').onclick=()=>syncDay(el.day.value,0);
async function run(fn){
 if(working)return;working=true;
 const buttons=document.querySelectorAll('#cloud button');
 buttons.forEach(b=>b.disabled=true);
 try{$('info').textContent='连接中…';$('info').textContent=await fn()}
 catch(e){$('info').textContent=e.message}
 finally{working=false;buttons.forEach(b=>b.disabled=false)}
}
$('signin').onsubmit=e=>{
 e.preventDefault();run(async()=>{
 stopAuto();token='';const data={email:$('email').value.trim(),password:$('pwd').value};$('pwd').value='';
 const auth=await req('/auth/v1/token?grant_type=password','POST',data);
 token=session.begin(auth,$('remember').checked);
 return inspectBackup();
 })};
async function inspectBackup(){
 stopAuto();$('signin').hidden=true;$('retrySession').hidden=false;
 const rows=await req(endpoint);revision=rows[0]?.revision;
 $('retrySession').hidden=true;$('actions').hidden=false;
 return (revision?'已发现云备份，可选择恢复。':'当前账号未读取到备份。')+(session.persisted()?'':'浏览器未允许保存登录。');
}
$('retryCloud').onclick=()=>run(inspectBackup);
$('forgetCloud').onclick=()=>{session.forget();disconnect()};
token=session.restore();
if(token)run(inspectBackup);
$('upload').onclick=()=>run(async()=>{
 $('auto').checked=false;
 if(dirty||planDirty||(!days.size&&!days.plan))return '请先提交当天记录，不能上传空备份。';
 if(!confirm('上传 '+days.size+' 天的身体、营养、计划和备注数据至个人云端，替换原备份？'))return '已取消';
 const payload=JSON.parse(pack(days));
 const rows=await req(endpoint+(revision?'&revision=eq.'+revision:''),revision?'PATCH':'POST',{payload});
 if(rows.length!==1)throw Error('版本冲突，请先核对云备份。');
 const [read]=await req(endpoint+',payload');
 if(read?.revision!==rows[0].revision||pack(unpack(JSON.stringify(read.payload)))!==JSON.stringify(payload))throw Error('回读未确认，请重新登录核对。');
 revision=read.revision;$('auto').disabled=false;return '已上传并回读 '+payload.days.length+' 天记录。'
});
$('restore').onclick=()=>run(async()=>{
 $('auto').checked=false;
 const [read]=await req(endpoint+',payload');if(!read)return '未找到备份';
 const restored=unpack(JSON.stringify(read.payload));
 if(dirty||planDirty||!confirm('使用云端 '+restored.size+' 天数据替换当前 '+days.size+' 天记录？'))return '未恢复，请先保存编辑并核对。';
 save(restored,'已恢复');fillPlan();$('auto').disabled=false;revision=read.revision;edit(dateAt());return '恢复完成'
});
$('logout').onclick=async()=>{
 if(!confirm('退出并刷新？未导出的临时记录将丢失。'))return;
 stopAuto();const t=token;session.forget();disconnect();
 try{await fetch(api+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey,Authorization:'Bearer '+t},redirect:'error',signal:AbortSignal.timeout(5000)})}finally{location.reload()}
};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});

const links=[...document.querySelectorAll('nav a')];
function activeSection(){
 let active=links[0];
 for(const link of links)if(document.querySelector(link.hash).getBoundingClientRect().top<=105)active=link;
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-2)active=links.at(-1);
 for(const link of links)link.classList.toggle('active',link===active);
}
addEventListener('scroll',activeSection,{passive:true});activeSection();
