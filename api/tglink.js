// Підключення Telegram: одноразове посилання на бота (діє 15 хвилин) або відключення.
import crypto from 'node:crypto';
import { handle, sendJson, currentUser, httpError } from './_lib.js';
import { tgOn, tgCall } from './_tg.js';
export default handle(async (req, res) => {
  const me = await currentUser(req);
  if (req.method === 'DELETE') { await me.db.collection('users').updateOne({ _id: me.id }, { $set: { tg: null } }); return sendJson(res, 200, { ok: true }); }
  if (req.method !== 'POST') throw httpError(405, 'Лише POST');
  if (!tgOn()) throw httpError(503, 'Telegram-бот ще не налаштований адміністратором');
  const cfg = me.db.collection('config');
  let bot = (await cfg.findOne({ _id: 'tg' }))?.bot;
  if (!bot) { bot = (await tgCall('getMe', {}))?.username; if (!bot) throw httpError(502, 'Не вдалося зв’язатися з Telegram'); }
  const code = crypto.randomBytes(12).toString('hex');
  await me.db.collection('tglinks').insertOne({ _id: code, u: me.id, exp: Date.now() + 15 * 60000 });
  sendJson(res, 200, { url: `https://t.me/${bot}?start=${code}`, bot });
});
