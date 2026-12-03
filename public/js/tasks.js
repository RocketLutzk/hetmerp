// Hetman.ERP — Модуль «Завдання».
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
/* ---------- модуль «Завдання» ---------- */
const TST={new:'Нове',work:'В роботі',review:'На перевірці',done:'Виконано',cancelled:'Скасовано'};
const PRI={urgent:'Терміново',high:'Високий',normal:'Звичайний',low:'Низький'};
const PRIW={urgent:0,high:1,normal:2,low:3};
const DAY=864e5;
const subsDeep=(id,seen=new Set())=>{const out=[];for(const u in users)if(users[u].lead===id&&!seen.has(u)){seen.add(u);out.push(u,...subsDeep(u,seen))}return out};
const isLead=()=>can('tasksAll')||subsDeep(me).length>0;
const tVisible=t=>can('tasksAll')||t.assignee===me||t.author===me||subsDeep(me).includes(t.assignee);
const tManage=t=>t.author===me||can('tasksAll')||subsDeep(me).includes(t.assignee);
const tActive=t=>['new','work','review'].includes(t.status);
const tOver=t=>tActive(t)&&t.due&&t.due<today();
const assignable=()=>can('tasksAll')?Object.keys(users):[me,...subsDeep(me)];
const dueTxt=t=>{if(!t.due)return '<span class="muted">без терміну</span>';const d=Math.round((pDay(t.due)-pDay(today()))/DAY);
 const s=d===0?'сьогодні':d===1?'завтра':d===-1?'вчора':d<0?`${-d} дн. тому`:`через ${d} дн.`;return `<span class="${tOver(t)?'late':''}">${esc(dshort(t.due))} · ${s}</span>`};
const onTime=t=>t.doneAt&&(!t.due||dstr(new Date(t.doneAt))<=t.due);
let tfilt='active',tWho='',tfm=null,openT=null,tcDraft='',repP='month',repFrom='',repTo='',repWho='';

function tCard(t){
 return `<button class="tk p-${esc(t.priority)}${tOver(t)?' over':''}" data-topen="${esc(t.id)}"><b>${esc(t.title)}</b>
 <span class="small">${dueTxt(t)}</span><span class="small muted">${t.assignee===me?'від '+esc(uName(t.author)):'→ '+esc(uName(t.assignee))}${t.comments?.length?' · коментарів '+t.comments.length:''}${t.files?.length?' · файлів '+t.files.length:''}</span>${t.checklist?.length?`<span class="small">Чекліст ${t.checklist.filter(c=>c.done).length}/${t.checklist.length}</span>`:''}${t.repeat?`<span class="small muted">↻ ${esc(REP[t.repeat]||'')}</span>`:''}${t.priority==='urgent'||t.priority==='high'?`<span class="tpri">${PRI[t.priority]}</span>`:''}</button>`;
}
function kanban(list){
 const cols=[['new','Нове'],['work','В роботі'],['review','На перевірці'],['done','Виконано']];
 const sort=a=>a.sort((x,y)=>(PRIW[x.priority]-PRIW[y.priority])||String(x.due||'9').localeCompare(String(y.due||'9')));
 return `<div class="kb">${cols.map(([s,l])=>{let x=list.filter(t=>t.status===s);if(s==='done')x=x.filter(t=>t.doneAt>Date.now()-14*DAY);
  return `<section class="kc"><h3>${l} <span class="muted">${x.length}</span></h3>${sort(x).map(tCard).join('')||'<p class="empty small">Порожньо</p>'}${s==='done'?'<p class="small muted">за останні 14 днів</p>':''}</section>`}).join('')}</div>`;
}
function tMyB(){
 const my=tasks.filter(t=>t.assignee===me&&t.status!=='cancelled');
 const ov=my.filter(tOver).length,act=my.filter(tActive).length;
 $('#view').innerHTML=`<div class="head"><div><h1>Мої завдання</h1><p class="muted" style="margin:6px 0 0">Активних ${act}${ov?` · <span class="late">прострочено ${ov}</span>`:''}</p></div><button class="btn red" data-tab="tnew">+ Нове завдання</button></div>${kanban(my)}`;
}
function tTeamB(){
 const team=assignable().filter(id=>id!==me);
 const list=tasks.filter(t=>t.status!=='cancelled'&&tVisible(t)&&t.assignee!==me&&(!tWho||t.assignee===tWho));
 $('#view').innerHTML=`<div class="head"><div><h1>Завдання команди</h1><p class="muted" style="margin:6px 0 0">Ваші доручення і завдання підлеглих</p></div>
 <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><div><label for="twho">Співробітник</label><select id="twho" style="width:auto"><option value="">Усі</option>${team.map(id=>`<option value="${esc(id)}" ${id===tWho?'selected':''}>${esc(uName(id))}</option>`).join('')}</select></div><button class="btn red" data-tab="tnew">+ Нове завдання</button></div></div>${kanban(list)}`;
}
function perPerson(ids,from,to){
 return ids.map(id=>{const m=tasks.filter(t=>t.assignee===id&&t.status!=='cancelled');
  const done=m.filter(t=>t.status==='done'&&t.doneAt>=from&&t.doneAt<to),ot=done.filter(onTime).length;
  const dd=done.map(t=>(t.doneAt-t.createdAt)/DAY);
  return {id,created:m.filter(t=>t.createdAt>=from&&t.createdAt<to).length,act:m.filter(tActive).length,over:m.filter(tOver).length,rev:m.filter(t=>t.status==='review').length,done:done.length,ot,late:done.length-ot,pct:done.length?Math.round(ot/done.length*100):null,avg:dd.length?(dd.reduce((a,b)=>a+b,0)/dd.length):null,doneList:done}});
}
function tDashB(){
 const ids=assignable().filter(id=>id!==me||can('tasksAll'));
 const vis=tasks.filter(t=>tVisible(t)&&t.status!=='cancelled'&&(t.assignee!==me||can('tasksAll')));
 const now=Date.now(),rows=perPerson(ids,now-30*DAY,now+1),d7=vis.filter(t=>t.status==='done'&&t.doneAt>now-7*DAY).length;
 const all=rows.reduce((a,r)=>(a.d+=r.done,a.o+=r.ot,a),{d:0,o:0}),avgs=rows.filter(r=>r.avg!=null);
 const wait=vis.filter(t=>t.status==='review'&&tManage(t)),over=vis.filter(tOver).sort((a,b)=>a.due.localeCompare(b.due));
 const mx=Math.max(1,...rows.map(r=>r.act));
 const k=(l,v,al)=>`<div class="kpi${al?' alert':''}"><b>${v}</b><span class="small">${l}</span></div>`;
 $('#view').innerHTML=`<div class="head"><div><h1>Дашборд завдань</h1><p class="muted" style="margin:6px 0 0">${can('tasksAll')?'Уся компанія':'Ваша команда'} · ${rows.length} співробітників</p></div><button class="btn red" data-tab="tnew">+ Нове завдання</button></div>
 <div class="kpis">${k('активних',vis.filter(tActive).length)}${k('прострочено',over.length,over.length>0)}${k('чекають вашої перевірки',wait.length,wait.length>0)}${k('виконано за 7 днів',d7)}${k('вчасно за 30 днів',all.d?Math.round(all.o/all.d*100)+'%':'—')}${k('сер. днів на завдання',avgs.length?(avgs.reduce((a,r)=>a+r.avg,0)/avgs.length).toFixed(1):'—')}</div>
 <h2 class="sec" style="margin-top:32px">Навантаження і дисципліна · 30 днів</h2>
 <div class="scroll"><table class="stack"><thead><tr><th>Співробітник</th><th>Активні</th><th class="num">Прострочені</th><th class="num">На перевірці</th><th class="num">Виконано</th><th class="num">Вчасно</th><th class="num">Сер. днів</th></tr></thead><tbody>${rows.sort((a,b)=>b.over-a.over||b.act-a.act).map(r=>`<tr data-twho="${esc(r.id)}"><td><b>${esc(uName(r.id))}</b><br><span class="small muted">${esc(ROLE[users[r.id]?.role]||'')}</span></td><td><div class="ubar" style="grid-template-columns:minmax(60px,1fr) 30px;padding:0"><div class="bar"><i style="width:${r.act/mx*100}%"></i></div><span class="num">${r.act}</span></div></td><td class="num${r.over?' late':''}">${r.over}</td><td class="num">${r.rev}</td><td class="num">${r.done}</td><td class="num${r.pct!=null&&r.pct<70?' late':''}">${r.pct==null?'—':r.pct+'%'}</td><td class="num">${r.avg==null?'—':r.avg.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
 <div class="cols2"><section><h2 class="sec">Чекають вашої перевірки (${wait.length})</h2><div class="tlist">${wait.map(tCard).join('')||'<p class="empty">Нічого не чекає.</p>'}</div></section>
 <section><h2 class="sec">Прострочені (${over.length})</h2><div class="tlist">${over.map(tCard).join('')||'<p class="empty">Прострочених немає.</p>'}</div></section></div>`;
}
function repRange(){
 const t=pDay(today());
 if(repP==='week'){const s=new Date(t);s.setDate(t.getDate()-((t.getDay()+6)%7));return [s.getTime(),s.getTime()+7*DAY]}
 if(repP==='month')return [new Date(t.getFullYear(),t.getMonth(),1).getTime(),new Date(t.getFullYear(),t.getMonth()+1,1).getTime()];
 if(repP==='prev')return [new Date(t.getFullYear(),t.getMonth()-1,1).getTime(),new Date(t.getFullYear(),t.getMonth(),1).getTime()];
 const f=repFrom?pDay(repFrom).getTime():t.getTime()-30*DAY,e=repTo?pDay(repTo).getTime()+DAY:t.getTime()+DAY;return [f,e];
}
let repCSV='';
function tRepB(){
 const ids=assignable().filter(id=>id!==me||can('tasksAll')),[from,to]=repRange();
 const rows=perPerson(repWho?[repWho]:ids,from,to);
 const tot=rows.reduce((a,r)=>{for(const k of ['created','done','ot','late','over'])a[k]+=r[k];return a},{created:0,done:0,ot:0,late:0,over:0});
 const done=rows.flatMap(r=>r.doneList).sort((a,b)=>b.doneAt-a.doneAt);
 const mx=Math.max(1,...rows.map(r=>r.done+r.over));
 const ds=ms=>dstr(new Date(ms));
 repCSV=['Співробітник;Поставлено;Виконано;Вчасно;Із запізненням;Прострочено зараз;Сер. днів',...rows.map(r=>[uName(r.id),r.created,r.done,r.ot,r.late,r.over,r.avg==null?'':r.avg.toFixed(1)].join(';')),'',
  'Завдання;Виконавець;Поставив;Термін;Виконано;Вчасно',...done.map(t=>[t.title,uName(t.assignee),uName(t.author),t.due||'',ds(t.doneAt),onTime(t)?'так':'ні'].map(v=>String(v).replace(/;/g,',')).join(';'))].join('\n');
 $('#view').innerHTML=`<div class="head"><div><h1>Звіти по завданнях</h1><p class="muted" style="margin:6px 0 0">${esc(ds(from).split('-').reverse().join('.'))} – ${esc(ds(to-DAY).split('-').reverse().join('.'))}</p></div><button class="btn ghost" data-csv>Копіювати для Excel</button></div>
 <div class="rf"><div><label for="rp">Період</label><select id="rp">${[['week','Цей тиждень'],['month','Цей місяць'],['prev','Минулий місяць'],['custom','Свій період']].map(([v,l])=>`<option value="${v}" ${v===repP?'selected':''}>${l}</option>`).join('')}</select></div>
 ${repP==='custom'?`<div><label for="rfrom">З</label><input type="date" id="rfrom" value="${esc(repFrom)}"></div><div><label for="rto">По</label><input type="date" id="rto" value="${esc(repTo)}"></div>`:''}
 <div><label for="rw">Співробітник</label><select id="rw"><option value="">Усі</option>${ids.map(id=>`<option value="${esc(id)}" ${id===repWho?'selected':''}>${esc(uName(id))}</option>`).join('')}</select></div></div>
 <div class="kpis" style="margin-top:20px">${[['поставлено',tot.created],['виконано',tot.done],['вчасно',tot.ot],['із запізненням',tot.late],['прострочено зараз',tot.over]].map(([l,v],i)=>`<div class="kpi${i>=3&&v?' alert':''}"><b>${v}</b><span class="small">${l}</span></div>`).join('')}</div>
 <h2 class="sec" style="margin-top:32px">По співробітниках</h2>
 <div class="rleg small"><span class="b1">вчасно</span><span class="b2">із запізненням</span><span class="b3">прострочено зараз</span></div>
 ${rows.map(r=>`<div class="rrow"><b>${esc(uName(r.id))}</b><div class="rbar">${r.ot?`<i class="b1" style="width:${r.ot/mx*100}%"></i>`:''}${r.late?`<i class="b2" style="width:${r.late/mx*100}%"></i>`:''}${r.over?`<i class="b3" style="width:${r.over/mx*100}%"></i>`:''}</div><span class="small num">${r.done} вик. · ${r.pct==null?'—':r.pct+'%'} вчасно${r.over?` · <span class="late">${r.over} простр.</span>`:''}</span></div>`).join('')}
 <h2 class="sec" style="margin-top:32px">Виконані за період (${done.length})</h2>
 ${done.length?`<div class="scroll"><table class="stack"><thead><tr><th>Завдання</th><th>Виконавець</th><th>Поставив</th><th>Термін</th><th>Виконано</th><th>Вчасно</th></tr></thead><tbody>${done.map(t=>`<tr data-topen="${esc(t.id)}"><td><b>${esc(t.title)}</b></td><td>${esc(uName(t.assignee))}</td><td>${esc(uName(t.author))}</td><td class="t">${t.due?esc(dshort(t.due)):'—'}</td><td class="t">${esc(dshort(ds(t.doneAt)))}</td><td>${onTime(t)?'так':'<span class="late">ні</span>'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">За цей період нічого не виконано.</p>'}`;
}
const blankT=()=>({title:'',desc:'',assignee:me,priority:'normal',due:shift(today(),3),repeat:'',check:'',editId:null});
function tNewB(){
 if(!tfm)tfm=blankT();
 const ids=assignable();
 if(tfm.editId&&!ids.includes(tfm.assignee))ids.push(tfm.assignee);
 $('#view').innerHTML=`<div class="head"><h1>${tfm.editId?'Редагування завдання':'Нове завдання'}</h1>${tfm.editId?'<button class="btn ghost" data-tcancel>Скасувати редагування</button>':''}</div>
 <form id="tf" class="fields" novalidate style="max-width:640px">
 <div><label for="t-title">Що зробити *</label><input id="t-title" data-tfm="title" value="${esc(tfm.title)}" placeholder="Коротко і конкретно"></div>
 <div><label for="t-desc">Опис і очікуваний результат</label><textarea id="t-desc" data-tfm="desc" rows="4">${esc(tfm.desc)}</textarea></div>
 <div class="grid2" style="gap:12px"><div><label for="t-as">Виконавець</label><select id="t-as" data-tfm="assignee">${ids.map(id=>`<option value="${esc(id)}" ${id===tfm.assignee?'selected':''}>${id===me?'Я — ':''}${esc(uName(id))}</option>`).join('')}</select></div>
 <div><label for="t-due">Термін</label><input type="date" id="t-due" data-tfm="due" value="${esc(tfm.due)}"></div></div>
 <div><label for="t-rep">Повторювати</label><select id="t-rep" data-tfm="repeat">${Object.keys(REP).map(r=>`<option value="${r}" ${tfm.repeat===r?'selected':''}>${REP[r]}</option>`).join('')}</select><p class="small muted" style="margin:4px 0 0">Коли завдання виконано, наступне створиться само з новим терміном</p></div>
 <div><label for="t-ck">Чекліст</label><textarea id="t-ck" data-tfm="check" rows="3" placeholder="Кожен пункт з нового рядка">${esc(tfm.check)}</textarea></div>
 <div><label>Пріоритет</label><div class="seg">${Object.keys(PRI).reverse().map(p=>`<button type="button" data-tpri="${p}" class="${tfm.priority===p?'on':''}">${PRI[p]}</button>`).join('')}</div></div>
 ${ids.length===1?'<p class="small muted">У вас немає підлеглих, тож завдання ставиться вам. Керівника призначає адміністратор у «Користувачі та доступи».</p>':''}
 <button class="btn red" id="tsave">${tfm.editId?'Зберегти зміни':'Поставити завдання'}</button><div class="err" id="terr"></div></form>`;
}
async function saveT(e){
 e.preventDefault();const err=$('#terr');
 if(!tfm.title.trim())return err.textContent='Вкажіть, що треба зробити';
 if(!assignable().includes(tfm.assignee)&&!tfm.editId)return err.textContent='Цьому працівнику ви не можете ставити завдання';
 $('#tsave').disabled=true;const at=Date.now();
 const old0=tfm.editId?tasks.find(t=>t.id===tfm.editId):null,prev=old0?.checklist||[];
 const checklist=tfm.check.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,50).map((x,i)=>{const o=prev.find(c=>c.text===x);return {id:o?.id||'c'+i+uid().slice(-4),text:x.slice(0,200),done:!!o?.done}});
 const base={title:tfm.title.trim(),desc:tfm.desc.trim(),assignee:tfm.assignee,priority:tfm.priority,due:tfm.due||'',repeat:REP[tfm.repeat]!==undefined?tfm.repeat:'',checklist};let ok,id=tfm.editId;
 if(id){const old=tasks.find(t=>t.id===id);if(old&&old.due!==base.due)Object.assign(base,{r0:false,r1:false,rx:false});ok=await run(()=>W.updT(id,{...base,updatedAt:at,log:[...(old?.log||[]),{s:'edited',at,by:me}]}),'Завдання змінено');
  if(ok&&base.assignee!==me)sendNote({to:base.assignee,at,by:me,read:false,tid:id,text:`Змінено завдання «${base.title}»${base.due?', термін '+dshort(base.due):''}`})}
 else{id='t'+uid();ok=await run(()=>W.setT(id,{...base,author:me,status:'new',files:[],createdAt:at,updatedAt:at,doneAt:0,comments:[],log:[{s:'new',at,by:me}]}),base.assignee===me?'Завдання створено':'Завдання поставлено: '+uName(base.assignee));
  if(ok&&base.assignee!==me)sendNote({to:base.assignee,at,by:me,read:false,tid:id,text:`Нове завдання: «${base.title}»${base.due?', термін '+dshort(base.due):''}`})}
 if(ok){tfm=null;tab=base.assignee===me?'tmy':'tteam';buildView();refresh()}else $('#tsave').disabled=false;
}
function tActs(t){
 const a=[],mine=t.assignee===me,mg=tManage(t),B=(s,l,c='')=>`<button class="btn ${c}" data-tst="${s}" data-id="${esc(t.id)}">${l}</button>`;
 if(mine&&t.status==='new')a.push(B('work','Взяти в роботу','red'));
 if(mine&&t.status==='work')a.push(t.author!==me?B('review','Здати на перевірку','red'):B('done','Виконано','red'));
 if(mg&&t.status==='review')a.push(B('done','Прийняти','red'),B('back','Повернути на доопрацювання','ghost'));
 if(mg&&tActive(t))a.push(`<button class="btn ghost" data-tedit="${esc(t.id)}">Редагувати</button>`,B('cancelled','Скасувати','ghost'));
 if(mg&&!tActive(t))a.push(B('work','Відновити','ghost'));
 return a.join('');
}
function renderTask(){
 const t=tasks.find(x=>x.id===openT);
 if(!t||!tVisible(t)){openT=null;closeModal();return}
 if(document.activeElement&&document.activeElement.id==='tcm'&&$('#sheet [data-tid]')?.dataset.tid===t.id)return;
 const kv=(k,v)=>`<dt>${k}</dt><dd>${v}</dd>`;
 $('#sheet').innerHTML=`<div class="head" style="margin:0" data-tid="${esc(t.id)}"><div><span class="chip">${esc(TST[t.status])}</span> ${t.priority!=='normal'?`<span class="tpri">${esc(PRI[t.priority])}</span>`:''}<h2 style="margin-top:10px">${esc(t.title)}</h2></div><button class="btn ghost sm" data-close aria-label="Закрити">✕</button></div>
 ${t.desc?`<p style="white-space:pre-wrap;margin:14px 0 0">${esc(t.desc)}</p>`:''}
 <dl class="kv">${kv('Виконавець',esc(uName(t.assignee)))}${kv('Поставив',esc(uName(t.author)))}${kv('Термін',dueTxt(t))}${kv('Створено',esc(dshort(dstr(new Date(t.createdAt))))+' '+clock(t.createdAt))}${t.doneAt&&t.status==='done'?kv('Виконано',esc(dshort(dstr(new Date(t.doneAt))))+' '+clock(t.doneAt)+(onTime(t)?' · вчасно':' · <span class="late">із запізненням</span>')):''}</dl>
 ${t.repeat?`<p class="small" style="margin:-6px 0 12px">↻ ${esc(REP[t.repeat]||'')} — після виконання створиться наступне</p>`:''}
 ${t.checklist?.length?`<h3>Чекліст ${t.checklist.filter(c=>c.done).length}/${t.checklist.length}</h3><div class="chk">${t.checklist.map(c=>`<label class="ck"><input type="checkbox" data-tck="${esc(t.id)}:${esc(c.id)}" ${c.done?'checked':''} ${(t.assignee===me||tManage(t))&&tActive(t)?'':'disabled'}> <span class="${c.done?'cdone':''}">${esc(c.text)}</span></label>`).join('')}</div>`:''}
 <div class="acts2" style="margin:8px 0 16px">${tActs(t)}</div>
 <h3>Коментарі</h3><div class="cm">${(t.comments||[]).map(c=>`<div class="cmi"><b>${esc(uName(c.by))}</b> <span class="muted small">${esc(dshort(dstr(new Date(c.at))))} ${clock(c.at)}</span><div style="white-space:pre-wrap">${esc(c.text)}</div></div>`).join('')||'<p class="small muted">Поки немає.</p>'}</div>
 <div style="display:flex;gap:8px;margin-top:10px;align-items:flex-end"><textarea id="tcm" rows="2" placeholder="Коментар або причина повернення">${esc(tcDraft)}</textarea><button class="btn" data-tcmt="${esc(t.id)}">Надіслати</button></div>
 ${filesHTML(t)}
 <details style="margin-top:14px"><summary class="small muted">Історія</summary><div class="log">${(t.log||[]).map(l=>`<div><b class="t">${esc(dshort(dstr(new Date(l.at))))} ${clock(l.at)}</b> ${esc(l.s==='edited'?'Змінено':l.s==='back'?'Повернуто на доопрацювання':TST[l.s]||l.s)} <span class="muted">· ${esc(uName(l.by))}</span></div>`).join('')}</div></details>`;
 $('#modal').classList.add('on');
}
async function tStatus(id,s){
 const t=tasks.find(x=>x.id===id);if(!t)return;const at=Date.now();
 if(s==='back'&&!tcDraft.trim()){toast('Напишіть у коментарі, що треба доробити');$('#tcm')?.focus();return}
 const ns=s==='back'?'work':s,p={status:ns,updatedAt:at,log:[...(t.log||[]),{s,at,by:me}]};
 if(ns==='done')p.doneAt=at;else if(t.status==='done')p.doneAt=0;
 if(s==='back'){p.comments=[...(t.comments||[]),{by:me,at,text:tcDraft.trim()}];tcDraft=''}
 const msg={work:'Взято в роботу',review:'Здано на перевірку',done:'Виконано',back:'Повернуто на доопрацювання',cancelled:'Скасовано'}[s];
 if((ns==='review'||ns==='done')&&t.checklist?.some(c=>!c.done))p.log[p.log.length-1].info='чекліст виконано не повністю';
 if(await run(()=>W.updT(id,p),msg)){
  if(ns==='done'&&t.repeat&&!t.next){spawnNext(t);Promise.resolve().then(()=>W.updT(id,{next:true})).catch(()=>{})}
  const to=s==='review'||(s==='done'&&t.assignee===me&&t.author!==me)?t.author:t.assignee;
  if(to&&to!==me)sendNote({to,at,by:me,read:false,tid:id,text:`«${t.title}»: ${msg.toLowerCase()}`});
 }
}
async function tComment(id){
 const t=tasks.find(x=>x.id===id),tx=tcDraft.trim();if(!t||!tx)return;const at=Date.now();
 if(await run(()=>W.updT(id,{comments:[...(t.comments||[]),{by:me,at,text:tx}],updatedAt:at}))){tcDraft='';if($('#tcm'))$('#tcm').value='';
  for(const to of new Set([t.assignee,t.author]))if(to!==me)sendNote({to,at,by:me,read:false,tid:id,text:`Коментар до «${t.title}»: ${tx.slice(0,80)}`});
  document.activeElement?.blur?.();renderTask()}
}

