// Hetman.ERP — Двір: графік, новий запис, КПП, склад, дашборд, налаштування.
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
/* ---------- графік ---------- */
function timeline(){
 const ws=settings.workStart,we=settings.workEnd,span=Math.max(60,we-ws),hw=60/span*100;
 let hrs='';for(let h=Math.ceil(ws/60);h<=Math.floor(we/60);h++)hrs+=`<span style="left:calc(130px + (100% - 130px) * ${(h*60-ws)/span})">${pad(h)}</span>`;
 const nm=day===today()&&nowMin()>=ws&&nowMin()<=we?`<div class="now" style="left:${(nowMin()-ws)/span*100}%"></div>`:'';
 const rows=settings.gates.map(g=>`<div class="tl-row"><div class="tl-g">${esc(g.name)}<small>${g.types.map(t=>TS[t]).join(' · ')||'—'}</small></div><div class="tl-track" style="--h:${hw}%">${nm}${blocks.filter(k=>(k.gate==='all'||k.gate===g.id)&&(k.daily||k.date===day)).map(k=>`<div class="blk s-block" style="left:${Math.max(0,(k.start-ws)/span*100)}%;width:${(Math.min(k.end,we)-Math.max(k.start,ws))/span*100}%" title="${esc(k.reason)}"><b>${hm(k.start)}</b><i>${esc(k.reason||'заблоковано')}</i></div>`).join('')}${bookings.filter(b=>b.gate===g.id&&busy(b)).map(b=>!mine(b)?`<div class="blk s-busy" style="left:${Math.max(0,(b.start-ws)/span*100)}%;width:${b.len/span*100}%"><b>${hm(b.start)}</b><i>зайнято</i></div>`:`<button class="blk s-${esc(b.status)}" data-open="${esc(b.id)}" style="left:${Math.max(0,(b.start-ws)/span*100)}%;width:${b.len/span*100}%" title="${esc(b.plate)}"><b>${hm(b.start)}</b> ${esc(b.plate)}<i>${TS[b.type]||''} · ${OPS[b.op]||''}</i></button>`).join('')}</div></div>`).join('');
 return `<div class="scroll"><div class="tl"><div class="tl-hours">${hrs}</div>${rows||'<p class="empty">Рамп не налаштовано.</p>'}</div></div>
 <div class="legend">${!can('seeAll')?'<span class="s-busy">Зайнято іншими логістами</span>':''}<span>Заплановано</span><span class="s-blockl">Заблоковано</span><span class="s-arrived">На території</span><span class="s-docking">На рампі</span><span class="s-done">Оброблено / виїхав</span></div>`;
}
function listTable(list){
 if(!list.length)return '<p class="empty">На цей день записів немає.</p>';
 return `<table class="stack"><thead><tr><th>Час</th><th>Авто</th><th>Тип</th><th>Операція</th><th>Рампа</th><th>Водій</th><th>Вантаж</th><th>Статус</th></tr></thead><tbody>${list.map(b=>`<tr data-open="${esc(b.id)}"><td class="t">${hm(b.start)}–${hm(b.start+b.len)}</td><td class="plate">${esc(b.plate)}</td><td>${esc(T[b.type]||'')}</td><td>${esc(OP[b.op]||'')}</td><td>${esc(gName(b.gate))}</td><td>${esc(b.driver)}</td><td>${esc(b.cargo)}</td><td><span class="chip s-${esc(b.status)}">${esc(ST[b.status]||b.status)}</span>${late(b)?' <span class="late">запізнюється</span>':''}</td></tr>`).join('')}</tbody></table>`;
}
const sorted=()=>bookings.filter(mine).sort((a,b)=>a.start-b.start);
function planB(){
 const act=bookings.filter(b=>busy(b)&&mine(b));
 $('#view').innerHTML=`<div class="head"><div><h1>${esc(fmtDay(day))}</h1><p class="muted" style="margin:6px 0 0">${!can('seeAll')?'Ваших записів':'Записів'} ${act.length} · тір ${act.filter(b=>b.type==='tir').length} · 5–10 т ${act.filter(b=>b.type==='truck').length} · буси ${act.filter(b=>b.type==='bus').length}</p></div>${can('book')?'<button class="btn red" data-tab="new">+ Новий запис</button>':''}</div>
 ${timeline()}<h2 style="margin:32px 0 10px">Усі записи дня</h2>${listTable(sorted())}`;
}

/* ---------- новий запис ---------- */
const blankFm=()=>({op:'load',type:'tir',start:null,gate:null,plate:'',driver:'',dphone:'',company:'',cargo:'',note:'',editId:null});
function newB(){
 const eb=fm?.editId?(bookings.find(b=>b.id===fm.editId)||fm.orig):null;
 if(fm?.editId?!canEdit(eb):!can('book')){fm=null;$('#view').innerHTML='<p class="empty">Немає доступу або запис уже не можна змінити.</p>';return}
 if(!fm)fm=blankFm();
 const f=(k,l,a='')=>`<div><label for="f-${k}">${l}</label><input id="f-${k}" data-f="${k}" value="${esc(fm[k])}" ${a}></div>`;
 $('#view').innerHTML=`<div class="head"><div><h1 id="fh"></h1><p class="muted" style="margin:6px 0 0">Дата змінюється вгорі сторінки.</p></div>${fm.editId?'<button class="btn ghost" data-cancel-edit>Скасувати редагування</button>':''}</div>
 <form class="grid2" id="bf" novalidate><div>
  <label>Операція</label><div class="seg" id="sop">${Object.keys(OP).map(o=>`<button type="button" data-fset="op:${o}">${OP[o]}</button>`).join('')}</div>
  <label>Тип авто</label><div class="seg" id="sty">${Object.keys(T).map(t=>`<button type="button" data-fset="type:${t}">${T[t]}<small id="d-${t}"></small></button>`).join('')}</div>
  <div class="dur" id="dur"></div><label>Вільний час</label><div class="slots" id="slots"></div>
 </div><div class="fields">
  <div><label for="gsel">Рампа</label><select id="gsel"></select></div>
  ${dlHTML()}${f('plate','Держномер *','list="dl-pl" autocomplete="off" autocapitalize="characters" placeholder="BC 1234 HK"')}<p class="small muted" id="f-hint" style="margin:-6px 0 0"></p>
  ${f('driver','Водій','list="dl-dr" autocomplete="off"')}${f('dphone','Телефон водія','inputmode="tel"')}
  ${f('cargo','Вантаж / № замовлення')}
  <div class="sum" id="fsum"></div><div id="casc"></div><button class="btn red" id="fsave">Зберегти запис</button><div class="err" id="ferr"></div>
 </div></form>`;
}
function newU(){
 if(!fm||!$('#slots'))return;
 if(fm.editId&&!canEdit(bookings.find(b=>b.id===fm.editId)||fm.orig)){fm=null;tab='plan';toast('Запис уже змінено або авто приїхало');buildView();return}
 $('#fh').textContent=(fm.editId?'Редагування '+fm.plate+' · ':'Новий запис · ')+fmtDay(day);
 document.querySelectorAll('[data-fset]').forEach(b=>{const[k,v]=b.dataset.fset.split(':');b.classList.toggle('on',fm[k]===v)});
 for(const t in T)$('#d-'+t).textContent=len(t,fm.op)+' хв';
 const l=len(fm.type,fm.op),ws=settings.workStart,we=settings.workEnd,st=Math.max(5,settings.step),isT=day===today(),nm=nowMin(),isPast=day<today();
 $('#dur').innerHTML=`${esc(T[fm.type])} · ${OP[fm.op].toLowerCase()} займає рампу на <b>${l} хв</b>`;
 let h='';
 for(let t=ws;t+l<=we;t+=st){const fg=freeGates(t,l,fm.type,exIds()),past=isPast||(isT&&t<nm);
  h+=`<button type="button" class="slot${fm.start===t?' on':''}" data-slot="${t}" ${!fg.length||past?'disabled':''}>${hm(t)}<small>${past?'минуло':fg.length?fg.length+' рамп'+(fg.length===1?'а':'и'):'зайнято'}</small></button>`}
 $('#slots').innerHTML=isPast?`<div class="casc" style="grid-column:1/-1"><b>${esc(fmtDay(day))} — ця дата вже минула, записати на неї не можна.</b><button type="button" class="btn red sm" data-day="0" style="margin-top:8px">Перейти на сьогодні</button></div>`:h||'<p class="empty">Немає рамп для цього типу авто.</p>';
 const fg=fm.start!=null?freeGates(fm.start,l,fm.type,exIds()):[];
 if(fm.start!=null&&!fg.length)fm.start=null;
 if(!fg.some(g=>g.id===fm.gate))fm.gate=fg[0]?.id||null;
 $('#gsel').innerHTML=fg.length?fg.map(g=>`<option value="${esc(g.id)}" ${g.id===fm.gate?'selected':''}>${esc(g.name)}</option>`).join(''):'<option value="">Спочатку оберіть час</option>';
 $('#gsel').disabled=!fg.length;
 $('#fsum').innerHTML=fm.start!=null?`<b class="t" style="font-size:28px">${hm(fm.start)}–${hm(fm.start+l)}</b><br>${esc(gName(fm.gate))} · ${esc(T[fm.type])} · ${OP[fm.op].toLowerCase()}`:'<span class="muted">Оберіть вільний час ліворуч.</span>';
 $('#fsave').disabled=fm.start==null;
 const cp=cascadePlan(),old=followers().old;let ch='';
 if(old&&fm.start!=null&&fm.gate===old.gate&&cp.d<0&&followers().list.length)ch+=`<label class="ck"><input type="checkbox" data-pull ${fm.pull?'checked':''}> Підтягнути наступні записи на ${-cp.d} хв раніше</label>`;
 if(cp.items.length)ch+=`<div class="casc"><b>Буде зсунуто на ${cp.d>0?'+':''}${cp.d} хв і надіслано сповіщення:</b>${cp.items.map(i=>`<div><span class="plate">${esc(i.b.plate)}</span> ${hm(i.b.start)} → <b>${hm(i.ns)}</b> <span class="muted small">${esc(uName(i.b.createdBy))}</span>${i.warn?` <span class="late">${esc(i.warn)}</span>`:''}</div>`).join('')}</div>`;
 $('#casc').innerHTML=ch;
}
async function saveB(e){
 e.preventDefault();
 const err=$('#ferr'),l=len(fm.type,fm.op);
 if(fm.start==null)return err.textContent='Оберіть час';
 if(!fm.plate.trim())return err.textContent='Вкажіть держномер';
 if(!freeGates(fm.start,l,fm.type,exIds()).some(g=>g.id===fm.gate))return err.textContent='Цей час щойно зайняли — оберіть інший',newU();
 err.textContent='';$('#fsave').disabled=true;
 const base={date:day,start:fm.start,len:l,op:fm.op,type:fm.type,gate:fm.gate,plate:fm.plate.trim().toUpperCase(),driver:fm.driver.trim(),dphone:fm.dphone.trim(),company:fm.company.trim(),cargo:fm.cargo.trim(),note:fm.note.trim()};
 let ok;
 if(fm.editId){
  const old=bookings.find(b=>b.id===fm.editId)||fm.orig,cp=cascadePlan(),at=Date.now();
  const was=`${dshort(old.date)} ${hm(old.start)}, ${gName(old.gate)}`,now=`${dshort(day)} ${hm(fm.start)}, ${gName(fm.gate)}`;
  const info=was===now?'дані змінено':`${was} → ${now}`;
  ok=await run(()=>W.updB(fm.editId,{...base,log:[...(old.log||[]),{s:'edited',at,by:me,info}]}));
  if(ok){
   logAudit({...old,...base},`Змінено запис: ${info}`);
   if(old.createdBy&&old.createdBy!==me&&was!==now)sendNote({to:old.createdBy,at,by:me,read:false,bid:old.id,date:day,text:`${base.plate}: час змінено на ${now} (було ${was})`});
   let n=0;
   for(const i of cp.items){
    const info2=`${hm(i.b.start)} → ${hm(i.ns)} через зміну ${base.plate}`;
    if(await run(()=>W.updB(i.b.id,{start:i.ns,log:[...(i.b.log||[]),{s:'shifted',at,by:me,info:info2}]}))){n++;
     logAudit(i.b,`Час зсунуто: ${info2}`);
     if(i.b.createdBy&&i.b.createdBy!==me)sendNote({to:i.b.createdBy,at,by:me,read:false,bid:i.b.id,date:i.b.date,text:`${i.b.plate}: час змінено на ${dshort(i.b.date)} ${hm(i.ns)}, ${gName(i.b.gate)} (було ${hm(i.b.start)})`});}
   }
   toast(n?`Збережено. Зсунуто ${n} наступн${n===1?'ий запис':'их записів'}, логістів сповіщено`:'Зміни збережено');
   upsertDrv(base);
   const ml=[];if(was!==now)ml.push({plate:base.plate,dphone:base.dphone,text:drvText({...base,status:'planned'})});for(const i of cp.items)ml.push({plate:i.b.plate,dphone:i.b.dphone,text:drvText({...i.b,start:i.ns,status:'planned'})});
   if(ml.length)setTimeout(()=>showMsgs(ml,ml.length>1?'Повідомте водіїв про новий час':'Повідомте водія про новий час'),50);
  }
 } else {
  const id=uid();
  ok=await run(()=>W.setB(id,{...base,status:'planned',createdBy:me,createdAt:Date.now(),t:{},log:[{s:'planned',at:Date.now(),by:me}]}),`Записано: ${hm(fm.start)}, ${gName(fm.gate)}`);
  if(ok){upsertDrv(base);if(base.dphone)setTimeout(()=>showMsgs([{plate:base.plate,dphone:base.dphone,text:drvText({...base,status:'planned'})}],'Надішліть водію час запису'),50)}
  if(ok)logAudit({...base,id},`Новий запис: ${dshort(day)} ${hm(fm.start)}, ${gName(fm.gate)}, ${T[fm.type]}, ${OP[fm.op].toLowerCase()}`);
 }
 if(ok){fm=null;tab=null;refresh();buildView()}
 else if($('#fsave'))$('#fsave').disabled=false;
}

/* ---------- КПП ---------- */
function guardB(){$('#view').innerHTML=`<div class="head"><div><h1>КПП · ${esc(fmtDay(day))}</h1><p class="muted" style="margin:6px 0 0" id="gclock"></p>${can('gate')?'<button class="btn red" data-unp style="margin-top:12px">+ Авто без запису</button>':''}</div><div style="width:min(320px,100%)"><label for="gq">Пошук за номером, водієм, перевізником</label><input id="gq" value="${esc(q)}" placeholder="BC 12…"></div></div>
 <div class="kpis" id="gk"></div><div class="cols2"><section><h2 class="sec">На території зараз</h2><div class="cards" id="gon"></div></section><section><h2 class="sec">Очікуються сьогодні</h2><div class="cards" id="gexp"></div></section></div>
 <details class="gone"><summary id="gls"></summary><div class="cards" id="gleft"></div></details>`}
function actBtns(b){
 const a=[];
 if(can('gate')&&b.status==='planned')a.push(`<button class="btn red" data-act="arrived" data-id="${esc(b.id)}">Заїхав</button>`,`<button class="btn ghost sm" data-act="noshow" data-id="${esc(b.id)}">Не приїхав</button>`);
 if(can('gate')&&['arrived','done'].includes(b.status))a.push(`<button class="btn" data-act="left" data-id="${esc(b.id)}">Виїхав</button>`);
 return a.join('');
}
function gCard(b){return `<div class="card s-${esc(b.status)}"><div class="big">${hm(b.start)}</div><div><span class="plate" data-open="${esc(b.id)}" style="cursor:pointer">${esc(b.plate)}</span> <span class="chip s-${esc(b.status)}">${esc(ST[b.status])}</span>${b.unplanned?' <span class="chip unp">без запису</span>':''}${late(b)?' <span class="late">запізнюється</span>':''}<br><span class="small">${esc(T[b.type])} · ${esc(OP[b.op])} · ${esc(gName(b.gate))}${b.driver?' · '+esc(b.driver):''}${b.dphone?' · '+esc(b.dphone):''}</span>${b.company?`<br><span class="small muted">${esc(b.company)}</span>`:''}${b.t?.arr?`<br><span class="small muted">заїзд ${clock(b.t.arr)}${b.t.left?' · виїзд '+clock(b.t.left):''}</span>`:''}</div><div class="acts">${actBtns(b)}</div></div>`}
function guardU(){
 if(!$('#gon'))return;
 const s=q.trim().toUpperCase().replace(/\s/g,''),f=b=>!s||(b.plate+b.driver+b.company).toUpperCase().replace(/\s/g,'').includes(s);
 const all=sorted(),on=all.filter(b=>['arrived','docking','done'].includes(b.status)),exp=all.filter(b=>b.status==='planned'),gone=all.filter(b=>['left','noshow'].includes(b.status));
 const lt=exp.filter(late).length,k=(l,v,al)=>`<div class="kpi${al?' alert':''}"><b>${v}</b><span class="small">${l}</span></div>`;
 $('#gclock').textContent=day===today()?'Зараз '+hm(nowMin()):'';
 $('#gk').innerHTML=k('на території зараз',on.length)+k('ще очікуються',exp.length)+k('запізнюються',lt,lt>0)+k('виїхали',all.filter(b=>b.status==='left').length)+k('не приїхали',all.filter(b=>b.status==='noshow').length);
 $('#gon').innerHTML=on.filter(f).map(gCard).join('')||'<p class="empty">Нікого немає.</p>';
 $('#gexp').innerHTML=exp.filter(f).map(gCard).join('')||'<p class="empty">Більше нікого не чекаємо.</p>';
 $('#gls').textContent=`Виїхали та не приїхали (${gone.length})`;
 $('#gleft').innerHTML=gone.filter(f).map(gCard).join('')||'<p class="empty">Поки немає.</p>';
}

/* ---------- склад ---------- */
function whB(){
 const ar=sorted().filter(b=>b.status==='arrived'),dk=sorted().filter(b=>b.status==='docking'),dn=sorted().filter(b=>b.status==='done');
 const nm=nowMin(),nx=sorted().filter(b=>b.status==='planned'&&(day!==today()||b.start<=nm+180));
 const head=b=>`<div><b class="t">${b.unplanned&&b.status==='arrived'?'':hm(b.start)}</b>${b.unplanned?' <span class="chip unp">без запису</span>':''} <span class="plate" data-open="${esc(b.id)}" style="cursor:pointer">${esc(b.plate)}</span></div><div class="small">${esc(T[b.type])} · ${esc(OP[b.op])}${b.cargo?' · '+esc(b.cargo):''}</div>`;
 const sel=b=>{const gs=settings.gates.filter(g=>g.types.includes(b.type));const v=whSel[b.id]||b.gate||defGate(b);return `<select data-whsel="${esc(b.id)}" aria-label="Рампа">${gs.map(g=>`<option value="${esc(g.id)}" ${g.id===v?'selected':''}>${esc(g.name)}${bookings.some(x=>x.status==='docking'&&x.gate===g.id)?' (зайнята)':''}</option>`).join('')}</select>`};
 const el=b=>{const m=Math.round((Date.now()-(b.t?.dock||Date.now()))/6e4);return `<div class="bar${m>b.len?' over':''}"><i style="width:${Math.min(100,m/b.len*100)}%"></i></div><div class="small ${m>b.len?'late':'muted'}">${m} з ${b.len} хв${m>b.len?' — перевищено норму':''}</div>`};
 const d=can('dock');
 $('#view').innerHTML=`<div class="head"><div><h1>Склад · ${esc(fmtDay(day))}</h1><p class="muted" style="margin:6px 0 0">Змінюйте час через «Змінити час» або в графіку: наступні записи на рампі зсунуться, логісти отримають сповіщення.</p></div></div>
 <div class="kpis" style="margin-bottom:24px">${[['на рампах',dk.length],['чекають на території',ar.length],['оброблено',sorted().filter(b=>['done','left'].includes(b.status)).length],['ще заплановано',sorted().filter(b=>b.status==='planned').length],['запізнюються',sorted().filter(late).length]].map(([l,v],i)=>`<div class="kpi${i===4&&v?' alert':''}"><b>${v}</b><span class="small">${l}</span></div>`).join('')}</div>
 <div class="cols"><div class="col"><h3>Чекають на території (${ar.length})</h3>${ar.map(b=>`<div class="wc">${head(b)}<div class="small muted">заїхав ${clock(b.t?.arr)} · план ${esc(gName(b.gate))}</div>${d?`<div class="row">${sel(b)}<button class="btn red sm" data-act="docking" data-id="${esc(b.id)}">На рампу</button></div>`:''}</div>`).join('')||'<p class="empty">Нікого.</p>'}</div>
 <div class="col"><h3>На рампі (${dk.length})</h3>${dk.map(b=>`<div class="wc">${head(b)}<div class="small"><b>${esc(gName(b.gate))}</b> · з ${clock(b.t?.dock)}</div>${el(b)}${d?`<div class="row"><button class="btn sm" data-act="done" data-id="${esc(b.id)}">Завершити</button></div>`:''}</div>`).join('')||'<p class="empty">Рампи вільні.</p>'}</div>
 <div class="col"><h3>Наступні${day===today()?' 3 год':''} (${nx.length})</h3>${nx.map(b=>`<div class="wc">${head(b)}<div class="small muted">${esc(gName(b.gate))} · ${esc(b.company||'')}</div>${late(b)?'<div class="late">запізнюється</div>':''}${canEdit(b)?`<div class="row"><button class="btn ghost sm" data-edit="${esc(b.id)}">Змінити час</button></div>`:''}</div>`).join('')||'<p class="empty">Немає.</p>'}
 ${dn.length?`<h3 style="margin-top:20px">Оброблено, чекають виїзду</h3>${dn.map(b=>`<div class="wc">${head(b)}<div class="small muted">завершено ${clock(b.t?.done)}</div></div>`).join('')}`:''}</div></div>
 <h2 class="sec" style="margin-top:32px">Графік рамп на день</h2>${timeline()}`;
}

/* ---------- огляд ---------- */
function overB(){
 const a=bookings.filter(busy),ws=settings.workStart,we=settings.workEnd;
 const on=bookings.filter(b=>['arrived','docking','done'].includes(b.status)).length;
 const fin=bookings.filter(b=>['done','left'].includes(b.status)).length;
 const ns=bookings.filter(b=>b.status==='noshow').length;
 const lt=bookings.filter(b=>b.t?.arr&&(new Date(b.t.arr).getHours()*60+new Date(b.t.arr).getMinutes())>b.start+15).length+bookings.filter(late).length;
 const tr=bookings.filter(b=>b.t?.arr&&b.t?.left).map(b=>(b.t.left-b.t.arr)/6e4);
 const avg=tr.length?Math.round(tr.reduce((x,y)=>x+y,0)/tr.length):null;
 const k=(l,v,al)=>`<div class="kpi${al?' alert':''}"><b>${v}</b><span class="small">${l}</span></div>`;
 const util=settings.gates.map(g=>{const m=a.filter(b=>b.gate===g.id).reduce((s,b)=>s+b.len,0),p=Math.round(m/Math.max(1,we-ws)*100);return `<div class="ubar"><b>${esc(g.name)}</b><div class="bar${p>90?' over':''}"><i style="width:${Math.min(100,p)}%"></i></div><span class="num">${p}%</span></div>`}).join('');
 const mx=`<table><thead><tr><th>Тип авто</th><th class="num">Завант.</th><th class="num">Розвант.</th><th class="num">Год на рампах</th></tr></thead><tbody>${Object.keys(T).map(t=>{const x=a.filter(b=>b.type===t);return `<tr><td>${T[t]}</td><td class="num">${x.filter(b=>b.op==='load').length}</td><td class="num">${x.filter(b=>b.op==='unload').length}</td><td class="num">${(x.reduce((s,b)=>s+b.len,0)/60).toFixed(1)}</td></tr>`}).join('')}</tbody></table>`;
 const cap=Math.max(1,(we-ws)*settings.gates.length);
 const wk=[0,1,2,3,4,5,6].map(i=>{const d=shift(day,i),x=week.filter(b=>b.date===d&&busy(b)),m=x.reduce((s,b)=>s+b.len,0);return {d,n:x.length,p:Math.round(m/cap*100),tir:x.filter(b=>b.type==='tir').length,truck:x.filter(b=>b.type==='truck').length,bus:x.filter(b=>b.type==='bus').length}});
 const wkH=`<table class="stack"><thead><tr><th>День</th><th>Завантаження рамп</th><th class="num">Записів</th><th class="num">Тір / 5–10 т / бус</th></tr></thead><tbody>${wk.map(w=>`<tr><td style="white-space:nowrap"><b>${esc(pDay(w.d).toLocaleDateString('uk-UA',{weekday:'short',day:'numeric',month:'short'}))}</b></td><td><div class="ubar" style="grid-template-columns:minmax(0,1fr) 48px;padding:0"><div class="bar${w.p>90?' over':''}"><i style="width:${Math.min(100,w.p)}%"></i></div><span class="num">${w.p}%</span></div></td><td class="num">${w.n}</td><td class="num">${w.tir} / ${w.truck} / ${w.bus}</td></tr>`).join('')}</tbody></table>`;
 const t0=pDay(today()).getTime(),chg=audit.filter(x=>x.at>=t0);
 const shifts=chg.filter(x=>/зсунуто|Змінено/.test(x.text||'')).length;
 const aud=audit.length?`<table><tbody>${audit.slice(0,40).map(x=>`<tr ${x.bid?`data-aud="${esc(x.bid)}" data-ad="${esc(x.date)}"`:''}><td class="t">${esc(dshort(dstr(new Date(x.at))))}<br>${clock(x.at)}</td><td><span class="plate">${esc(x.plate)}</span> ${esc(x.text)}<br><span class="small muted">${esc(uName(x.by))} · ${esc(ROLE[users[x.by]?.role]||'')}</span></td></tr>`).join('')}</tbody></table>`:'<p class="empty">Змін ще немає.</p>';
 $('#view').innerHTML=`<div class="head"><h1>Дашборд · ${esc(fmtDay(day))}</h1></div>
 <div class="kpis">${k('записів на день',a.length)}${k('на території зараз',on)}${k('оброблено',fin)}${k('не приїхали',ns,ns>0)}${k('запізнень понад 15 хв',lt,lt>0)}${k('сер. час на території, хв',avg??'—')}${k('змін часу сьогодні',shifts,shifts>0)}</div>
 <h2 class="sec" style="margin-top:32px">Рампи на день</h2>${timeline()}
 ${terrH()}
 <div class="grid2" style="margin-top:32px"><div><h2 style="margin-bottom:10px">Завантаження рамп за день</h2><p class="small muted" style="margin:0 0 8px">Частка робочого часу ${hm(ws)}–${hm(we)}, зайнята записами</p>${util}
 <h2 style="margin:28px 0 10px">Завантаження на 7 днів</h2>${wkH}<h2 style="margin:28px 0 10px">Структура записів дня</h2>${mx}</div>
 <div><h2 style="margin-bottom:10px">Зміни в системі</h2><p class="small muted" style="margin:0 0 8px">Нові записи, перенесення, зсуви, заїзди й виїзди — хто і коли</p>${aud}</div></div>`;
}

/* час на території: заїзд → виїзд (або дотепер), очікування до рампи, робота на рампі */
const mins=(a,b)=>a&&b?Math.max(0,Math.round((b-a)/6e4)):null;
const dur=m=>m==null?'—':m<60?m+' хв':Math.floor(m/60)+' год '+pad(m%60)+' хв';
function terrH(){
 const now=Date.now(),rows=bookings.filter(b=>b.t?.arr).map(b=>{
  const still=!b.t.left,total=mins(b.t.arr,b.t.left||now),wait=mins(b.t.arr,b.t.dock||(b.status==='arrived'?now:null)),work=mins(b.t.dock,b.t.done||(b.status==='docking'?now:null));
  return {b,still,total,wait,work,over:work!=null&&work>b.len}}).sort((x,y)=>y.total-x.total);
 if(!rows.length)return `<h2 class="sec" style="margin-top:32px">Час на території</h2><p class="empty">Цього дня ще ніхто не заїжджав.</p>`;
 const done=rows.filter(r=>!r.still),avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length):null;
 const byT=Object.keys(T).map(t=>{const x=done.filter(r=>r.b.type===t);return x.length?`<div class="kpi"><b>${dur(avg(x.map(r=>r.total)))}</b><span class="small">${TS[t]} — середній час на території (${x.length} авто)</span></div>`:''}).join('');
 const mx=rows[0];
 return `<h2 class="sec" style="margin-top:32px">Час на території</h2>
 <div class="kpis" style="border-top:0">${byT}<div class="kpi${mx.total>mx.b.len+60?' alert':''}"><b>${dur(mx.total)}</b><span class="small">найдовше: ${esc(mx.b.plate)}${mx.still?' (ще на території)':''}</span></div></div>
 <div class="scroll" style="margin-top:12px"><table class="stack"><thead><tr><th>Авто</th><th>Водій</th><th>Тип</th><th>Заїзд</th><th>Виїзд</th><th class="num">Очікування до рампи</th><th class="num">На рампі / норма</th><th class="num">Усього на території</th></tr></thead><tbody>${rows.map(r=>`<tr data-open="${esc(r.b.id)}"><td class="plate">${esc(r.b.plate)}</td><td>${esc(r.b.driver||'—')}<br><span class="small muted">${esc(r.b.company||'')}</span></td><td>${esc(TS[r.b.type])} · ${esc(OPS[r.b.op])}</td><td class="t">${clock(r.b.t.arr)}</td><td class="t">${r.still?'<span class="late">ще тут</span>':clock(r.b.t.left)}</td><td class="num">${dur(r.wait)}</td><td class="num${r.over?' late':''}">${dur(r.work)} / ${r.b.len} хв</td><td class="num"><b>${dur(r.total)}</b></td></tr>`).join('')}</tbody></table></div>
 <p class="small muted">«Ще тут» рахується до поточного часу. Червоним — робота на рампі довша за норму.</p>`;
}

/* ---------- налаштування ---------- */
let sd=null;
function setB0(){
 if(!can('settings'))return $('#view').innerHTML='<p class="empty">Немає доступу.</p>';
 sd=JSON.parse(JSON.stringify(settings));drawSet();
}
function drawSet(){
 $('#view').innerHTML=`<div class="head"><h1>Налаштування</h1></div><div class="grid2"><div>
 <h2 style="margin-bottom:12px">Інтервали на рампі, хв</h2><table><thead><tr><th>Тип авто</th><th>Завантаження</th><th>Розвантаження</th></tr></thead><tbody>${Object.keys(T).map(t=>`<tr><td><b>${T[t]}</b></td>${['load','unload'].map(o=>`<td><input type="number" min="5" step="5" data-iv="${t}:${o}" value="${sd.intervals[t][o]}" aria-label="${T[t]} ${OP[o]}"></td>`).join('')}</tr>`).join('')}</tbody></table>
 <h2 style="margin:28px 0 12px">Робочий час</h2><div class="grid2" style="gap:12px"><div><label for="ws">Початок</label><input type="time" id="ws" value="${hm(sd.workStart)}"></div><div><label for="we">Кінець</label><input type="time" id="we" value="${hm(sd.workEnd)}"></div></div>
 <div style="margin-top:12px"><label for="stp">Крок запису</label><select id="stp">${[15,30,60].map(v=>`<option ${v===sd.step?'selected':''} value="${v}">${v} хв</option>`).join('')}</select></div>
 </div><div><h2 style="margin-bottom:12px">Рампи і які авто приймають</h2><div id="gl">${sd.gates.map((g,i)=>`<div class="gt"><input data-gn="${i}" value="${esc(g.name)}" aria-label="Назва рампи"><div class="cks">${Object.keys(T).map(t=>`<label><input type="checkbox" data-gt="${i}:${t}" ${g.types.includes(t)?'checked':''}>${TS[t]}</label>`).join('')}</div><button class="btn ghost sm" data-gdel="${i}" aria-label="Видалити рампу">✕</button></div>`).join('')}</div>
 <button class="btn ghost" style="margin-top:12px" data-gadd>+ Додати рампу</button>
 <h2 style="margin:32px 0 6px">Блокування рамп</h2><p class="small muted" style="margin:0 0 10px">Ремонт, обідня перерва, санітарний день — на цей час записатися не можна</p>
 <div id="blkl"></div>
 <div class="bkf"><div><label for="bk-g">Рампа</label><select id="bk-g"><option value="all">Усі рампи</option>${settings.gates.map(g=>`<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></div>
 <div><label for="bk-d">Дата</label><input type="date" id="bk-d" value="${today()}"></div><label class="ck" style="align-self:end"><input type="checkbox" id="bk-daily"> щодня</label>
 <div><label for="bk-a">З</label><input type="time" id="bk-a" value="13:00"></div><div><label for="bk-b">До</label><input type="time" id="bk-b" value="14:00"></div>
 <div style="grid-column:1/-1"><label for="bk-r">Причина</label><input id="bk-r" placeholder="Ремонт рампи"></div><button type="button" class="btn" data-blkadd style="grid-column:1/-1">Заблокувати</button></div>
 <h2 style="margin:32px 0 6px">Довідник авто і водіїв</h2><p class="small muted" style="margin:0 0 10px">Поповнюється сам із кожного запису; підказує водія й телефон за номером</p><div id="drl">${drvList()}</div>
 <div style="margin-top:28px"><button class="btn red" data-ssave>Зберегти налаштування</button><p class="small muted">Нові інтервали діють для нових записів; уже створені зберігають свою тривалість.</p></div></div></div>`;
}
function drvList(){const l=Object.entries(drv).sort((a,b)=>(b[1].uses||0)-(a[1].uses||0));return l.length?`<div class="scroll" style="max-height:340px;overflow-y:auto"><table><tbody>${l.slice(0,200).map(([k,d])=>`<tr><td class="plate">${esc(d.plate)}</td><td>${esc(d.driver||'—')}<br><span class="small muted">${esc(d.dphone||'')}</span></td><td class="small">${esc(TS[d.type]||'')}</td><td class="num small">${d.uses||1}×</td><td><button class="btn ghost sm" data-drdel="${esc(k)}" aria-label="Видалити">✕</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="small muted">Поки порожній.</p>'}
function readSet(){
 document.querySelectorAll('[data-iv]').forEach(i=>{const[t,o]=i.dataset.iv.split(':');const v=Math.round(+i.value);if(v>0)sd.intervals[t][o]=v});
 document.querySelectorAll('[data-gn]').forEach(i=>sd.gates[+i.dataset.gn].name=i.value.trim()||'Рампа');
 sd.gates.forEach(g=>g.types=[]);document.querySelectorAll('[data-gt]').forEach(i=>{const[n,t]=i.dataset.gt.split(':');if(i.checked)sd.gates[+n].types.push(t)});
 if($('#ws')){sd.workStart=toMin($('#ws').value);sd.workEnd=toMin($('#we').value);sd.step=+$('#stp').value}
}

