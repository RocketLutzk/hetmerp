// Hetman.ERP — Двір: довідник водіїв, блокування рамп, авто без запису, повідомлення водіям, екран черги, звіт.
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
/* ---------- довідник авто і водіїв ---------- */
const LAT={'А':'A','В':'B','Е':'E','І':'I','К':'K','М':'M','Н':'H','О':'O','Р':'P','С':'C','Т':'T','Х':'X','У':'Y'};
const pkey=p=>String(p||'').toUpperCase().split('').map(c=>LAT[c]||c).join('').replace(/[^A-Z0-9]/g,'').slice(0,20);
function upsertDrv(b){const k=pkey(b.plate);if(!k)return;const o=drv[k]||{};
 Promise.resolve().then(()=>W.setD(k,{plate:b.plate,driver:b.driver||o.driver||'',dphone:b.dphone||o.dphone||'',type:b.type||o.type||'',uses:(o.uses||0)+1,last:Date.now()})).catch(()=>{})}
const dlHTML=()=>`<datalist id="dl-pl">${Object.values(drv).sort((a,b)=>(b.uses||0)-(a.uses||0)).slice(0,400).map(d=>`<option value="${esc(d.plate)}">${esc([d.driver,TS[d.type]].filter(Boolean).join(' · '))}</option>`).join('')}</datalist><datalist id="dl-dr">${[...new Set(Object.values(drv).map(d=>d.driver).filter(Boolean))].slice(0,400).map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>`;
/* підставляє водія, телефон і тип авто з довідника; obj — чернетка форми, pre — префікс id полів */
function fillDir(obj,pre,onType){
 const d=drv[pkey(obj.plate)],h=$('#'+pre+'hint');
 if(!d){if(h)h.textContent='';return}
 if(!obj.driver&&d.driver){obj.driver=d.driver;const e=$('#'+pre+'driver');if(e)e.value=d.driver}
 if(!obj.dphone&&d.dphone){obj.dphone=d.dphone;const e=$('#'+pre+'dphone');if(e)e.value=d.dphone}
 if(d.type&&T[d.type]&&obj.type!==d.type){obj.type=d.type;onType&&onType()}
 if(h)h.textContent=`З довідника: ${[d.driver,d.dphone,T[d.type]].filter(Boolean).join(' · ')} · приїжджав ${d.uses||1} раз(и)`;
}
function fillPhoneByDriver(obj,pre){const d=Object.values(drv).find(x=>x.driver&&x.driver===obj.driver);if(d&&!obj.dphone&&d.dphone){obj.dphone=d.dphone;const e=$('#'+pre+'dphone');if(e)e.value=d.dphone}}

/* ---------- блокування рамп ---------- */
const blkHit=(k,gid,start,l,d=day)=>(k.gate==='all'||k.gate===gid)&&(k.daily||k.date===d)&&k.start<start+l&&start<k.end;
const blockedFor=(gid,start,l)=>blocks.some(k=>blkHit(k,gid,start,l));
function drawBlk(){
 const el=$('#blkl');if(!el)return;
 const list=[...blocks].sort((a,b)=>(a.daily?'0':a.date).localeCompare(b.daily?'0':b.date)||a.start-b.start).filter(k=>k.daily||k.date>=today());
 el.innerHTML=list.length?list.map(k=>`<div class="gt" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${k.daily?'Щодня':esc(dshort(k.date))} · ${hm(k.start)}–${hm(k.end)}</b> · ${k.gate==='all'?'усі рампи':esc(gName(k.gate))}<br><span class="small muted">${esc(k.reason||'')}</span></div><button class="btn ghost sm" data-blkdel="${esc(k.id)}">Зняти</button></div>`).join(''):'<p class="small muted">Блокувань немає.</p>';
}
async function addBlk(){
 const g=$('#bk-g').value,daily=$('#bk-daily').checked,d=$('#bk-d').value,a=toMin($('#bk-a').value),b=toMin($('#bk-b').value),r=$('#bk-r').value.trim();
 if(!daily&&!d)return toast('Вкажіть дату або позначте «щодня»');
 if(b<=a)return toast('Кінець має бути пізніше початку');
 const k={gate:g,daily,date:daily?'':d,start:a,end:b,reason:r||'Блокування',by:me,at:Date.now()};
 const hit=bookings.filter(x=>busy(x)&&(daily||x.date===d)&&blkHit(k,x.gate,x.start,x.len,x.date)).length;
 if(await run(()=>W.addBlk('k'+uid(),k),hit?`Заблоковано. Увага: ${hit} записів на цей час — перенесіть їх`:'Рампу заблоковано')){$('#bk-r').value='';logAudit({plate:''},`Блокування: ${k.gate==='all'?'усі рампи':gName(k.gate)}, ${daily?'щодня':dshort(d)} ${hm(a)}–${hm(b)}, ${k.reason}`)}
}

/* ---------- авто без запису ---------- */
let unp=null;
function openUnp(){if(day!==today())setDay(today());unp={plate:'',type:'truck',op:'unload',driver:'',dphone:'',cargo:''};openId=null;openT=null;showNotes=false;renderUnp()}
function renderUnp(){
 const seg=(k,o)=>`<div class="seg">${Object.keys(o).map(v=>`<button type="button" data-uset="${k}:${v}" class="${unp[k]===v?'on':''}">${o[v]}</button>`).join('')}</div>`;
 const f=(k,l,a='')=>`<div><label for="u-${k}">${l}</label><input id="u-${k}" data-u="${k}" value="${esc(unp[k])}" ${a}></div>`;
 $('#sheet').innerHTML=`<div class="head" style="margin:0"><div><h2>Авто без запису</h2><p class="muted" style="margin:6px 0 0">Заїзд о ${hm(nowMin())}. Склад отримає сповіщення і поставить авто на вільну рампу.</p></div><button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div>
 <form id="uf2" class="fields" novalidate style="margin-top:16px">${dlHTML()}
 ${f('plate','Держномер *','list="dl-pl" autocapitalize="characters" placeholder="BC 1234 HK" autocomplete="off"')}<p class="small muted" id="u-hint" style="margin:-6px 0 0"></p>
 <div><label>Тип авто</label>${seg('type',T)}</div><div><label>Операція</label>${seg('op',OP)}</div>
 <div class="grid2" style="gap:12px">${f('driver','Водій','list="dl-dr" autocomplete="off"')}${f('dphone','Телефон водія','inputmode="tel"')}</div>${f('cargo','Вантаж / документ')}
 <button class="btn red">Впустити на територію</button></form>`;
 $('#modal').classList.add('on');
}
async function saveUnp(e){
 e.preventDefault();
 if(!can('gate'))return toast('Немає права на цю дію');
 if(!unp.plate.trim())return toast('Вкажіть держномер');
 const at=Date.now(),id=uid(),st=Math.floor(nowMin()/5)*5,b={date:today(),start:st,len:len(unp.type,unp.op),op:unp.op,type:unp.type,gate:'',plate:unp.plate.trim().toUpperCase(),driver:unp.driver.trim(),dphone:unp.dphone.trim(),company:'',cargo:unp.cargo.trim(),note:'',status:'arrived',unplanned:true,createdBy:me,createdAt:at,t:{arr:at},log:[{s:'arrived',at,by:me,info:'без запису'}]};
 if(await run(()=>W.setB(id,b),`${b.plate} на території — склад сповіщено`)){
  upsertDrv(b);logAudit({...b,id},`Авто без запису заїхало: ${T[b.type]}, ${OP[b.op].toLowerCase()}`);
  for(const u in users)if(u!==me&&accOf(u).acts.includes('dock'))sendNote({to:u,at,by:me,read:false,text:`Авто без запису ${b.plate} (${TS[b.type]}, ${OP[b.op].toLowerCase()}) на території — поставте на рампу`});
  closeModal();
 }
}
const defGate=b=>{const el=settings.gates.filter(g=>g.types.includes(b.type)),fr=el.filter(g=>!bookings.some(x=>x.status==='docking'&&x.gate===g.id)&&!blockedFor(g.id,nowMin(),5));return (fr[0]||el[0])?.id||''};

/* ---------- повідомлення водіям ---------- */
let msgList=[],showM=false;
const drvText=b=>b.status==='cancelled'?`Hetman: запис ${b.plate} на ${dshort(b.date)} скасовано.`:`Hetman: ${b.plate} — ${OP[b.op].toLowerCase()} ${dshort(b.date)} о ${hm(b.start)}, ${gName(b.gate)}. В'їзд через КПП.`;
function showMsgs(list,title){
 msgList=list;showM=true;openId=null;openT=null;showNotes=false;
 const ph=p=>String(p||'').replace(/[^\d+]/g,'');
 $('#sheet').innerHTML=`<div class="head" style="margin:0"><h2>${esc(title)}</h2><button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div>
 <p class="small muted">Автоматичні SMS і Viber запрацюють після переїзду на власний сервер. Поки — скопіюйте текст або відкрийте SMS чи Viber на телефоні.</p>
 ${list.map((m,i)=>`<div class="msg"><div><b class="plate">${esc(m.plate)}</b> ${m.dphone?`<span class="t">${esc(m.dphone)}</span>`:'<span class="late small">телефону водія немає</span>'}</div><div class="msgt">${esc(m.text)}</div>
 <div class="acts2" style="margin-top:8px"><button class="btn sm" data-copyi="${i}">Копіювати</button>${m.dphone?`<a class="btn ghost sm" href="sms:${esc(ph(m.dphone))}?&body=${encodeURIComponent(m.text)}">SMS</a><a class="btn ghost sm" href="viber://forward?text=${encodeURIComponent(m.text)}">Viber</a>`:''}</div></div>`).join('')||'<p class="empty">Немає кого повідомляти.</p>'}`;
 $('#modal').classList.add('on');
}

/* ---------- екран черги для ТВ ---------- */
function queueB(){
 const s=sorted(),dk=s.filter(b=>b.status==='docking'),ar=s.filter(b=>b.status==='arrived'),nm=nowMin();
 const nx=s.filter(b=>b.status==='planned'&&(day!==today()||b.start>=nm-30)).slice(0,8);
 const mins=ms=>Math.max(0,Math.round((Date.now()-ms)/6e4));
 $('#view').innerHTML=`<div class="head"><div><h1>Екран черги</h1><p class="muted" style="margin:6px 0 0">Для телевізора на КПП чи складі. Оновлюється сам.</p></div><button class="btn" data-fs>На весь екран</button></div>
 <div id="tv" class="tv"><div class="tv-h"><b>Hetman<span>.</span> Черга на рампи</b><span class="tv-clock">${day===today()?hm(nm):esc(dshort(day))}</span></div>
 <div class="tv-c"><section><h3>На рампі</h3>${dk.map(b=>`<div class="tv-r"><span class="tv-g">${esc(gName(b.gate))}</span><span class="tv-p">${esc(b.plate)}</span><span class="tv-s">${b.t?.dock?mins(b.t.dock)+' хв':''}</span></div>`).join('')||'<p class="tv-e">Рампи вільні</p>'}</section>
 <section><h3>Чекають</h3>${ar.map(b=>`<div class="tv-r"><span class="tv-p">${esc(b.plate)}</span><span class="tv-s">${b.gate?'→ '+esc(gName(b.gate)):'очікує рампу'} · ${b.t?.arr?mins(b.t.arr)+' хв':''}</span></div>`).join('')||'<p class="tv-e">Черги немає</p>'}</section>
 <section><h3>Наступні</h3>${nx.map(b=>`<div class="tv-r"><span class="tv-g">${hm(b.start)}</span><span class="tv-p">${esc(b.plate)}</span><span class="tv-s">${esc(gName(b.gate))}</span></div>`).join('')||'<p class="tv-e">Записів немає</p>'}</section></div></div>`;
}

/* ---------- звіт по двору за період ---------- */
function rangeOf(p,from,to){
 const t=pDay(today());
 if(p==='week'){const s=new Date(t);s.setDate(t.getDate()-((t.getDay()+6)%7));return [s.getTime(),s.getTime()+7*DAY]}
 if(p==='month')return [new Date(t.getFullYear(),t.getMonth(),1).getTime(),new Date(t.getFullYear(),t.getMonth()+1,1).getTime()];
 if(p==='prev')return [new Date(t.getFullYear(),t.getMonth()-1,1).getTime(),new Date(t.getFullYear(),t.getMonth(),1).getTime()];
 const f=from?pDay(from).getTime():t.getTime()-30*DAY,e=to?pDay(to).getTime()+DAY:t.getTime()+DAY;return [f,Math.max(f+DAY,e)];
}
const yr={p:'month',from:'',to:'',key:'',rows:null,csv:''};
const mod5=ms=>{const d=new Date(ms);return d.getHours()*60+d.getMinutes()};
async function yrLoad(){
 const [f,e]=rangeOf(yr.p,yr.from,yr.to),a=dstr(new Date(f)),z=dstr(new Date(e-DAY)),key=a+'|'+z;
 if(yr.key===key&&yr.rows)return;
 yr.key=key;yr.rows=null;
 try{yr.rows=mode==='demo'?demo.filter(b=>b.date>=a&&b.date<=z):(await db.collection('bookings').where('date','>=',a).where('date','<=',z).get()).docs.map(x=>({id:x.id,...x.data()}))}
 catch(err){yr.rows=[];toast('Не вдалося завантажити записи за період')}
 if(tab==='yrep')yrepB();
}
function yrepB(){
 const [f,e]=rangeOf(yr.p,yr.from,yr.to),a=dstr(new Date(f)),z=dstr(new Date(e-DAY)),nd=Math.round((e-f)/DAY);
 if(yr.key!==a+'|'+z||!yr.rows){$('#view').innerHTML='<p class="empty">Завантажую записи за період…</p>';yrLoad();return}
 const R=yr.rows,act=R.filter(b=>b.status!=='cancelled'),fin=R.filter(b=>['done','left'].includes(b.status)),ns=R.filter(b=>b.status==='noshow'),un=R.filter(b=>b.unplanned);
 const late=R.filter(b=>b.t?.arr&&!b.unplanned&&mod5(b.t.arr)>b.start+15),av=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length):null;
 const terr=R.filter(b=>b.t?.arr&&b.t?.left).map(b=>(b.t.left-b.t.arr)/6e4),wait=R.filter(b=>b.t?.arr&&b.t?.dock).map(b=>(b.t.dock-b.t.arr)/6e4);
 const over=R.filter(b=>b.t?.dock&&b.t?.done&&(b.t.done-b.t.dock)/6e4>b.len).length;
 const k=(l,v,al)=>`<div class="kpi${al?' alert':''}"><b>${v}</b><span class="small">${l}</span></div>`;
 const days=[];for(let i=0;i<nd&&i<62;i++){const d=dstr(new Date(f+i*DAY+3*36e5));days.push({d,n:act.filter(b=>b.date===d).length})}
 const mxd=Math.max(1,...days.map(x=>x.n));
 const tyop=Object.keys(T).flatMap(t=>Object.keys(OP).map(o=>{const x=act.filter(b=>b.type===t&&b.op===o),dk=x.filter(b=>b.t?.dock&&b.t?.done).map(b=>(b.t.done-b.t.dock)/6e4),tr=x.filter(b=>b.t?.arr&&b.t?.left).map(b=>(b.t.left-b.t.arr)/6e4);return {t,o,n:x.length,dk:av(dk),norm:len(t,o),tr:av(tr)}})).filter(r=>r.n);
 const win=Math.max(1,settings.workEnd-settings.workStart),wd=Math.max(1,new Set(act.map(b=>b.date)).size);
 const byG=settings.gates.map(g=>{const x=act.filter(b=>b.gate===g.id);return {g,n:x.length,p:Math.round(x.reduce((s,b)=>s+b.len,0)/(win*wd)*100)}});
 const dm={};for(const b of R){const kk=pkey(b.plate);if(!kk)continue;const o=dm[kk]||(dm[kk]={plate:b.plate,driver:b.driver,n:0,ns:0,late:0,tr:[]});if(b.status!=='cancelled')o.n++;if(b.status==='noshow')o.ns++;if(late.includes(b))o.late++;if(b.t?.arr&&b.t?.left)o.tr.push((b.t.left-b.t.arr)/6e4);if(b.driver)o.driver=b.driver}
 const drs=Object.values(dm).sort((x,y)=>y.n-x.n).slice(0,20);
 const lg={};for(const b of R.filter(b=>!b.unplanned)){const o=lg[b.createdBy]||(lg[b.createdBy]={n:0,ns:0,c:0});o.n++;if(b.status==='noshow')o.ns++;if(b.status==='cancelled')o.c++}
 const rv=v=>v==null?'—':v;
 yr.csv=['Дата;Час;Номер;Водій;Телефон;Тип;Операція;Рампа;Статус;Без запису;Заїзд;На рампі;Завершено;Виїзд;Хв на території;Записав',...[...R].sort((x,y)=>(x.date+pad(x.start)).localeCompare(y.date+pad(y.start))).map(b=>[b.date,hm(b.start),b.plate,b.driver,b.dphone,T[b.type],OP[b.op],gName(b.gate),ST[b.status],b.unplanned?'так':'',clock(b.t?.arr),clock(b.t?.dock),clock(b.t?.done),clock(b.t?.left),b.t?.arr&&b.t?.left?Math.round((b.t.left-b.t.arr)/6e4):'',uName(b.createdBy)].map(v=>String(v??'').replace(/;/g,',').replace(/—/g,'')).join(';'))].join('\n');
 const sel=`<select id="yp">${[['week','Цей тиждень'],['month','Цей місяць'],['prev','Минулий місяць'],['custom','Свій період']].map(([v,l])=>`<option value="${v}" ${v===yr.p?'selected':''}>${l}</option>`).join('')}</select>`;
 $('#view').innerHTML=`<div class="head"><div><h1>Звіт по двору</h1><p class="muted" style="margin:6px 0 0">${esc(a.split('-').reverse().join('.'))} – ${esc(z.split('-').reverse().join('.'))} · ${R.length} записів</p></div><button class="btn ghost" data-ycsv>Копіювати для Excel</button></div>
 <div class="rf"><div><label for="yp">Період</label>${sel}</div>${yr.p==='custom'?`<div><label for="yfrom">З</label><input type="date" id="yfrom" value="${esc(yr.from)}"></div><div><label for="yto">По</label><input type="date" id="yto" value="${esc(yr.to)}"></div>`:''}</div>
 <div class="kpis" style="margin-top:20px">${k('записів',act.length)}${k('оброблено',fin.length)}${k('не приїхали',ns.length,ns.length>0)}${k('запізнень понад 15 хв',late.length,late.length>0)}${k('без запису',un.length)}${k('сер. хв на території',rv(av(terr)))}${k('сер. хв до рампи',rv(av(wait)))}${k('понад норму на рампі',over,over>0)}</div>
 <h2 class="sec" style="margin-top:32px">Записи по днях</h2><div class="days">${days.map(x=>`<div class="dcol" title="${esc(dshort(x.d))}: ${x.n}"><i style="height:${x.n/mxd*100}%"></i><span>${x.n||''}</span><small>${esc(x.d.slice(8))}</small></div>`).join('')}</div>
 <div class="grid2" style="margin-top:32px"><div><h2 class="sec">Тип авто та операція</h2><table><thead><tr><th>Тип</th><th class="num">Авто</th><th class="num">На рампі, хв</th><th class="num">Норма</th><th class="num">На території</th></tr></thead><tbody>${tyop.map(r=>`<tr><td>${TS[r.t]} · ${OPS[r.o]}</td><td class="num">${r.n}</td><td class="num${r.dk!=null&&r.dk>r.norm?' late':''}">${rv(r.dk)}</td><td class="num">${r.norm}</td><td class="num">${rv(r.tr)}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">Немає даних</td></tr>'}</tbody></table>
 <h2 class="sec" style="margin-top:28px">Рампи</h2><p class="small muted" style="margin:-4px 0 8px">Зайнятість у дні, коли були записи (${wd})</p>${byG.map(r=>`<div class="ubar"><b>${esc(r.g.name)}</b><div class="bar${r.p>90?' over':''}"><i style="width:${Math.min(100,r.p)}%"></i></div><span class="num">${r.p}%</span></div><div class="small muted" style="margin:-4px 0 6px">${r.n} авто</div>`).join('')}
 <h2 class="sec" style="margin-top:28px">Логісти</h2><table><thead><tr><th>Хто записав</th><th class="num">Записів</th><th class="num">Не приїхали</th><th class="num">Скасовано</th></tr></thead><tbody>${Object.entries(lg).map(([u,o])=>`<tr><td>${esc(uName(u))}</td><td class="num">${o.n}</td><td class="num${o.ns?' late':''}">${o.ns}</td><td class="num">${o.c}</td></tr>`).join('')}</tbody></table></div>
 <div><h2 class="sec">Авто і водії (топ-20)</h2><div class="scroll"><table class="stack"><thead><tr><th>Номер</th><th>Водій</th><th class="num">Візитів</th><th class="num">Не приїхав</th><th class="num">Запізнень</th><th class="num">Хв на тер.</th></tr></thead><tbody>${drs.map(o=>`<tr><td class="plate">${esc(o.plate)}</td><td>${esc(o.driver||'—')}</td><td class="num">${o.n}</td><td class="num${o.ns?' late':''}">${o.ns}</td><td class="num${o.late?' late':''}">${o.late}</td><td class="num">${rv(av(o.tr))}</td></tr>`).join('')||'<tr><td colspan="6" class="muted">Немає даних</td></tr>'}</tbody></table></div></div></div>`;
}

