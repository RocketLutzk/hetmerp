import { handle, sendJson, body, currentUser, httpError, COLS, ID_RE, safeUser, subsDeep } from './_lib.js';
import { sweepReminders } from './_jobs.js';
// Пакетне читання: сторінка раз на кілька секунд питає всі свої списки одним запитом.
// Сервер віддає лише те, що цьому користувачу дозволено бачити.
const FIELD = /^[A-Za-z0-9_]{1,40}$/;
const OPS = { '==': null, '!=': '$ne', '<': '$lt', '<=': '$lte', '>': '$gt', '>=': '$gte', 'in': '$in', 'not-in': '$nin', 'array-contains': null };
function toFilter(where) {
  const f = {};
  for (const w of where || []) {
    const [k, op, v] = w;
    if (!FIELD.test(k) || !(op in OPS)) throw httpError(400, 'Невірний фільтр');
    if (OPS[op] === null) f[k] = v;
    else f[k] = { ...(typeof f[k] === 'object' && f[k] !== null && !Array.isArray(f[k]) ? f[k] : {}), [OPS[op]]: v };
  }
  return f;
}
const BUSY_FIELDS = ['date', 'start', 'len', 'gate', 'status', 'type', 'op'];
export default handle(async (req, res) => {
  if (req.method !== 'POST') throw httpError(405, 'Лише POST');
  const me = await currentUser(req);
  const qs = (body(req).queries || []).slice(0, 40);
  let subs = null;
  const out = [];
  for (const q of qs) {
    if (!COLS.includes(q.c)) throw httpError(400, 'Невідома колекція');
    const col = me.db.collection(q.c);
    let filter = q.id ? (ID_RE.test(q.id) ? { _id: q.id } : { _id: '\u0000' }) : toFilter(q.where);
    if (q.c === 'notes') filter = { ...filter, to: me.id };
    if (q.c === 'audit' && !me.can('admin')) { out.push({ docs: [] }); continue; }
    let cur = col.find(filter);
    if (q.orderBy && FIELD.test(q.orderBy[0])) cur = cur.sort({ [q.orderBy[0]]: q.orderBy[1] === 'desc' ? -1 : 1 });
    cur = cur.limit(Math.min(Math.max(+q.limit || 2000, 1), 2000));
    let docs = await cur.toArray();
    if (q.c === 'users') docs = docs.map(safeUser);
    if (q.c === 'bookings' && !me.can('seeAll'))
      docs = docs.map(d => d.createdBy === me.id ? d : Object.fromEntries(Object.entries(d).filter(([k]) => k === '_id' || BUSY_FIELDS.includes(k))));
    if (q.c === 'tasks' && !me.can('tasksAll')) {
      subs ||= new Set(subsDeep(await me.allUsers(), me.id));
      docs = docs.filter(t => t.assignee === me.id || t.author === me.id || subs.has(t.assignee));
    }
    out.push({ docs: docs.map(({ _id, ...d }) => ({ id: _id, data: d })) });
  }
  // нагадування про терміни перевіряються мимохідь, не частіше ніж раз на 15 хвилин
  await sweepReminders(me.db).catch(e => console.error('sweep', e.message));
  sendJson(res, 200, { results: out, now: Date.now() });
});
