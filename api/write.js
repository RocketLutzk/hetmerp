import { handle, sendJson, body, currentUser, httpError, parsePath, cleanData, subsDeep } from './_lib.js';
import { tgNotifyNote } from './_jobs.js';
// Запис: set (замінити документ), update (оновити поля), delete. Права перевіряються тут, на сервері.
const deny = m => { throw httpError(403, m || 'Немає права на цю дію'); };
export default handle(async (req, res) => {
  if (req.method !== 'POST') throw httpError(405, 'Лише POST');
  const me = await currentUser(req);
  const b = body(req), op = b.op;
  if (!['set', 'update', 'delete'].includes(op)) throw httpError(400, 'Невідома операція');
  const { c, id } = parsePath(b.path);
  const col = me.db.collection(c);
  const ex = await col.findOne({ _id: id });
  let data = op === 'delete' ? null : cleanData(b.data);
  const can = me.can, yard = ['book', 'gate', 'dock', 'cascade'].some(can);
  const after = ex && op === 'update' ? { ...ex, ...data } : data;

  switch (c) {
    case 'users': {
      if (!can('admin')) deny();
      if (ex?.role === 'sa' && me.u.role !== 'sa') deny('Головного адміна змінює лише головний адмін');
      if (after?.role === 'sa' && me.u.role !== 'sa') deny('Роль головного адміна призначає лише головний адмін');
      if (op === 'delete' && id === me.id) deny('Не можна видалити себе');
      if (data) for (const k of ['pinHash', 'pinSalt', 'hasPin', 'tg', 'tgOn']) delete data[k];
      if (op === 'set' && ex) data = { ...data, ...(ex.pinHash ? { pinHash: ex.pinHash, pinSalt: ex.pinSalt } : {}), ...(ex.tg ? { tg: ex.tg } : {}) };
      break;
    }
    case 'config': case 'blocks':
      if (!can('settings')) deny(); break;
    case 'drivers':
      if (!yard) deny(); break;
    case 'bookings': {
      if (!yard) deny();
      if (!(can('gate') || can('dock') || can('cascade'))) {
        if (ex && ex.createdBy !== me.id) deny('Можна змінювати лише власні записи');
        if (after && after.createdBy !== me.id) deny('Можна змінювати лише власні записи');
      }
      if (!ex && data && !data.createdBy) data.createdBy = me.id;
      break;
    }
    case 'tasks': {
      const subs = can('tasksAll') ? null : new Set(subsDeep(await me.allUsers(), me.id));
      const okAssignee = a => can('tasksAll') || a === me.id || subs.has(a);
      const visible = t => can('tasksAll') || t.assignee === me.id || t.author === me.id || subs.has(t.assignee);
      if (ex && !visible(ex)) deny();
      if (after && (!ex || after.assignee !== ex.assignee) && !okAssignee(after.assignee)) deny('Цьому працівнику ви не можете ставити завдання');
      break;
    }
    case 'notes': {
      if (ex) {
        if (ex.to !== me.id) deny();
        if (data) data = 'read' in data ? { read: !!data.read } : {};
        if (op === 'set') deny();
      } else if (op !== 'set' || !data.to) deny();
      break;
    }
    case 'audit':
      if (ex || op !== 'set') deny();
      data.by = me.id; break;
  }

  if (op === 'delete') await col.deleteOne({ _id: id });
  else if (op === 'set') {
    await col.replaceOne({ _id: id }, data, { upsert: true });
    if (c === 'notes' && !ex) await tgNotifyNote(me.db, data).catch(e => console.error('tg note', e.message));
  }
  else {
    if (!ex) throw httpError(404, 'Запис не знайдено');
    if (Object.keys(data).length) await col.updateOne({ _id: id }, { $set: data });
  }
  sendJson(res, 200, { ok: true });
});
