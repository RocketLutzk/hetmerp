// Hetman.ERP — Картки, обробка подій, запуск.
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
/* таблиця розділів: які функції малюють кожну вкладку */
const V={tmy:{b:tMyB},tteam:{b:tTeamB},tdash:{b:tDashB},trep:{b:tRepB},tnew:{b:tNewB,u:()=>{}},none:{b:()=>{$('#view').innerHTML='<p class="empty">Вам ще не відкрили жодного розділу. Зверніться до адміністратора.</p>'}},plan:{b:planB},new:{b:newB,u:newU},guard:{b:guardB,u:guardU},wh:{b:whB},over:{b:overB},settings:{b:()=>{setB0();drawBlk()},u:()=>drawBlk()},queue:{b:queueB},yrep:{b:yrepB},users:{b:usersB,u:usersU}};
/* ---------- картка запису ---------- */
function renderModal(){
 const b=bookings.find(x=>x.id===openId);
 if(!b||!mine(b)){closeModal();return}
 const kv=(k,v)=>v?`<dt>${k}</dt><dd>${v}</dd>`:'';
 const acts=[actBtns(b)];
 if(can('dock')&&b.status==='arrived')acts.push(`<select data-whsel="${esc(b.id)}" aria-label="Рампа">${settings.gates.filter(g=>g.types.includes(b.type)).map(g=>`<option value="${esc(g.id)}" ${g.id===(whSel[b.id]||b.gate)?'selected':''}>${esc(g.name)}</option>`).join('')}</select><button class="btn red" data-act="docking" data-id="${esc(b.id)}">На рампу</button>`);
 if(can('dock')&&b.status==='docking')acts.push(`<button class="btn" data-act="done" data-id="${esc(b.id)}">Завершити</button>`);
 if(canEdit(b))acts.push(`<button class="btn ghost" data-edit="${esc(b.id)}">Редагувати / перенести</button><button class="btn ghost" data-act="cancelled" data-id="${esc(b.id)}">Скасувати запис</button>`);
 if(ownEdit(b)&&['cancelled','noshow'].includes(b.status))acts.push(`<button class="btn ghost" data-act="planned" data-id="${esc(b.id)}">Відновити</button>`);
 $('#sheet').innerHTML=`<div class="head" style="margin:0"><div><h2 class="plate" style="font-size:32px">${esc(b.plate)}</h2><p style="margin:6px 0 0"><b class="t">${hm(b.start)}–${hm(b.start+b.len)}</b> · ${esc(fmtDay(b.date))}</p></div><button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div>
 <p style="margin:12px 0 0"><span class="chip s-${esc(b.status)}">${esc(ST[b.status])}</span>${late(b)?' <span class="late">запізнюється</span>':''}</p>
 <dl class="kv">${kv('Тип авто',esc(T[b.type]))}${kv('Операція',esc(OP[b.op]))}${kv('Рампа',esc(gName(b.gate)))}${kv('Водій',esc(b.driver))}${kv('Телефон водія',esc(b.dphone))}${kv('Перевізник',esc(b.company))}${kv('Вантаж',esc(b.cargo))}${kv('Примітка',esc(b.note))}${kv('Заїзд',b.t?.arr?clock(b.t.arr):'')}${kv('На рампі',b.t?.dock?clock(b.t.dock)+(b.t.done?' – '+clock(b.t.done):''):'')}${kv('Виїзд',b.t?.left?clock(b.t.left):'')}${kv('Створив',esc(uName(b.createdBy)))}</dl>
 <div class="log">${(b.log||[]).map(l=>`<div><b class="t">${clock(l.at)}</b> ${esc(ST[l.s]||l.s)}${l.info?' — '+esc(l.info):''} <span class="muted">· ${esc(uName(l.by))}</span></div>`).join('')}</div>
 <div class="acts2">${acts.join('')}${['planned','cancelled'].includes(b.status)?`<button class="btn ghost sm" data-dmsg="${esc(b.id)}">Повідомити водія</button>`:''}</div>`;
 $('#modal').classList.add('on');
}
function closeModal(){unp=null;showM=false;openId=null;openT=null;tcDraft='';showNotes=false;accId=null;$('#modal').classList.remove('on')}
function renderNotes(){
 $('#sheet').innerHTML=`<div class="head" style="margin:0"><h2>Сповіщення</h2><div style="display:flex;gap:8px">${notes.some(n=>!n.read)?'<button class="btn ghost sm" data-nall>Прочитати всі</button>':''}<button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div></div>
 <div style="margin-top:14px">${notes.length?notes.slice(0,40).map(n=>`<div class="note${n.read?'':' unread'}"><div><b class="t">${esc(dshort(dstr(new Date(n.at))))} ${clock(n.at)}</b> ${esc(n.text)}<br><span class="small muted">змінив(ла): ${esc(uName(n.by))}</span></div><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${n.tid&&acc().mods.includes('tasks')?`<button class="btn ghost sm" data-tnote="${esc(n.tid)}">Відкрити</button>`:''}${n.read?'':`<button class="btn ghost sm" data-nread="${esc(n.id)}">Прочитано</button>`}</div></div>`).join(''):'<p class="empty">Сповіщень немає.</p>'}</div>`;
 $('#modal').classList.add('on');
}
async function setStatus(id,s){
 const b=bookings.find(x=>x.id===id);if(!b)return;
 const need={arrived:'gate',noshow:'gate',left:'gate',docking:'dock',done:'dock',cancelled:'book',planned:'book'}[s];
 if(need==='book'?!ownEdit(b):!can(need))return toast('Немає права на цю дію');
 const at=Date.now(),key={arrived:'arr',docking:'dock',done:'done',left:'left'}[s],p={status:s,log:[...(b.log||[]),{s,at,by:me}]};
 if(key)p.t={...(b.t||{}),[key]:at};
 if(s==='docking'){const g=whSel[id]||b.gate||defGate(b);if(!g)return toast('Немає рампи для цього типу авто');if(b.unplanned&&b.date===today()){p.start=Math.floor(nowMin()/5)*5}if(bookings.some(x=>x.id!==id&&x.status==='docking'&&x.gate===g))return toast(gName(g)+' зараз зайнята');p.gate=g}
 if(await run(()=>W.updB(id,p),`${b.plate}: ${ST[s].toLowerCase()}`)){
  logAudit(b,`${s==='planned'?'Відновлено':ST[s]}${s==='docking'?', '+gName(p.gate):''}`);
  if(['cancelled','planned'].includes(s)&&b.createdBy&&b.createdBy!==me)sendNote({to:b.createdBy,at,by:me,read:false,bid:id,date:b.date,text:`${b.plate} (${dshort(b.date)} ${hm(b.start)}): ${s==='planned'?'запис відновлено':'запис скасовано'}`});
 }
}

/* ---------- події ---------- */
document.addEventListener('click',e=>{
 const t=e.target.closest('button,[data-open],[data-close],[data-aud],[data-topen],[data-twho]');if(!t)return;
 const d=t.dataset;
 if(t.id==='modal'){closeModal();return}
 if(d.tab){if(d.tab==='tnew'&&!tfm?.editId)tfm=null;tab=d.tab;closeModal();buildView();refresh();return}
 if(d.day!==undefined){setDay(d.day==='0'?today():shift(day,+d.day));refresh();return}
 if(d.hub!==undefined){mod=null;built=null;fm=null;closeModal();refresh();return}
 if(d.mod){mod=d.mod;tab=null;built=null;refresh();return}
 if(d.out!==undefined){if(mode==='db'){api('/api/logout',{}).catch(()=>{});stopData();users={};usersReady=true}mod=null;me=null;ls.set('yard.me',null);built=null;closeModal();refresh();return}
 if(d.act){setStatus(d.id,d.act);return}
 if(d.open){openId=d.open;renderModal();return}
 if(d.close!==undefined){closeModal();return}
 if(d.edit){const b=bookings.find(x=>x.id===d.edit);if(!canEdit(b))return toast('Цей запис змінити не можна');fm={...blankFm(),...b,editId:b.id,orig:b,pull:false};closeModal();tab='new';buildView();refresh();return}
 if(d.cancelEdit!==undefined){fm=null;tab=null;refresh();buildView();return}
 if(d.thm!==undefined){const n=document.documentElement.dataset.ui==='dark'?'light':'dark';document.documentElement.dataset.ui=n;ls.set('yard.theme',n);thmLbl();return}
 if(d.notes!==undefined){openId=null;showNotes=true;renderNotes();return}
 if(d.nread){W.readNote(d.nread);return}
 if(d.nall!==undefined){notes.filter(n=>!n.read).forEach(n=>Promise.resolve().then(()=>W.readNote(n.id)).catch(()=>{}));return}
 if(d.aud){const go=()=>{openId=d.aud;renderModal()};if(d.ad&&d.ad!==day){setDay(d.ad);refresh();setTimeout(go,900)}else go();return}
 if(false&&d.copy){const b=bookings.find(x=>x.id===d.copy);if(!b)return;const txt=b.status==='cancelled'?`Ваш запис ${b.plate} на ${dshort(b.date)} скасовано.`:`Ваш запис ${b.plate}: ${OP[b.op].toLowerCase()} ${dshort(b.date)} о ${hm(b.start)}, ${gName(b.gate)}.`;navigator.clipboard?.writeText(txt).then(()=>toast('Скопійовано: '+txt),()=>toast(txt));return}
 if(d.fset){const[k,v]=d.fset.split(':');fm[k]=v;fm.start=null;newU();return}
 if(d.slot){fm.start=+d.slot;fm.gate=null;newU();return}
 if(d.gadd!==undefined){readSet();sd.gates.push({id:'g'+uid(),name:'Рампа '+(sd.gates.length+1),types:['tir','truck','bus']});drawSet();return}
 if(d.gdel!==undefined){readSet();sd.gates.splice(+d.gdel,1);drawSet();return}
 if(d.ssave!==undefined){readSet();if(sd.workEnd<=sd.workStart+60)return toast('Кінець має бути щонайменше на годину пізніше початку');run(()=>W.setS(sd),'Налаштування збережено');return}
 if(d.unp!==undefined){openUnp();return}
 if(d.uset){const[k,v]=d.uset.split(':');unp[k]=v;document.querySelectorAll(`[data-uset^="${k}:"]`).forEach(b=>b.classList.toggle('on',b.dataset.uset===d.uset));return}
 if(d.dmsg){const b=bookings.find(x=>x.id===d.dmsg);if(b)showMsgs([{plate:b.plate,dphone:b.dphone,text:drvText(b)}],'Повідомити водія');return}
 if(d.copyi!==undefined){const m=msgList[+d.copyi];if(m)navigator.clipboard?.writeText(m.text).then(()=>toast('Текст скопійовано'),()=>toast(m.text));return}
 if(d.fs!==undefined){const el=$('#tv');try{(el.requestFullscreen?el.requestFullscreen():Promise.reject()).catch(()=>toast('Повноекранний режим недоступний — натисніть F11'))}catch(x){toast('Натисніть F11')}return}
 if(d.ycsv!==undefined){navigator.clipboard?.writeText(yr.csv).then(()=>toast('Скопійовано — вставте в Excel або Google Таблиці'),()=>toast('Не вдалося скопіювати'));return}
 if(d.blkadd!==undefined){addBlk();return}
 if(d.blkdel){const id=d.blkdel;run(()=>W.delBlk(id),'Блокування знято');return}
 if(d.drdel){const k=d.drdel;run(()=>db?db.doc('drivers/'+k).delete():(delete drv[k]),'Видалено з довідника').then(()=>{const e=$('#drl');if(e)e.innerHTML=drvList()});return}
 if(d.fdel){const[tid,fid]=d.fdel.split(':');const x=tasks.find(y=>y.id===tid);if(!x)return;run(()=>W.updT(tid,{files:(x.files||[]).filter(f=>f.id!==fid)}),'Файл прибрано').then(ok=>{if(ok&&assets&&(x.files||[]).find(f=>f.id===fid)?.by===me)assets.delete(fid).catch(()=>{})});return}
 if(d.topen){openId=null;showNotes=false;openT=d.topen;renderTask();return}
 if(d.twho!==undefined&&t.tagName==='TR'){tWho=d.twho;tab='tteam';buildView();refresh();return}
 if(d.tst){tStatus(d.id,d.tst);return}
 if(d.tcmt){tComment(d.tcmt);return}
 if(d.tedit){const x=tasks.find(y=>y.id===d.tedit);if(!x)return;tfm={title:x.title,desc:x.desc||'',assignee:x.assignee,priority:x.priority,due:x.due||'',repeat:x.repeat||'',check:(x.checklist||[]).map(c=>c.text).join('\n'),editId:x.id};closeModal();tab='tnew';buildView();refresh();return}
 if(d.tcancel!==undefined){tfm=null;tab='tmy';buildView();refresh();return}
 if(d.tpri){tfm.priority=d.tpri;document.querySelectorAll('[data-tpri]').forEach(b=>b.classList.toggle('on',b.dataset.tpri===d.tpri));return}
 if(d.csv!==undefined){navigator.clipboard?.writeText(repCSV).then(()=>toast('Скопійовано — вставте в Excel або Google Таблиці'),()=>toast('Не вдалося скопіювати'));return}
 if(d.tnote){const x=d.tnote;closeModal();mod='tasks';built=null;tab='tmy';refresh();openT=x;renderTask();return}
 if(d.uacc){openAcc(d.uacc);return}
 if(d.tglink!==undefined){api('/api/tglink',{}).then(r=>{openId=null;showNotes=false;showM=true;$('#sheet').innerHTML=`<div class="head" style="margin:0"><h2>Підключити Telegram</h2><button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div><p>Відкрийте бота <b>@${esc(r.bot)}</b> і натисніть <b>«Запустити»</b> (Start). Посилання діє 15 хвилин.</p><p><a class="btn red" href="${esc(r.url)}" target="_blank" rel="noopener">Відкрити бота в Telegram</a></p><p class="small muted">Після підключення сюди приходитимуть нові завдання, нагадування про терміни, зміни часу на рампах і ранкове зведення.</p>`;$('#modal').classList.add('on')},x=>toast(x.message));return}
 if(d.tgoff!==undefined){run(()=>api('/api/tglink',null,'DELETE'),'Telegram-сповіщення вимкнено').then(()=>db&&db.refresh());return}
 if(d.tgsetup!==undefined){run(()=>api('/api/tgsetup',{}),'Бота підключено').then(ok=>{if(ok)loadSys()});return}
 if(d.restore!==undefined){const f=$('#rsf').files?.[0],c=$('#rsc').value.trim();if(!f)return toast('Виберіть файл резервної копії');if(c!=='ВІДНОВИТИ')return toast('Введіть слово ВІДНОВИТИ');
  const rd=new FileReader();rd.onload=()=>run(()=>api('/api/backup',{data:String(rd.result).split(',')[1],confirm:c}),'Базу відновлено з резервної копії').then(ok=>{if(ok)setTimeout(()=>location.reload(),1200)});rd.readAsDataURL(f);return}
 if(d.apin!==undefined){const v=$('#apin').value.trim(),id=accId;if(!/^\d{4,6}$/.test(v))return toast('PIN — від 4 до 6 цифр');run(()=>api('/api/pin',{target:id,pin:v}),'PIN задано — передайте його працівнику').then(ok=>{if(ok)$('#apin').value=''});return}
 if(d.mypin!==undefined){openId=null;showNotes=false;showM=true;$('#sheet').innerHTML=`<div class="head" style="margin:0"><h2>Змінити мій PIN</h2><button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div><form id="pf" class="fields" novalidate style="margin-top:14px"><div><label for="p-old">Поточний PIN</label><input id="p-old" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password"></div><div><label for="p-new">Новий PIN (4–6 цифр)</label><input id="p-new" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div><button class="btn red">Зберегти</button><div class="err" id="perr"></div></form>`;$('#modal').classList.add('on');return}
 if(d.accreset!==undefined){const r=users[accId]?.role;accD=JSON.parse(JSON.stringify(DEFACC[r]||NOACC));renderAcc();return}
 if(d.accsave!==undefined){if(accD.mods.includes('yard')&&!accD.tabs.length){$('#accerr').textContent='Відкрийте хоча б один розділ Двору або приберіть модуль';return}const id=accId;run(()=>W.setU(id,{...users[id],lead:accLead,access:{mods:accD.mods,tabs:accD.tabs,acts:accD.acts}}),'Доступ збережено').then(ok=>{if(ok)closeModal()});return}
 if(d.udel){const id=d.udel;run(()=>W.delU(id),'Користувача видалено');return}
});
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.dataset.f&&fm){fm[t.dataset.f]=t.value;if(t.dataset.f==='plate')fillDir(fm,'f-',()=>{fm.start=null;newU()});if(t.dataset.f==='driver')fillPhoneByDriver(fm,'f-')}
 if(t.dataset.u&&unp){unp[t.dataset.u]=t.value;if(t.dataset.u==='plate')fillDir(unp,'u-',()=>document.querySelectorAll('[data-uset^="type:"]').forEach(b=>b.classList.toggle('on',b.dataset.uset==='type:'+unp.type)));if(t.dataset.u==='driver')fillPhoneByDriver(unp,'u-')}
 if(t.id==='gq'){q=t.value;guardU()}
 if(t.dataset.tfm&&tfm)tfm[t.dataset.tfm]=t.value;
 if(t.id==='tcm')tcDraft=t.value;
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='dp'&&t.value){setDay(t.value);refresh()}
 if(t.id==='gsel'&&fm){fm.gate=t.value;newU()}
 if(t.dataset.tfm&&tfm)tfm[t.dataset.tfm]=t.value;
 if(t.id==='twho'){tWho=t.value;tTeamB()}
 if(t.id==='rp'){repP=t.value;tRepB()}
 if(t.id==='rfrom'){repFrom=t.value;tRepB()}
 if(t.id==='rto'){repTo=t.value;tRepB()}
 if(t.id==='rw'){repWho=t.value;tRepB()}
 if(t.dataset.lead!==undefined&&accId){accLead=t.value}
 if(t.dataset.pull!==undefined&&fm){fm.pull=t.checked;newU()}
 if(t.dataset.whsel)whSel[t.dataset.whsel]=t.value;
 if(t.id==='tfile'&&t.files?.length){tUpload(t.dataset.tid,[...t.files]);t.value=''}
 if(t.dataset.tck){const[tid,cid]=t.dataset.tck.split(':');const x=tasks.find(y=>y.id===tid);if(x)run(()=>W.updT(tid,{checklist:(x.checklist||[]).map(c=>c.id===cid?{...c,done:t.checked}:c),updatedAt:Date.now()}))}
 if(t.id==='yp'){yr.p=t.value;yrepB()}
 if(t.id==='yfrom'){yr.from=t.value;yrepB()}
 if(t.id==='yto'){yr.to=t.value;yrepB()}
 if(t.dataset.acc&&accD){const[g,k]=t.dataset.acc.split(':');accD[g]=t.checked?[...new Set([...accD[g],k])]:accD[g].filter(x=>x!==k);if(g==='mods'&&k==='yard')renderAcc()}
 if(t.dataset.urole){const id=t.dataset.urole;run(()=>W.setU(id,{...users[id],role:t.value,access:null}),'Роль змінено, доступ скинуто до типового для ролі')}
});
document.addEventListener('submit',e=>{
 if(e.target.id==='lf')doLogin(e);
 else if(e.target.id==='bf')saveB(e);
 else if(e.target.id==='tf')saveT(e);
 else if(e.target.id==='uf2')saveUnp(e);
 else if(e.target.id==='pf'){e.preventDefault();const o=$('#p-old').value.trim(),n=$('#p-new').value.trim();if(!/^\d{4,6}$/.test(n))return $('#perr').textContent='Новий PIN — від 4 до 6 цифр';api('/api/pin',{old:o,pin:n}).then(()=>{closeModal();toast('PIN змінено')},x=>{$('#perr').textContent=x.message})}
 else if(e.target.id==='uf'){e.preventDefault();const id=normPhone($('#up').value),fn=$('#un').value.trim(),lnm=$('#ul2').value.trim(),n=(fn+' '+lnm).trim(),err=$('#uerr');
  if(!id)return err.textContent='Невірний номер';if(!fn)return err.textContent='Вкажіть ім’я';if(!lnm)return err.textContent='Вкажіть прізвище';if(users[id])return err.textContent='Такий номер уже є';const upin=$('#upin').value.trim();if(mode==='db'&&!/^\d{4,6}$/.test(upin))return err.textContent='Задайте PIN — від 4 до 6 цифр';
  err.textContent='';run(async()=>{await W.setU(id,{name:n,firstName:fn,lastName:lnm,role:$('#ur').value,createdAt:Date.now()});if(mode==='db')await api('/api/pin',{target:id,pin:upin})},'Користувача додано, PIN задано').then(ok=>{if(ok){$('#up').value='+380 ';$('#un').value='';$('#ul2').value='';$('#upin').value=''}})}
});
function thmLbl(){const dk=document.documentElement.dataset.ui==='dark';document.querySelectorAll('[data-thm]').forEach(b=>{b.innerHTML=dk?'☀<span class="lbl"> Світла тема</span>':'☾<span class="lbl"> Темна тема</span>';b.setAttribute('aria-label',dk?'Світла тема':'Темна тема')})}
new MutationObserver(thmLbl).observe(document.getElementById('app'),{childList:true});
let lastToday=today();
setInterval(()=>{const td=today();if(td!==lastToday){const was=lastToday;lastToday=td;if(day===was){setDay(td);toast('Настав новий день — показую '+fmtDay(td))}}if(built==='hub')refresh();if(String(built).startsWith('app-')&&['plan','guard','wh','over','new','queue'].includes(tab))refresh()},30000);
refresh();boot();
