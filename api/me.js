import { handle, sendJson, currentUser, getDb, safeUser } from './_lib.js';
import { tgOn } from './_tg.js';
// Хто зараз увійшов; якщо користувачів ще немає — перший вхід створить головного адміна.
export default handle(async (req, res) => {
  const me = await currentUser(req, { required: false });
  if (me) return sendJson(res, 200, { user: { id: me.id, ...safeUser(me.u) }, tg: tgOn() });
  const db = await getDb();
  const n = await db.collection('users').countDocuments({}, { limit: 1 });
  sendJson(res, 200, { user: null, empty: n === 0 });
});
