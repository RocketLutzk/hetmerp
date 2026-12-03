// Hetman.ERP — Основа: утиліти, довідники, права доступу, стан, зв’язок із сервером, демо-режим, вільні слоти.
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const hm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const toMin=s=>{const[a,b]=String(s||'0:0').split(':').map(Number);return (a||0)*60+(b||0)};
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const clock=ms=>{if(!ms)return '—';const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())};
const pDay=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fmtDay=s=>pDay(s).toLocaleDateString('uk-UA',{weekday:'long',day:'numeric',month:'long'});
const shift=(s,n)=>{const d=pDay(s);d.setDate(d.getDate()+n);return dstr(d)};
const fmtPhone=id=>id?'+'+id.slice(0,3)+' '+id.slice(3,5)+' '+id.slice(5,8)+' '+id.slice(8,10)+' '+id.slice(10):'';
const normPhone=v=>{let d=String(v).replace(/\D/g,'');if(d.length===9)d='380'+d;else if(d.length===10&&d[0]==='0')d='38'+d;return /^380\d{9}$/.test(d)?d:null};
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const LOGO=`<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="var(--ink)"/><rect x="8" y="11" width="5" height="22" fill="var(--bg)"/><rect x="26" y="16" width="5" height="17" fill="var(--bg)"/><rect x="8" y="20" width="23" height="4" fill="var(--bg)"/><circle cx="28.5" cy="12" r="5" fill="#e4002b"/><rect x="27.5" y="4" width="2" height="4" fill="#e4002b"/><rect x="23" y="11" width="11" height="2" fill="var(--ink)" opacity=".35"/></svg>`;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

const T={tir:'Тір (фура)',truck:'Авто 5–10 т',bus:'Бус'};
const TS={tir:'Тір',truck:'5–10 т',bus:'Бус'};
const OP={load:'Завантаження',unload:'Розвантаження'};
const OPS={load:'завант.',unload:'розвант.'};
const ROLE={sa:'Головний адмін',logist:'Логіст',guard:'Охорона',warehouse:'Кер. складу',prodhead:'Кер. виробництва'};
const ST={planned:'Заплановано',arrived:'На території',docking:'На рампі',done:'Оброблено',left:'Виїхав',noshow:'Не приїхав',cancelled:'Скасовано',edited:'Змінено',shifted:'Час зсунуто'};
const CAN={book:['logist','prodhead','sa'],gate:['guard','prodhead','sa'],dock:['warehouse','prodhead','sa'],cascade:['warehouse','prodhead','sa'],all:['guard','warehouse','prodhead','sa'],admin:['prodhead','sa']};
const TABS={logist:['plan','new'],guard:['guard'],warehouse:['wh','plan'],prodhead:['over','plan','new','wh','guard','settings','users'],sa:['over','plan','new','wh','guard','settings','users']};
const TL={queue:'Екран черги',yrep:'Звіт по двору',tmy:'Мої завдання',tteam:'Команда',tdash:'Дашборд',trep:'Звіти',tnew:'+ Нове завдання',plan:'Графік',new:'Новий запис',guard:'Дашборд КПП',wh:'Дашборд складу',over:'Дашборд',settings:'Налаштування',users:'Користувачі'};
const DEF={workStart:480,workEnd:1200,step:30,intervals:{tir:{load:90,unload:60},truck:{load:90,unload:60},bus:{load:30,unload:30}},
 gates:[{id:'g1',name:'Рампа 1',types:['tir','truck']},{id:'g2',name:'Рампа 2',types:['tir','truck']},{id:'g3',name:'Рампа 3 (буси)',types:['bus']}]};
const normS=d=>{const s=JSON.parse(JSON.stringify(DEF));if(!d)return s;
 for(const k of ['workStart','workEnd','step'])if(typeof d[k]==='number')s[k]=d[k];
 for(const t in s.intervals)for(const o in s.intervals[t]){const v=d.intervals?.[t]?.[o];if(typeof v==='number'&&v>0)s.intervals[t][o]=v}
 if(Array.isArray(d.gates))s.gates=d.gates.filter(g=>g&&g.id).map(g=>({id:String(g.id),name:String(g.name||g.id),types:Array.isArray(g.types)?g.types.filter(t=>T[t]):[]}));
 return s};

let db=null,mode='wait',usersReady=false,slow=false;
let users={},settings=normS(null),bookings=[],demo=[];
let mod=null,me=null,day=today(),tab=null,unB=null,openId=null,fm=null,q='',built=null,whSel={};
let drv={},blocks=[],assets=null,tasks=[],notes=[],audit=[],week=[],unN=null,unA=null,unW=null,subFor=null,weekFor=null,showNotes=false,dNotes=[],dAudit=[];
const role=()=>users[me]?.role;
/* доступи: модулі, розділи Двору, дії. Типові — за роллю, адмін може змінити для кожного */
const YTABS={over:'Дашборд керівника',plan:'Графік',new:'Новий запис',wh:'Дашборд складу',guard:'Дашборд КПП',queue:'Екран черги (ТВ)',yrep:'Звіт по двору',settings:'Налаштування'};
const TAB_ORDER=['over','plan','new','wh','guard','queue','yrep','settings'];
const ACTS={book:'Створювати записи',seeAll:'Бачити записи всіх логістів',gate:'КПП: заїзд, виїзд, «не приїхав»',dock:'Склад: ставити на рампу і завершувати',cascade:'Редагувати будь-які записи і зсувати наступні',settings:'Змінювати налаштування двору',admin:'Керувати користувачами і доступами',tasksAll:'Завдання: бачити всі завдання і звіти компанії'};
const MODIDS=['yard','tasks','stock','prod','sales','buy','fin','hr'];
const DEFACC={
 logist:{mods:['yard','tasks'],tabs:['plan','new'],acts:['book']},
 guard:{mods:['yard','tasks'],tabs:['guard','queue'],acts:['gate','seeAll']},
 warehouse:{mods:['yard','tasks','stock'],tabs:['wh','plan'],acts:['dock','cascade','seeAll']},
 prodhead:{mods:[...MODIDS],tabs:[...TAB_ORDER],acts:Object.keys(ACTS)},
 sa:{mods:[...MODIDS],tabs:[...TAB_ORDER],acts:Object.keys(ACTS)}};
const NOACC={mods:[],tabs:[],acts:[]};
function accOf(id){const u=users[id];if(!u)return NOACC;if(u.role==='sa')return DEFACC.sa;const a=u.access;
 if(a&&Array.isArray(a.mods))return {mods:a.mods.filter(x=>MODIDS.includes(x)),tabs:(a.tabs||[]).filter(x=>YTABS[x]),acts:(a.acts||[]).filter(x=>ACTS[x])};
 return DEFACC[u.role]||NOACC}
const acc=()=>accOf(me);
const can=a=>acc().acts.includes(a);
const mine=b=>can('seeAll')||b.createdBy===me;
const ownEdit=b=>can('cascade')||(can('book')&&b.createdBy===me);
const canEdit=b=>b&&b.status==='planned'&&ownEdit(b);
const dshort=s=>{const[y,m,d]=s.split('-');return d+'.'+m};
const busy=b=>!['cancelled','noshow'].includes(b.status);
const len=(t,o)=>settings.intervals[t][o];
const gName=id=>settings.gates.find(g=>g.id===id)?.name||'—';
const uName=id=>users[id]?.name||fmtPhone(id)||'—';
const late=b=>b.status==='planned'&&b.date===today()&&nowMin()>b.start+15;

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),3200)}
async function run(fn,ok){try{await fn();if(ok)toast(ok);return true}catch(e){toast(e&&e.server?e.message:e&&e.code==='invalid_argument'?'Немає права запису. Попросіть власника дати доступ «Contributor».':e&&e.code==='quota_exceeded'?'Сховище заповнене — видаліть старі записи.':'Не вдалося зберегти. Спробуйте ще раз.');return false}}

/* ---------- сховище ---------- */
const W={
 setB:(id,d)=>db?db.doc('bookings/'+id).set(d):(demo=demo.filter(b=>b.id!==id).concat({id,...d}),loadDemo()),
 updB:(id,p)=>db?db.doc('bookings/'+id).update(p):(demo=demo.map(b=>b.id===id?{...b,...p,t:{...(b.t||{}),...(p.t||{})}}:b),loadDemo()),
 setU:(id,d)=>db?db.doc('users/'+id).set(d):(users[id]=d,refresh()),
 delU:id=>db?db.doc('users/'+id).delete():(delete users[id],refresh()),
 setS:d=>db?db.doc('config/settings').set(d):(settings=normS(d),refresh()),
 note:d=>db?db.collection('notes').add(d):(dNotes.push({id:uid(),...d}),notes=dNotes.filter(n=>n.to===me),refresh()),
 readNote:id=>db?db.doc('notes/'+id).update({read:true}):(dNotes=dNotes.map(n=>n.id===id?{...n,read:true}:n),notes=dNotes.filter(n=>n.to===me),refresh()),
 setD:(id,d)=>db?db.doc('drivers/'+id).set(d):(drv[id]=d),
 addBlk:(id,d)=>db?db.doc('blocks/'+id).set(d):(blocks=blocks.concat({id,...d}),drawBlk(),refresh()),
 delBlk:id=>db?db.doc('blocks/'+id).delete():(blocks=blocks.filter(k=>k.id!==id),drawBlk(),refresh()),
 setT:(id,d)=>db?db.doc('tasks/'+id).set(d):(tasks=tasks.filter(x=>x.id!==id).concat({id,...d}),refresh()),
 updT:(id,p)=>db?db.doc('tasks/'+id).update(p):(tasks=tasks.map(x=>x.id===id?{...x,...p}:x),refresh()),
 audit:d=>db?db.collection('audit').add(d):(dAudit.unshift({id:uid(),...d}),audit=dAudit.slice(0,50),refresh())
};
const logAudit=(b,text)=>Promise.resolve().then(()=>W.audit({at:Date.now(),by:me,bid:b.id||'',date:b.date||day,plate:b.plate||'',text})).catch(()=>{});
const sendNote=d=>Promise.resolve().then(()=>W.note(d)).catch(()=>{});
function subMe(){
 if(subFor===me)return;subFor=me;
 if(unN)unN();if(unA)unA();unN=unA=null;notes=[];audit=[];
 if(!me)return;
 if(mode==='demo'){notes=dNotes.filter(n=>n.to===me);audit=dAudit.slice(0,50);return}
 if(!db)return;
 unN=db.collection('notes').where('to','==',me).onSnapshot(s=>{notes=s.docs.map(x=>({id:x.id,...x.data()})).sort((a,b)=>b.at-a.at);refresh()},()=>{});
 if(can('admin'))unA=db.collection('audit').orderBy('at','desc').limit(60).onSnapshot(s=>{audit=s.docs.map(x=>({id:x.id,...x.data()}));refresh()},()=>{});
}
function subW(){
 if(weekFor===day)return;weekFor=day;
 const to=shift(day,6);
 if(mode==='demo'){week=demo.filter(b=>b.date>=day&&b.date<=to);return}
 if(!db)return;if(unW)unW();week=[];
 unW=db.collection('bookings').where('date','>=',day).where('date','<=',to).onSnapshot(s=>{week=s.docs.map(x=>({id:x.id,...x.data()}));if(tab==='over')refresh()},()=>{});
}
function loadDemo(){bookings=demo.filter(b=>b.date===day);if(weekFor){const to=shift(weekFor,6);week=demo.filter(b=>b.date>=weekFor&&b.date<=to)}refresh()}
function subB(){
 if(mode==='demo')return loadDemo();
 if(!db)return;
 if(unB)unB();
 bookings=[];
 unB=db.collection('bookings').where('date','==',day).onSnapshot(s=>{bookings=s.docs.map(x=>({id:x.id,...x.data()}));refresh()},()=>toast('Зв’язок із записами втрачено. Оновіть сторінку.'));
}
function startDemo(){
 mode='demo';usersReady=true;
 users={'380500000001':{name:'Олена (логіст)',role:'logist'},'380500000005':{name:'Марія (логіст)',role:'logist'},'380500000002':{name:'КПП-1',role:'guard'},'380500000003':{name:'Ірина (склад)',role:'warehouse'},'380500000004':{name:'Андрій (виробництво)',role:'prodhead'}};
 const d=today(),mk=(start,type,op,gate,plate,driver,company,status,by='380500000001')=>({id:uid(),date:d,start,len:len(type,op),type,op,gate,plate,driver,dphone:'',company,cargo:'',note:'',status,createdBy:by,createdAt:Date.now(),t:status==='planned'?{}:{arr:Date.now()-50*6e4,dock:status==='docking'||status==='done'?Date.now()-35*6e4:0},log:[{s:'planned',at:Date.now()-864e5,by}]});
 demo=[mk(480,'tir','load','g1','BC 1234 HK','Петро С.','ТОВ «Захід-Транс»','done'),mk(600,'tir','unload','g2','AA 7781 OP','Василь К.','ФОП Кравець','docking'),mk(660,'truck','load','g1','BC 0912 AX','Ігор М.','Нова Пошта','arrived','380500000005'),mk(780,'bus','load','g3','BC 5550 EE','Олег Т.','Власний транспорт','planned'),mk(840,'tir','load','g1','KA 3300 BB','Сергій Л.','ТОВ «Логістик Плюс»','planned','380500000005'),mk(930,'truck','unload','g1','BC 7001 CT','Роман Д.','ФОП Дячук','planned')];
 users['380500000001'].lead=users['380500000005'].lead=users['380500000003'].lead='380500000004';users['380500000002'].lead='380500000003';
 const N=Date.now(),D=864e5,tk=(title,assignee,author,status,pri,dueOff,ago,doneAgo)=>({id:'t'+uid(),title,desc:'',assignee,author,status,priority:pri,due:shift(today(),dueOff),createdAt:N-ago*D,updatedAt:N,doneAt:doneAgo!=null?N-doneAgo*D:0,comments:[],log:[{s:'new',at:N-ago*D,by:author}]});
 tasks=[tk('Підготувати графік відвантажень на тиждень','380500000001','380500000004','work','high',1,2),tk('Перевірити залишки склотари','380500000003','380500000004','review','normal',0,3),tk('Інвентаризація етикеток','380500000003','380500000004','new','urgent',-1,4),
  tk('Узгодити рейс з «Захід-Транс»','380500000005','380500000004','done','normal',-2,6,3),tk('Звіт по простоях на рампах','380500000003','380500000004','done','high',-5,9,7),tk('Оновити список перевізників','380500000001','380500000004','done','low',-3,8,1),
  tk('Перевірити пропуски на КПП','380500000002','380500000003','new','normal',2,1),tk('Навести лад біля рампи 3','380500000002','380500000003','done','normal',-1,5,2)];
 for(const [pl,dr,ph,ty] of [['BC 1234 HK','Петро С.','+380 67 111 22 33','tir'],['AA 7781 OP','Василь К.','+380 50 222 33 44','tir'],['BC 0912 AX','Ігор М.','','truck'],['BC 5550 EE','Олег Т.','+380 93 555 00 11','bus']])drv[pkey(pl)]={plate:pl,driver:dr,dphone:ph,type:ty,uses:3,last:Date.now()};
 blocks=[{id:'kd1',gate:'all',daily:true,date:'',start:780,end:810,reason:'Обідня перерва'}];
 loadDemo();
}
/* ---------- зв'язок із сервером (Vercel + MongoDB) ---------- */
async function api(url,b,method){
 const r=await fetch(url,{method:method||(b?'POST':'GET'),headers:b?{'Content-Type':'application/json'}:{},body:b?JSON.stringify(b):undefined,credentials:'same-origin'});
 let j=null;try{j=await r.json()}catch(e){}
 if(!r.ok||!j){const e=new Error(j?.error||('HTTP '+r.status));e.status=r.status;e.server=!!j?.error;e.code=r.status===403?'denied':'unavailable';throw e}
 return j;
}
/* оболонка з тим самим інтерфейсом, що й база Claude: collection/doc/where/onSnapshot/set/update/delete */
function mkDb(){
 const subs=new Map();let sid=0,timer=null,busyP=false,again=false,stopped=false;
 const snapQ=docs=>({docs:docs.map(d=>({id:d.id,exists:true,data:()=>d.data,metadata:{fromCache:false}})),size:docs.length,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]});
 const snapD=(id,docs)=>{const d=docs[0];return {id,exists:!!d,data:()=>d?d.data:undefined,metadata:{fromCache:false,hasPendingWrites:false}}};
 async function poll(){
  if(stopped)return;if(busyP){again=true;return}busyP=true;
  const list=[...subs.values()];
  if(list.length){try{const r=await api('/api/sync',{queries:list.map(x=>x.q)});
    r.results.forEach((res,i)=>{const x=list[i],k=JSON.stringify(res.docs);if(k!==x.last){x.last=k;try{x.next(x.q.id?snapD(x.q.id,res.docs):snapQ(res.docs))}catch(e){console.error(e)}}});netOk(true)}
   catch(e){if(e.status===401)onUnauth();else netOk(false)}}
  busyP=false;if(again){again=false;poll()}
 }
 const loop=()=>{clearTimeout(timer);if(stopped)return;timer=setTimeout(async()=>{await poll();loop()},document.hidden?60000:12000)};
 const soon=()=>{clearTimeout(timer);timer=setTimeout(async()=>{await poll();loop()},120)};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)soon()});
 const write=async(op,path,data)=>{await api('/api/write',{op,path,data});soon()};
 const docRef=path=>{const id=path.split('/')[1];return {id,path,
  get:async()=>snapD(id,(await api('/api/sync',{queries:[{c:path.split('/')[0],id}]})).results[0].docs),
  set:d=>write('set',path,d),update:d=>write('update',path,d),delete:()=>write('delete',path),
  onSnapshot:(next,err)=>{const k=++sid;subs.set(k,{q:{c:path.split('/')[0],id},next,err,last:null});soon();return ()=>subs.delete(k)}}};
 const query=q=>({
  where:(f,op,v)=>query({...q,where:[...(q.where||[]),[f,op,v]]}),
  orderBy:(f,dir)=>query({...q,orderBy:[f,dir||'asc']}),
  limit:n=>query({...q,limit:n}),
  get:async()=>snapQ((await api('/api/sync',{queries:[q]})).results[0].docs),
  onSnapshot:(next,err)=>{const k=++sid;subs.set(k,{q,next,err,last:null});soon();return ()=>subs.delete(k)}});
 return {doc:docRef,collection:c=>({...query({c}),path:c,doc:id=>docRef(c+'/'+(id||uid()+uid())),add:async d=>{const r=docRef(c+'/'+uid()+uid());await r.set(d);return r}}),
  stop:()=>{stopped=true;clearTimeout(timer);subs.clear()},refresh:soon};
}
let netBad=false;function netOk(ok){if(netBad===!ok)return;netBad=!ok;const b=$('#banner');if(b&&mode==='db')b.innerHTML=netBad?'<div class="banner">Немає зв’язку із сервером — дані можуть бути застарілими. Повторюю спробу…</div>':''}
function onUnauth(){if(!me)return;stopData();me=null;users={};usersReady=true;built=null;closeModal();refresh();toast('Сесія завершилась — увійдіть знову')}
let firstRun=false,tgReady=false;
function stopData(){if(db&&db.stop)db.stop();db=null;unB=unN=unA=unW=null;subFor=null;weekFor=null;tasks=[];notes=[];audit=[];bookings=[];drv={};blocks=[];usersReady=false}
function startData(){
 db=mkDb();
 assets={upload:(f,o)=>new Promise((ok,no)=>{const rd=new FileReader();rd.onload=()=>api('/api/file',{name:f.name,type:o?.type||f.type,data:String(rd.result).split(',')[1]}).then(ok,no);rd.onerror=()=>no(new Error('read'));rd.readAsDataURL(f)}),
  delete:id=>api('/api/file?id='+encodeURIComponent(id),null,'DELETE')};
 db.collection('users').onSnapshot(s=>{users={};s.docs.forEach(x=>users[x.id]=x.data());usersReady=true;slow=false;refresh()});
 db.collection('drivers').onSnapshot(s=>{drv={};s.docs.forEach(x=>drv[x.id]=x.data())});
 db.collection('blocks').onSnapshot(s=>{blocks=s.docs.map(x=>({id:x.id,...x.data()}));refresh();drawBlk()});
 db.collection('tasks').onSnapshot(s=>{tasks=s.docs.map(x=>({id:x.id,...x.data()}));refresh()});
 db.doc('config/settings').onSnapshot(s=>{settings=normS(s.exists?s.data():null);refresh()});
 subB();
}
async function boot(){
 let r=null;
 try{r=await api('/api/me')}catch(e){}
 if(!r){startDemo();return}
 mode='db';firstRun=!!r.empty;tgReady=!!r.tg;
 if(r.user){me=r.user.id;users={[me]:r.user};startData()}else{me=null;usersReady=true}
 refresh();
}

/* ---------- слоти ---------- */
function freeGates(start,l,type,ex){ex=[].concat(ex||[]);return settings.gates.filter(g=>g.types.includes(type)&&!blockedFor(g.id,start,l)&&!bookings.some(b=>!ex.includes(b.id)&&busy(b)&&b.gate===g.id&&b.start<start+l&&start<b.start+b.len))}
/* наступні записи на тій самій рампі, які зсуваються разом із редагованим */
function followers(){
 const old=fm?.editId?bookings.find(b=>b.id===fm.editId):null;
 if(!old||!can('cascade')||old.date!==day)return {old,list:[]};
 return {old,list:bookings.filter(b=>b.id!==old.id&&b.gate===old.gate&&b.status==='planned'&&b.start>=old.start).sort((a,b)=>a.start-b.start)};
}
function cascadePlan(){
 const {old,list}=followers();
 if(!old||fm.start==null||fm.gate!==old.gate)return {d:0,items:[]};
 const d=(fm.start+len(fm.type,fm.op))-(old.start+old.len);
 if(d===0||(d<0&&!fm.pull))return {d,items:[]};
 const ids=list.map(b=>b.id);
 return {d,items:list.map(b=>{const ns=b.start+d;return {b,ns,warn:ns+b.len>settings.workEnd?'після кінця робочого дня':bookings.some(x=>!ids.includes(x.id)&&x.id!==old.id&&busy(x)&&x.gate===b.gate&&x.start<ns+b.len&&ns<x.start+x.len)?'перетин з авто на рампі':''}})};
}
const exIds=()=>fm?.editId?[fm.editId,...followers().list.map(b=>b.id)]:[];

