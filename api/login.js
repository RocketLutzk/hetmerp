import { handle, sendJson, body, getDb, httpError, normPhone, validPin, checkPin, hashPin, setSession, safeUser } from './_lib.js';
import { tgOn } from './_tg.js';
// Вхід за номером телефону і PIN. Після 5 невдалих спроб номер блокується на 10 хвилин.
export default handle(async (req, res) => {
  if (req.method !== 'POST') throw httpError(405, 'Лише POST');
  const { phone, pin, name } = body(req);
  const id = normPhone(phone);
  if (!id) throw httpError(400, 'Введіть номер у форматі +380 XX XXX XX XX');
  if (!validPin(pin)) throw httpError(400, 'PIN — від 4 до 6 цифр');
  const db = await getDb(), users = db.collection('users'), att = db.collection('login_attempts');
  // перший користувач системи стає головним адміном
  if ((await users.countDocuments({}, { limit: 1 })) === 0) {
    const nm = String(name || '').trim().slice(0, 80);
    if (!nm) throw httpError(400, 'Вкажіть ім’я та прізвище');
    const [fn, ...ln] = nm.split(/\s+/);
    await users.insertOne({ _id: id, name: nm, firstName: fn, lastName: ln.join(' '), role: 'sa', createdAt: Date.now(), ...hashPin(pin) });
    setSession(res, id);
    return sendJson(res, 200, { user: { id, ...safeUser(await users.findOne({ _id: id })) }, tg: tgOn() });
  }
  const a = await att.findOne({ _id: id });
  if (a?.until > Date.now()) throw httpError(429, `Забагато спроб. Спробуйте через ${Math.ceil((a.until - Date.now()) / 60000)} хв`);
  const u = await users.findOne({ _id: id });
  if (!u) throw httpError(403, 'Номер не зареєстровано. Зверніться до адміністратора.');
  if (!u.pinHash) throw httpError(403, 'PIN ще не встановлено. Попросіть адміністратора задати PIN.');
  if (!checkPin(u, pin)) {
    const n = (a?.n || 0) + 1;
    await att.replaceOne({ _id: id }, { n: n >= 5 ? 0 : n, until: n >= 5 ? Date.now() + 10 * 60000 : 0 }, { upsert: true });
    throw httpError(403, n >= 5 ? 'Невірний PIN. Номер заблоковано на 10 хвилин.' : `Невірний PIN. Залишилось спроб: ${5 - n}`);
  }
  if (a) await att.deleteOne({ _id: id });
  setSession(res, id);
  sendJson(res, 200, { user: { id, ...safeUser(u) }, tg: tgOn() });
});
