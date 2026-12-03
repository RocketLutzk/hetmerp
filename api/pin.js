import { handle, sendJson, body, currentUser, httpError, validPin, checkPin, hashPin } from './_lib.js';
// Зміна власного PIN (потрібен старий) або встановлення PIN іншому (лише адміністратор).
export default handle(async (req, res) => {
  if (req.method !== 'POST') throw httpError(405, 'Лише POST');
  const me = await currentUser(req);
  const { pin, old, target } = body(req);
  if (!validPin(pin)) throw httpError(400, 'PIN — від 4 до 6 цифр');
  const users = me.db.collection('users');
  if (!target || target === me.id) {
    if (!checkPin(me.u, old)) throw httpError(403, 'Старий PIN невірний');
    await users.updateOne({ _id: me.id }, { $set: hashPin(pin) });
    return sendJson(res, 200, { ok: true });
  }
  if (!me.can('admin')) throw httpError(403, 'Немає права змінювати PIN інших');
  const t = await users.findOne({ _id: String(target) });
  if (!t) throw httpError(404, 'Користувача не знайдено');
  if (t.role === 'sa' && me.u.role !== 'sa') throw httpError(403, 'PIN головного адміна змінює лише головний адмін');
  await users.updateOne({ _id: t._id }, { $set: hashPin(pin) });
  sendJson(res, 200, { ok: true });
});
