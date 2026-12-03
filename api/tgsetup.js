// Адміністратор підключає бота: Telegram надсилатиме повідомлення на /api/tg цього сайту.
import { handle, sendJson, currentUser, httpError } from './_lib.js';
import { tgOn, tgCall, tgSecret } from './_tg.js';
export default handle(async (req, res) => {
  const me = await currentUser(req);
  if (!me.can('admin')) throw httpError(403, 'Лише для адміністратора');
  const cfg = me.db.collection('config'), cur = await cfg.findOne({ _id: 'tg' });
  if (req.method === 'GET') return sendJson(res, 200, { token: tgOn(), bot: cur?.bot || null, site: cur?.site || null, cron: !!process.env.CRON_SECRET });
  if (req.method !== 'POST') throw httpError(405, 'Лише POST');
  if (!tgOn()) throw httpError(400, 'Додайте TELEGRAM_BOT_TOKEN у Vercel і зробіть Redeploy');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const site = `https://${host}`;
  const meBot = await tgCall('getMe', {});
  if (!meBot?.username) throw httpError(502, 'Telegram не прийняв токен — перевірте TELEGRAM_BOT_TOKEN');
  const ok = await tgCall('setWebhook', { url: site + '/api/tg', secret_token: tgSecret(), allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  if (!ok) throw httpError(502, 'Не вдалося зареєструвати вебхук у Telegram');
  await tgCall('setMyCommands', { commands: [
    { command: 'tasks', description: 'Мої активні завдання' }, { command: 'review', description: 'Чекають моєї перевірки' },
    { command: 'today', description: 'Двір сьогодні' }, { command: 'stop', description: 'Вимкнути сповіщення' }] });
  await cfg.replaceOne({ _id: 'tg' }, { bot: meBot.username, site, at: Date.now() }, { upsert: true });
  sendJson(res, 200, { bot: meBot.username, site });
});
