// Фонові справи сервера: зміна статусу завдань, сповіщення, нагадування, зведення, резервні копії.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { accOf, subsDeep, COLS } from './_lib.js';
import { tgCall, tgOn, escH, siteUrl, taskButtons } from './_tg.js';

/* дата за Києвом у форматі РРРР-ММ-ДД (сервер працює в UTC) */
export function kyivDate(d = new Date()) {
  for (const tz of ['Europe/Kyiv', 'Europe/Kiev']) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch {}
  }
  return d.toISOString().slice(0, 10);
}
export function shiftDate(s, n) { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const dm = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) : '';
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const newId = () => crypto.randomBytes(10).toString('hex');

async function isManagerOf(db, uid, t) {
  if (t.author === uid) return true;
  const u = await db.collection('users').findOne({ _id: uid });
  if (accOf(u).acts.includes('tasksAll')) return true;
  const all = await db.collection('users').find({}, { projection: { _id: 1, lead: 1 } }).toArray();
  return subsDeep(all, uid).includes(t.assignee);
}

/* надіслати в Telegram копію сповіщення, якщо отримувач підключив бота */
export async function tgNotifyNote(db, note) {
  if (!tgOn() || !note?.to) return;
  const u = await db.collection('users').findOne({ _id: note.to });
  if (!u?.tg) return;
  let markup;
  const site = await siteUrl(db);
  if (note.tid) {
    const t = await db.collection('tasks').findOne({ _id: note.tid });
    markup = taskButtons(t, u._id, t ? await isManagerOf(db, u._id, t) : false, site);
  } else if (site) markup = { inline_keyboard: [[{ text: 'Відкрити Hetman.ERP', url: site }]] };
  await tgCall('sendMessage', { chat_id: u.tg, text: escH(note.text), parse_mode: 'HTML', reply_markup: markup, disable_web_page_preview: true });
}
/* сповіщення, яке створює сам сервер: у додатку і в Telegram */
export async function serverNote(db, to, text, extra = {}) {
  if (!to) return;
  const note = { to, at: Date.now(), by: extra.by || 'system', read: false, text, ...extra };
  await db.collection('notes').insertOne({ _id: newId(), ...note });
  await tgNotifyNote(db, note);
}

const REP = (d, r) => {
  const x = new Date(d + 'T12:00:00Z');
  if (r === 'daily') x.setUTCDate(x.getUTCDate() + 1);
  else if (r === 'weekdays') { do x.setUTCDate(x.getUTCDate() + 1); while ([0, 6].includes(x.getUTCDay())); }
  else if (r === 'weekly') x.setUTCDate(x.getUTCDate() + 7);
  else if (r === 'monthly') { const dd = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(Math.min(dd, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate())); }
  return x.toISOString().slice(0, 10);
};

/* дія із завданням з Telegram — ті самі правила, що й у додатку */
export async function taskAction(db, uid, tid, action) {
  const tasks = db.collection('tasks');
  const t = await tasks.findOne({ _id: tid });
  if (!t) return { ok: false, msg: 'Завдання не знайдено' };
  const mg = await isManagerOf(db, uid, t);
  let ns = null, s = action;
  if (action === 'work' && t.assignee === uid && t.status === 'new') ns = 'work';
  else if (action === 'submit' && t.assignee === uid && t.status === 'work') { ns = t.author === uid ? 'done' : 'review'; s = ns; }
  else if (action === 'accept' && mg && t.status === 'review') { ns = 'done'; s = 'done'; }
  if (!ns) return { ok: false, msg: 'Статус уже змінився — відкрийте Hetman.ERP' };
  const at = Date.now();
  const p = { status: ns, updatedAt: at, log: [...(t.log || []), { s, at, by: uid, info: 'з Telegram' }] };
  if (ns === 'done') p.doneAt = at;
  if (ns === 'done' && t.repeat && !t.next) {
    p.next = true;
    const today = kyivDate();
    let d = REP(t.due || today, t.repeat), g = 0;
    while (d < today && g++ < 400) d = REP(d, t.repeat);
    const id = 't' + newId();
    await tasks.insertOne({ _id: id, title: t.title, desc: t.desc || '', assignee: t.assignee, author: t.author, priority: t.priority, due: d, repeat: t.repeat, series: t.series || t._id,
      checklist: (t.checklist || []).map(c => ({ ...c, done: false })), files: [], status: 'new', createdAt: at, updatedAt: at, doneAt: 0, comments: [], log: [{ s: 'new', at, by: uid, info: 'повторюване' }] });
    if (t.assignee !== uid) await serverNote(db, t.assignee, `Наступне повторюване завдання: «${t.title}», термін ${dm(d)}`, { tid: id, by: uid });
  }
  await tasks.updateOne({ _id: tid }, { $set: p });
  const msg = { work: 'Взято в роботу', review: 'Здано на перевірку', done: 'Виконано' }[ns];
  const to = ns === 'review' || (ns === 'done' && t.assignee === uid) ? t.author : t.assignee;
  if (to && to !== uid) await serverNote(db, to, `«${t.title}»: ${msg.toLowerCase()}`, { tid, by: uid });
  return { ok: true, msg };
}

/* нагадування про терміни: не частіше ніж раз на 15 хвилин */
export async function sweepReminders(db, { force = false } = {}) {
  const meta = db.collection('config');
  const m = await meta.findOne({ _id: 'meta' });
  if (!force && m?.lastSweep > Date.now() - 15 * 60000) return 0;
  await meta.replaceOne({ _id: 'meta' }, { ...(m || {}), lastSweep: Date.now() }, { upsert: true });
  const td = kyivDate(), tm = shiftDate(td, 1);
  const list = await db.collection('tasks').find({ status: { $in: ['new', 'work', 'review'] } }).toArray();
  let n = 0;
  for (const t of list) {
    if (!t.due) continue;
    let p = null, txt = '', to = [t.assignee];
    if (t.due < td && !t.rx) { p = { rx: true, r0: true, r1: true }; txt = `Прострочено: «${t.title}» (термін ${dm(t.due)})`; to.push(t.author); }
    else if (t.due === td && !t.r0) { p = { r0: true, r1: true }; txt = `Сьогодні термін: «${t.title}»`; }
    else if (t.due === tm && !t.r1) { p = { r1: true }; txt = `Завтра термін: «${t.title}»`; }
    if (!p) continue;
    await db.collection('tasks').updateOne({ _id: t._id }, { $set: p });
    for (const u of new Set(to)) if (u) { await serverNote(db, u, txt, { tid: t._id, by: t.author }); n++; }
  }
  return n;
}

/* ранкове зведення в Telegram */
export async function dailyDigest(db) {
  if (!tgOn()) return 0;
  const td = kyivDate(), users = await db.collection('users').find({}).toArray();
  const tasks = await db.collection('tasks').find({ status: { $in: ['new', 'work', 'review'] } }).toArray();
  const books = await db.collection('bookings').find({ date: td }).toArray();
  let n = 0;
  for (const u of users) {
    if (!u.tg) continue;
    const a = accOf(u), lines = [`<b>Доброго ранку, ${escH(u.firstName || u.name || '')}!</b>`];
    if (a.mods.includes('tasks')) {
      const my = tasks.filter(t => t.assignee === u._id);
      const over = my.filter(t => t.due && t.due < td), today = my.filter(t => t.due === td);
      lines.push(`\n<b>Завдання:</b> активних ${my.length}${over.length ? `, прострочено ${over.length}` : ''}${today.length ? `, на сьогодні ${today.length}` : ''}`);
      for (const t of [...over, ...today].slice(0, 8)) lines.push(`• ${escH(t.title)}${t.due ? ' — ' + dm(t.due) : ''}`);
      const rv = tasks.filter(t => t.status === 'review' && t.author === u._id).length;
      if (rv) lines.push(`Чекають вашої перевірки: ${rv}`);
    }
    if (a.mods.includes('yard')) {
      const mine = a.acts.includes('seeAll') ? books : books.filter(b => b.createdBy === u._id);
      const act = mine.filter(b => !['cancelled', 'noshow'].includes(b.status)).sort((x, y) => x.start - y.start);
      if (act.length || a.acts.includes('seeAll')) {
        lines.push(`\n<b>Двір сьогодні:</b> ${act.length} авто${a.acts.includes('seeAll') ? '' : ' (ваші записи)'}`);
        for (const b of act.slice(0, 10)) lines.push(`• ${hm(b.start)} ${escH(b.plate)}`);
        if (act.length > 10) lines.push(`…і ще ${act.length - 10}`);
      }
    }
    if (lines.length > 1) { await tgCall('sendMessage', { chat_id: u.tg, text: lines.join('\n'), parse_mode: 'HTML' }); n++; }
  }
  return n;
}

/* резервна копія всієї бази: JSON, стиснутий gzip */
export const BACKUP_COLS = [...COLS, 'files'];
export async function makeBackup(db) {
  const out = { app: 'hetmerp', version: 1, at: Date.now(), collections: {} };
  for (const c of BACKUP_COLS) {
    const docs = await db.collection(c).find({}).toArray();
    out.collections[c] = c === 'files' ? docs.map(f => ({ ...f, data: { $b64: Buffer.from(f.data?.buffer || f.data).toString('base64') } })) : docs;
  }
  return zlib.gzipSync(Buffer.from(JSON.stringify(out)));
}
export function readBackup(buf) {
  const o = JSON.parse(zlib.gunzipSync(buf).toString());
  if (o?.app !== 'hetmerp' || !o.collections) throw new Error('Це не резервна копія Hetman.ERP');
  for (const f of o.collections.files || []) if (f.data?.$b64) f.data = Buffer.from(f.data.$b64, 'base64');
  return o;
}
