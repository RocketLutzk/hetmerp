// Hetman.ERP — Завдання: нагадування, повтори, файли.
// Звичайні (не модульні) скрипти: спільна глобальна область, порядок підключення важливий.
/* ---------- нагадування про терміни завдань ---------- */
let remAt=0;
function remind(){
 if(mode==='db')return; /* на сервері нагадування надсилає сам сервер */
 if(Date.now()-remAt<60000||!me)return;remAt=Date.now();
 const td=today(),tm=shift(td,1);
 for(const t of tasks){
  if(!tActive(t)||!t.due||!tVisible(t)||!(t.assignee===me||tManage(t)))continue;
  let p=null,txt='',to=[t.assignee];
  if(t.due<td&&!t.rx){p={rx:true,r0:true,r1:true};txt=`Прострочено: «${t.title}» (термін ${dshort(t.due)})`;to.push(t.author)}
  else if(t.due===td&&!t.r0){p={r0:true,r1:true};txt=`Сьогодні термін: «${t.title}»`}
  else if(t.due===tm&&!t.r1){p={r1:true};txt=`Завтра термін: «${t.title}»`}
  if(!p)continue;
  const at=Date.now();Promise.resolve().then(()=>W.updT(t.id,p)).then(()=>{for(const u of new Set(to))if(u)sendNote({to:u,at,by:t.author,read:false,tid:t.id,text:txt})}).catch(()=>{});
 }
}
/* ---------- повторювані завдання ---------- */
const REP={'':'Не повторювати',daily:'Щодня',weekdays:'Щодня крім вихідних',weekly:'Щотижня',monthly:'Щомісяця'};
function nextDue(d,r){const x=pDay(d||today());
 if(r==='daily')x.setDate(x.getDate()+1);
 else if(r==='weekdays'){do x.setDate(x.getDate()+1);while(x.getDay()===0||x.getDay()===6)}
 else if(r==='weekly')x.setDate(x.getDate()+7);
 else if(r==='monthly'){const dd=x.getDate();x.setDate(1);x.setMonth(x.getMonth()+1);x.setDate(Math.min(dd,new Date(x.getFullYear(),x.getMonth()+1,0).getDate()))}
 return dstr(x)}
function spawnNext(t){
 let d=nextDue(t.due,t.repeat),guard=0;while(d<today()&&guard++<400)d=nextDue(d,t.repeat);
 const at=Date.now(),id='t'+uid();
 const n={title:t.title,desc:t.desc||'',assignee:t.assignee,author:t.author,priority:t.priority,due:d,repeat:t.repeat,series:t.series||t.id,checklist:(t.checklist||[]).map(c=>({...c,done:false})),files:[],status:'new',createdAt:at,updatedAt:at,doneAt:0,comments:[],log:[{s:'new',at,by:me,info:'повторюване'}]};
 Promise.resolve().then(()=>W.setT(id,n)).then(()=>{if(n.assignee!==me)sendNote({to:n.assignee,at,by:me,read:false,tid:id,text:`Наступне повторюване завдання: «${n.title}», термін ${dshort(d)}`})}).catch(()=>toast('Не вдалося створити наступне повторення'));
}
/* ---------- файли до завдань ---------- */
const OKT={'image/png':1,'image/jpeg':1,'image/webp':1,'image/gif':1,'application/pdf':1};
async function tUpload(id,files){
 const t=tasks.find(x=>x.id===id);if(!t)return;
 if(!assets){toast('Файли недоступні в демо-режимі');return}
 const add=[];
 for(const f of files){
  const ty=OKT[f.type]?f.type:/\.pdf$/i.test(f.name)?'application/pdf':/\.jpe?g$/i.test(f.name)?'image/jpeg':/\.png$/i.test(f.name)?'image/png':'';
  if(!ty){toast(`${f.name}: можна лише фото (JPG, PNG, WEBP) або PDF`);continue}
  if(f.size>3*1048576){toast(`${f.name}: файл більший за 3 МБ — зменште фото`);continue}
  toast('Завантажую '+f.name+'…');
  try{const r=await assets.upload(f,{type:ty});add.push({id:r.id,name:f.name.slice(0,120),type:ty,size:r.sizeBytes||f.size,by:me,at:Date.now()})}
  catch(e){toast(e&&e.code==='quota_or_state'?'Сховище файлів заповнене':'Не вдалося завантажити '+f.name)}
 }
 if(!add.length)return;
 const cur=tasks.find(x=>x.id===id)||t;
 if(await run(()=>W.updT(id,{files:[...(cur.files||[]),...add],updatedAt:Date.now()}),add.length===1?'Файл додано':`Додано файлів: ${add.length}`))
  for(const to of new Set([t.assignee,t.author]))if(to!==me)sendNote({to,at:Date.now(),by:me,read:false,tid:id,text:`До «${t.title}» додано файли: ${add.map(a=>a.name).join(', ').slice(0,90)}`});
}
const okId=s=>/^[A-Za-z0-9_-]{8,64}$/.test(String(s||''));
function filesHTML(t){
 const fl=(t.files||[]).filter(f=>okId(f.id));
 return `<h3 style="margin-top:18px">Файли і фото</h3><div class="files">${fl.map(f=>`<div class="file">${String(f.type).startsWith('image/')?`<a href="/api/file?id=${f.id}" target="_blank" rel="noopener"><img src="/api/file?id=${f.id}" alt="${esc(f.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'small muted',textContent:'фото недоступне'}))"></a>`:`<a class="pdf" href="/api/file?id=${f.id}" target="_blank" rel="noopener">PDF</a>`}<span class="small" title="${esc(f.name)}">${esc(f.name)}</span>${f.by===me||tManage(t)?`<button class="btn ghost sm" data-fdel="${esc(t.id)}:${esc(f.id)}" aria-label="Прибрати файл">✕</button>`:''}</div>`).join('')||'<p class="small muted">Файлів немає.</p>'}</div>
 ${assets?`<label class="btn ghost sm upl">Додати фото або PDF<input type="file" id="tfile" data-tid="${esc(t.id)}" accept="image/png,image/jpeg,image/webp,application/pdf" multiple></label>`:'<p class="small muted">Файли недоступні в демо-режимі.</p>'}`;
}

