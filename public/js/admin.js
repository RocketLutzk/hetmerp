// Hetman.ERP — Користувачі та доступи.
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
/* ---------- користувачі ---------- */
function usersB(){
 if(!can('admin'))return $('#view').innerHTML='<p class="empty">Немає доступу.</p>';
 $('#view').innerHTML=`<div class="head"><h1>Користувачі та доступи</h1></div><div class="ugrid"><div id="ul" class="scroll"></div>
 <form id="uf" class="fields" novalidate style="align-content:start"><h2>Додати користувача</h2><div><label for="up">Телефон</label><input id="up" inputmode="tel" value="+380 "></div><div class="grid2" style="gap:12px"><div><label for="un">Ім’я</label><input id="un" autocomplete="given-name" placeholder="Олена"></div><div><label for="ul2">Прізвище</label><input id="ul2" autocomplete="family-name" placeholder="Коваль"></div></div><div><label for="upin">PIN для входу</label><input id="upin" inputmode="numeric" maxlength="6" placeholder="4–6 цифр" autocomplete="off"></div><div><label for="ur">Роль</label><select id="ur">${Object.keys(ROLE).filter(r=>r!=='sa'||role()==='sa').map(r=>`<option value="${r}">${ROLE[r]}</option>`).join('')}</select></div><button class="btn red">Додати</button><div class="err" id="uerr"></div>
 <p class="small muted">Вхід — номер телефону і PIN. Передайте PIN працівнику особисто; змінити його можна у «Налаштувати доступ», а сам працівник — у головному меню.</p></form></div>${mode==='db'?'<section id="sys" class="sysb"><p class="small muted">Завантажую стан бота…</p></section>':''}`;
 if(mode==='db')loadSys();
}
function usersU(){
 if(!$('#ul'))return;
 const ids=Object.keys(users).sort((a,b)=>(users[a].role+users[a].name).localeCompare(users[b].role+users[b].name));
 $('#ul').innerHTML=`<table class="stack"><thead><tr><th>Ім’я та прізвище</th><th>Телефон</th><th>Роль</th><th>Доступ</th><th></th></tr></thead><tbody>${ids.map(id=>`<tr><td><b>${esc(users[id].name)}</b></td><td style="white-space:nowrap">${esc(fmtPhone(id))}</td><td>${id===me||(users[id].role==='sa'&&role()!=='sa')?esc(ROLE[users[id].role]):`<select data-urole="${esc(id)}" aria-label="Роль">${Object.keys(ROLE).filter(r=>r!=='sa'||role()==='sa').map(r=>`<option value="${r}" ${users[id].role===r?'selected':''}>${ROLE[r]}</option>`).join('')}</select>`}</td><td>${accSum(id)}${id!==me&&(users[id].role!=='sa'||role()==='sa')?`<br><button class="btn ghost sm" style="margin-top:6px" data-uacc="${esc(id)}">Налаштувати доступ</button>`:''}</td><td>${id===me?'<span class="muted small">це ви</span>':users[id].role==='sa'&&role()!=='sa'?'':`<button class="btn ghost sm" data-udel="${esc(id)}">Видалити</button>`}</td></tr>`).join('')}</tbody></table>`;
}
function accSum(id){
 const a=accOf(id),u=users[id],ld=u.lead&&users[u.lead]?`<br><span class="small muted">Керівник: ${esc(users[u.lead].name)}</span>`:'';if(u.role==='sa')return '<span class="small"><b>Повний доступ</b></span>'+(mode==='db'&&u.hasPin===false?' <span class="chip unp" style="font-size:12px">PIN не задано</span>':'')+ld;
 const ms=MODS.filter(m=>m.id!=='admin'&&a.mods.includes(m.id)).map(m=>m.name);if(a.acts.includes('admin'))ms.push('Користувачі');
 return `<span class="small">${esc(ms.join(', ')||'Немає доступу')}</span>${u.access?' <span class="chip" style="font-size:12px">змінено</span>':''}${u.tgOn?' <span class="chip" style="font-size:12px">Telegram</span>':''}${mode==='db'&&u.hasPin===false?' <span class="chip unp" style="font-size:12px">PIN не задано</span>':''}${a.mods.includes('yard')?`<br><span class="small muted">Двір: ${esc(a.tabs.map(t=>YTABS[t]).join(', ')||'—')}</span>`:''}${ld}`;
}
let accId=null,accD=null,accLead='';
function openAcc(id){accId=id;accLead=users[id]?.lead||'';const a=accOf(id);accD={mods:[...a.mods],tabs:[...a.tabs],acts:[...a.acts]};openId=null;showNotes=false;renderAcc()}
function renderAcc(){
 const u=users[accId];if(!u){accId=null;closeModal();return}
 const ck=(g,k,l,extra='')=>`<label class="ck"><input type="checkbox" data-acc="${g}:${k}" ${accD[g].includes(k)?'checked':''}> ${esc(l)}${extra}</label>`;
 $('#sheet').innerHTML=`<div class="head" style="margin:0"><div><h2>${esc(u.name)}</h2><p class="muted" style="margin:6px 0 0">${esc(fmtPhone(accId))} · ${esc(ROLE[u.role]||'')}</p></div><button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div>
 <div class="accg"><h3>Безпосередній керівник</h3><p class="small muted" style="margin:0 0 8px">Керівник ставить завдання і бачить звіти по своїх підлеглих</p><select data-lead>${(()=>{const bad=new Set([accId,...subsDeep(accId)]);return `<option value="">— немає —</option>`+Object.keys(users).filter(id=>!bad.has(id)).map(id=>`<option value="${esc(id)}" ${id===accLead?'selected':''}>${esc(users[id].name)}</option>`).join('')})()}</select></div>
 <div class="accg"><h3>Модулі в меню</h3>${MODS.filter(m=>m.id!=='admin').map(m=>ck('mods',m.id,m.name,m.on?'':' <span class="muted small">(незабаром)</span>')).join('')}</div>
 <div class="accg" ${accD.mods.includes('yard')?'':'hidden'}><h3>Двір — розділи</h3>${TAB_ORDER.map(t=>ck('tabs',t,YTABS[t])).join('')}</div>
 <div class="accg"><h3>Що може робити</h3>${Object.keys(ACTS).map(a=>ck('acts',a,ACTS[a])).join('')}</div>
 ${mode==='db'?`<div class="accg"><h3>PIN для входу</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="apin" inputmode="numeric" maxlength="6" placeholder="Новий PIN, 4–6 цифр" autocomplete="off" style="width:auto;flex:1"><button type="button" class="btn ghost" data-apin>Задати PIN</button></div></div>`:''}
 <div class="acts2"><button class="btn red" data-accsave>Зберегти доступ</button><button class="btn ghost" data-accreset>Типовий для ролі «${esc(ROLE[u.role]||'')}»</button></div><div class="err" id="accerr"></div>`;
 $('#modal').classList.add('on');
}


/* ---------- Telegram-бот і резервні копії (розділ адміністратора) ---------- */
async function loadSys(){
 const el=()=>$('#sys');let st=null;
 try{st=await api('/api/tgsetup')}catch(e){if(el())el().innerHTML='<p class="small muted">Стан бота недоступний.</p>';return}
 if(!el())return;
 const sa=role()==='sa';
 el().innerHTML=`<h2 class="sec" style="margin-top:36px">Telegram-бот</h2>
 ${!st.token?`<p>Бот ще не підключений. 1) У Telegram відкрийте <b>@BotFather</b> → /newbot → скопіюйте токен. 2) У Vercel додайте змінну <code>TELEGRAM_BOT_TOKEN</code> і зробіть Redeploy. 3) Поверніться сюди і натисніть «Підключити бота».</p>`
  :st.bot?`<p>Бот <b>@${esc(st.bot)}</b> працює. Кожен працівник підключає його собі в головному меню — «Підключити Telegram».</p>`:'<p>Токен додано. Залишилось зареєструвати бота.</p>'}
 ${st.token?`<button class="btn ${st.bot?'ghost':'red'}" data-tgsetup>${st.bot?'Перепідключити бота':'Підключити бота'}</button>`:''}
 <p class="small muted" style="margin-top:10px">Щоранку бот надсилає кожному зведення на день, а адміністраторам — резервну копію бази.${st.cron?'':' Щоб це запрацювало, додайте у Vercel змінну <code>CRON_SECRET</code> (будь-який довгий випадковий рядок) і зробіть Redeploy.'}</p>
 <h2 class="sec" style="margin-top:28px">Резервні копії</h2>
 <p><a class="btn ghost" href="/api/backup" download>Завантажити резервну копію зараз</a></p>
 ${sa?`<details style="margin-top:14px"><summary class="small">Відновити базу з файлу (лише головний адмін)</summary>
 <p class="small late">Усі поточні дані буде замінено даними з файлу. Спершу завантажте свіжу копію.</p>
 <div class="fields" style="max-width:480px"><input type="file" id="rsf" accept=".gz,application/gzip"><input id="rsc" placeholder="Введіть слово ВІДНОВИТИ" autocomplete="off"><button class="btn red" data-restore>Відновити</button></div></details>`:''}`;
}
