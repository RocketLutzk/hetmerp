// Hetman.ERP — Вхід, головне меню модулів, оболонка сторінки.
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
/* ---------- вхід ---------- */
function ivtHTML(){return `<div class="r hd"><span>Тип авто</span><span class="num">Завант.</span><span class="num">Розвант.</span></div>`+Object.keys(T).map(t=>`<div class="r"><span><b class="wide">${T[t]}</b></span><b class="t num">${settings.intervals[t].load}<small class="muted"> хв</small></b><b class="t num">${settings.intervals[t].unload}<small class="muted"> хв</small></b></div>`).join('')}
function renderLogin(){
 const first=mode==='db'?firstRun:usersReady&&!Object.keys(users).length;
 if(built!=='login'){built='login';
  $('#app').innerHTML=`<div class="lg-top"><button class="btn ghost sm" data-thm></button></div>
  <main class="lg"><div class="lg-box">
   <div class="lg-mark">Hetman<span>.</span><em class="erp">ERP</em></div>
   <h1 class="lg-hi">Вас вітає Hetman</h1>
   <form id="lf" novalidate><label for="ph" class="sr">Номер телефону</label><input id="ph" class="phone" inputmode="tel" autocomplete="tel" placeholder="+380 __ ___ __ __" value="+380 " aria-label="Номер телефону">
   <label for="pin" class="sr">PIN-код</label><input id="pin" class="phone" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="PIN-код" aria-label="PIN-код">
   <div id="nmw" hidden><label for="nm">Ваше ім’я та прізвище</label><input id="nm" autocomplete="name"></div>
   <p id="first" class="small" hidden>Користувачів ще немає: цей номер стане <b>головним адміном</b>, а введений PIN — його паролем.</p>
   <button class="btn red" id="lb">Увійти</button><div class="err" id="lerr"></div><p class="small muted" id="lstat"></p></form>
  </div></main><div id="banner"></div>`;
 }
 $('#nmw').hidden=!first;$('#first').hidden=!first;
 $('#lb').disabled=!usersReady;
 $('#lstat').textContent=slow?'Дані поки недоступні — перевірте з’єднання.':!usersReady?'Підключення до бази…':'';
 $('#banner').innerHTML=mode==='demo'?`<div class="banner">Демо-режим без спільної бази: дані живуть лише в цій вкладці. Номери для входу: 050 000 00 01 і …05 — логісти, …02 — охорона, …03 — склад, …04 — керівник.</div>`:'';
}
function doLogin(e){
 e.preventDefault();
 const id=normPhone($('#ph').value),pin=$('#pin').value.trim(),err=$('#lerr');
 if(!id){err.textContent='Введіть номер у форматі +380 XX XXX XX XX';return}
 if(!/^\d{4,6}$/.test(pin)){err.textContent='Введіть PIN — від 4 до 6 цифр';return}
 if(mode==='demo'){if(!users[id]){err.textContent='Номер не зареєстровано.';return}me=id;ls.set('yard.me',id);tab=null;refresh();return}
 if(mode!=='db')return;
 const lb=$('#lb');lb.disabled=true;err.textContent='';
 api('/api/login',{phone:id,pin,name:$('#nm').value.trim()}).then(r=>{tgReady=!!r.tg;me=r.user.id;users={[me]:r.user};firstRun=false;tab=null;mod=null;startData();refresh()},x=>{err.textContent=x.message||'Не вдалося увійти';lb.disabled=false});
}

/* ---------- головне меню модулів ---------- */
const IC={
 yard:'<path d="M3 16V7h11v9M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
 stock:'<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-6h10v6M7 17h10"/>',
 prod:'<path d="M3 20V10l5 3V10l5 3V6h3v14z"/><path d="M18 20V4h2v16"/>',
 sales:'<path d="M4 19V5M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/>',
 buy:'<path d="M3 4h2l2 11h11l2-8H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
 fin:'<rect x="3" y="6" width="18" height="12"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
 hr:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.3"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>',
 tasks:'<rect x="4" y="4" width="16" height="16"/><path d="M8 9l2 2 4-4M8 15h8"/>',
 admin:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>'};
const MODS=[
 {id:'yard',ic:'yard',name:'Двір',desc:'Запис авто на завантаження і розвантаження, КПП, рампи',roles:['logist','guard','warehouse','prodhead','sa'],on:true},
 {id:'tasks',ic:'tasks',name:'Завдання',desc:'Доручення, контроль виконання, дашборд і звіти',roles:[],on:true},
 {id:'stock',ic:'stock',name:'Склад',desc:'Залишки, приймання, переміщення, відвантаження',roles:['warehouse','prodhead','sa']},
 {id:'prod',ic:'prod',name:'Виробництво',desc:'Плани, партії, рецептури, контроль якості',roles:['prodhead','sa']},
 {id:'sales',ic:'sales',name:'Продажі та CRM',desc:'Клієнти, замовлення, договори',roles:['logist','prodhead','sa']},
 {id:'buy',ic:'buy',name:'Закупівлі',desc:'Постачальники, сировина, тара',roles:['warehouse','prodhead','sa']},
 {id:'fin',ic:'fin',name:'Фінанси',desc:'Платежі, рахунки, звіти',roles:['prodhead','sa']},
 {id:'hr',ic:'hr',name:'Персонал',desc:'Співробітники, зміни, табель',roles:['prodhead','sa']},
 {id:'admin',ic:'admin',name:'Користувачі та доступи',desc:'Хто куди заходить і що бачить',roles:['prodhead','sa'],on:true}];
const visMods=()=>MODS.filter(m=>m.id==='admin'?can('admin'):acc().mods.includes(m.id));
function hello(){const h=new Date().getHours();return h<5?'Доброї ночі':h<12?'Доброго ранку':h<18?'Доброго дня':'Доброго вечора'}
function yardLine(){
 if(day!==today())return '';
 const b=bookings.filter(busy);
 if(!can('seeAll')){const m=b.filter(x=>x.createdBy===me);return `Ваших записів сьогодні: <b>${m.length}</b>`}
 if(can('dock')&&!can('admin'))return `На рампах <b>${b.filter(x=>x.status==='docking').length}</b> · чекають <b>${b.filter(x=>x.status==='arrived').length}</b>`;
 return `Сьогодні записів <b>${b.length}</b> · на території <b>${b.filter(x=>['arrived','docking','done'].includes(x.status)).length}</b>`;
}
function taskLine(){const my=tasks.filter(t=>t.assignee===me&&tActive(t)),ov=my.filter(tOver).length,rv=tasks.filter(t=>t.status==='review'&&tVisible(t)&&tManage(t)&&t.assignee!==me).length;
 return `Мої активні <b>${my.length}</b>${ov?` · <span class="late">прострочено ${ov}</span>`:''}${rv?` · на перевірку <b>${rv}</b>`:''}`}
function renderHub(){
 if(day!==today())setDay(today());
 const u=users[me]||{},fn=u.firstName||String(u.name||'').split(' ')[0],un=notes.filter(n=>!n.read).length;
 const card=m=>{const live=m.id==='yard'?yardLine():m.id==='tasks'?taskLine():m.id==='admin'?`Користувачів: <b>${Object.keys(users).length}</b>`:'';
  return m.on?`<button class="mod" data-mod="${m.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[m.ic]}</svg><b>${m.name}</b><span>${m.desc}</span>${live?`<em>${live}</em>`:''}<i>Відкрити →</i></button>`
  :`<div class="mod soon" aria-disabled="true"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[m.ic]}</svg><b>${m.name}</b><span>${m.desc}</span><i>Незабаром</i></div>`};
 const ms=visMods(),work=ms.filter(m=>m.id!=='admin'),adm=ms.filter(m=>m.id==='admin');
 if(built!=='hub'){built='hub';
  $('#app').innerHTML=`<header class="top"><div class="brand"><b>Hetman<span>.</span><em class="erp">ERP</em></b></div>
  <div class="who"><button class="btn ghost sm" data-thm></button><button class="btn ghost sm" data-notes id="bell"></button><span id="whoami" class="small"></span><button class="btn ghost sm" data-out>Вийти</button></div></header>
  <div id="banner"></div><main class="band" id="hub"></main>`;
 }
 $('#bell').innerHTML=`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg><span class="lbl">Сповіщення</span>${un?` <span class="cnt">${un}</span>`:''}`;$('#bell').setAttribute('aria-label','Сповіщення'+(un?': '+un:''));
 $('#whoami').innerHTML=`<b>${esc(uName(me))}</b> <span class="pill">${esc(ROLE[role()]||'')}</span>`;
 $('#banner').innerHTML=mode==='demo'?'<div class="banner">Демо-режим: дані живуть лише в цій вкладці.</div>':'';
 $('#hub').innerHTML=`<h1>${hello()}, ${esc(fn)}</h1><p class="muted" style="margin:8px 0 28px">${esc(fmtDay(today()))} · оберіть модуль${mode==='db'?' · <button class="linkb" data-mypin>Змінити мій PIN</button>':''}${mode==='db'&&tgReady?(users[me]?.tgOn?' · Telegram підключено (<button class="linkb" data-tgoff>вимкнути</button>)':' · <button class="linkb" data-tglink>Підключити Telegram</button>'):''}</p>
 <div class="mods">${work.map(card).join('')||'<p class="empty">Вам ще не відкрили жодного модуля. Зверніться до адміністратора.</p>'}</div>
 ${adm.length?`<h2 class="sec" style="margin-top:36px">Адміністрування</h2><div class="mods">${adm.map(card).join('')}</div>`:''}`;
 if(unp||showM){}else if(showNotes)renderNotes();else if(openT)renderTask();else if(openId)renderModal();
 remind();
}

/* ---------- оболонка ---------- */
function refresh(){
 if(!me||!users[me]){if(me&&usersReady&&!users[me]){me=null;ls.set('yard.me',null)}return renderLogin()}
 subMe();
 const ms=visMods();
 if(!mod){if(ms.filter(m=>m.on).length===1)mod=ms.find(m=>m.on).id;else return renderHub()}
 if(built!=='app-'+mod)built=null;
 let tabs=mod==='admin'?['users']:mod==='tasks'?['tmy',...(isLead()?['tteam','tdash','trep']:[]),'tnew']:TAB_ORDER.filter(t=>acc().tabs.includes(t));
 if(!tabs.length)tabs=['none'];
 if(mod==='yard'&&fm?.editId&&!tabs.includes('new'))tabs.push('new');
 if(!tabs.includes(tab))tab=(mod==='yard'&&acc().tabs.find(t=>tabs.includes(t)))||tabs[0];
 if(tab==='over')subW();
 if(!built){built='app-'+mod;
  $('#app').innerHTML=`<header class="top"><div class="brand">${ms.filter(m=>m.on).length>1?'<button class="btn ghost sm" data-hub aria-label="До модулів">← Модулі</button>':''}<b>Hetman<span>.</span><em class="erp">ERP</em></b><span class="muted small">${mod==='admin'?'Адміністрування':mod==='tasks'?'Завдання':'Двір'}</span></div>
  <div class="daynav"${mod!=='yard'?' hidden':''}><button class="btn ghost sm" data-day="-1" aria-label="Попередній день">←</button><input type="date" id="dp" style="width:auto;min-height:36px;padding:4px 8px"><button class="btn ghost sm" data-day="1" aria-label="Наступний день">→</button><button class="btn ghost sm" data-day="0">Сьогодні</button></div>
  <div class="who"><button class="btn ghost sm" data-thm></button><button class="btn ghost sm" data-notes id="bell"></button><span id="whoami" class="small"></span><button class="btn ghost sm" data-out>Вийти</button></div></header>
  <div id="banner"></div><nav class="tabs scroll" id="tabs"></nav><main class="band" id="view"></main>`;
  buildView();
 }
 $('#dp').value=day;
 $('#whoami').innerHTML=`<b>${esc(uName(me))}</b> <span class="pill">${esc(ROLE[role()]||'')}</span>`;
 $('#banner').innerHTML=mode==='demo'?'<div class="banner">Демо-режим: дані живуть лише в цій вкладці.</div>':'';
 const un=notes.filter(n=>!n.read).length;
 $('#bell').innerHTML=`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg><span class="lbl">Сповіщення</span>${un?` <span class="cnt">${un}</span>`:''}`;$('#bell').setAttribute('aria-label','Сповіщення'+(un?': '+un:''));
 $('#tabs').innerHTML=tabs.map(t=>`<button data-tab="${t}" class="${t===tab?'on':''}">${t==='new'&&fm?.editId||t==='tnew'&&tfm?.editId?'Редагування':TL[t]}</button>`).join('');
 const v=V[tab];v.u?v.u():v.b();
 if(unp||showM){}else if(showNotes)renderNotes();else if(accId)renderAcc();else if(openT)renderTask();else if(openId)renderModal();
 remind();
}
function buildView(){const v=V[tab];v.b();if(v.u)v.u()}
function setDay(d){day=d;if(fm)fm.start=null;subB();if(String(built).startsWith('app-'))buildView()}

