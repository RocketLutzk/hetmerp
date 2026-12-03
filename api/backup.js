// Резервна копія: завантажити (адміністратор) або відновити з файлу (лише головний адмін).
import { handle, sendJson, body, currentUser, httpError } from './_lib.js';
import { makeBackup, readBackup, BACKUP_COLS, kyivDate } from './_jobs.js';
export default handle(async (req, res) => {
  const me = await currentUser(req);
  if (req.method === 'GET') {
    if (!me.can('admin')) throw httpError(403, 'Лише для адміністратора');
    const gz = await makeBackup(me.db);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/gzip');
    res.setHeader('Content-Disposition', `attachment; filename="hetmerp-backup-${kyivDate()}.json.gz"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.end(gz);
  }
  if (req.method !== 'POST') throw httpError(405, 'Метод не підтримується');
  if (me.u.role !== 'sa') throw httpError(403, 'Відновлювати може лише головний адмін');
  const { data, confirm } = body(req);
  if (confirm !== 'ВІДНОВИТИ') throw httpError(400, 'Для підтвердження введіть слово ВІДНОВИТИ');
  let o;
  try { o = readBackup(Buffer.from(String(data || ''), 'base64')); } catch (e) { throw httpError(400, e.message.startsWith('Це не') ? e.message : 'Файл пошкоджений або це не резервна копія'); }
  const counts = {};
  for (const c of BACKUP_COLS) {
    const docs = o.collections[c];
    if (!Array.isArray(docs)) continue;
    const col = me.db.collection(c);
    await col.deleteMany({});
    if (docs.length) await col.insertMany(docs);
    counts[c] = docs.length;
  }
  // щоб не втратити доступ, якщо в копії немає поточного головного адміна
  if (!(await me.db.collection('users').findOne({ _id: me.id }))) await me.db.collection('users').insertOne(me.u);
  sendJson(res, 200, { ok: true, counts });
});
