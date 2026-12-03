// Вебхук Telegram-бота: підключення акаунта, команди, кнопки до завдань.
import { handle, sendJson, body, getDb, accOf } from './_lib.js';
import { tgCall, tgSecret, tgOn, escH, siteUrl, taskButtons } from './_tg.js';
import { taskAction, kyivDate } from './_jobs.js';

const HELP = 'Команди:\n/tasks — мої активні завдання\n/review — завдання, що чекають моєї перевірки\n/today — двір сьогодні\n/stop — відключити сповіщення';
const dm = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) : '';
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const ST = { planned: 'заплановано', arrived: 'на території', docking: 'на рампі', done: 'оброблено', left: 'виїхав', noshow: 'не приїхав', cancelled: 'скасовано' };

export default handle(async (req, res) => {
  if (req.method !== 'POST' || !tgOn() || req.headers['x-telegram-bot-api-secret-token'] !== tgSecret()) return sendJson(res, 403, { ok: false });
  const up = body(req), db = await getDb(), users = db.collection('users');
  const say = (chat, text, extra = {}) => tgCall('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });

  if (up.callback_query) {
    const q = up.callback_query, chat = q.message?.chat?.id;
    const u = await users.findOne({ tg: chat });
    const [, action, tid] = String(q.data || '').split(':');
    const r = u ? await taskAction(db, u._id, tid, action) : { ok: false, msg: 'Акаунт не підключено' };
    await tgCall('answerCallbackQuery', { callback_query_id: q.id, text: r.msg });
    if (r.ok && q.message) await tgCall('editMessageReplyMarkup', { chat_id: chat, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } });
    return sendJson(res, 200, { ok: true });
  }

  const m = up.message;
  if (!m?.chat?.id || m.chat.type !== 'private') return sendJson(res, 200, { ok: true });
  const chat = m.chat.id, text = String(m.text || '').trim();
  const u = await users.findOne({ tg: chat });

  if (text.startsWith('/start')) {
    const code = text.split(/\s+/)[1];
    if (code) {
      const l = await db.collection('tglinks').findOne({ _id: code });
      if (!l || l.exp < Date.now()) { await say(chat, 'Посилання застаріло. Відкрийте Hetman.ERP і натисніть «Підключити Telegram» ще раз.'); return sendJson(res, 200, { ok: true }); }
      for (const o of await users.find({ tg: chat }).toArray()) await users.updateOne({ _id: o._id }, { $set: { tg: null } });
      await users.updateOne({ _id: l.u }, { $set: { tg: chat } });
      await db.collection('tglinks').deleteOne({ _id: code });
      const nu = await users.findOne({ _id: l.u });
      await say(chat, `Готово, ${escH(nu?.firstName || nu?.name || '')}! Сюди приходитимуть сповіщення Hetman.ERP: нові завдання, нагадування про терміни, зміни часу на рампах, а щоранку — зведення на день.\n\n${HELP}`);
    } else await say(chat, u ? `Вітаю, ${escH(u.firstName || u.name)}!\n\n${HELP}` : 'Щоб отримувати сповіщення, відкрийте Hetman.ERP і натисніть «Підключити Telegram» у головному меню.');
    return sendJson(res, 200, { ok: true });
  }
  if (!u) { await say(chat, 'Цей Telegram не підключено до Hetman.ERP. Відкрийте систему і натисніть «Підключити Telegram».'); return sendJson(res, 200, { ok: true }); }
  const a = accOf(u), site = await siteUrl(db);

  if (text === '/stop') { await users.updateOne({ _id: u._id }, { $set: { tg: null } }); await say(chat, 'Сповіщення вимкнено. Підключити знову можна в Hetman.ERP.'); }
  else if (text === '/tasks') {
    const list = (await db.collection('tasks').find({ assignee: u._id, status: { $in: ['new', 'work', 'review'] } }).toArray())
      .sort((x, y) => String(x.due || '9').localeCompare(String(y.due || '9')));
    if (!list.length) await say(chat, 'Активних завдань немає 👍');
    const td = kyivDate();
    for (const t of list.slice(0, 10)) await say(chat, `<b>${escH(t.title)}</b>\n${t.due ? (t.due < td ? '⚠️ прострочено, ' : '') + 'термін ' + dm(t.due) : 'без терміну'} · ${{ new: 'нове', work: 'в роботі', review: 'на перевірці' }[t.status]}`, { reply_markup: taskButtons(t, u._id, false, site) });
    if (list.length > 10) await say(chat, `…і ще ${list.length - 10}. Усі — в Hetman.ERP.`);
  } else if (text === '/review') {
    const list = (await db.collection('tasks').find({ author: u._id, status: 'review' }).toArray());
    if (!list.length) await say(chat, 'Нічого не чекає вашої перевірки.');
    for (const t of list.slice(0, 10)) {
      const who = await users.findOne({ _id: t.assignee });
      await say(chat, `<b>${escH(t.title)}</b>\nвиконавець: ${escH(who?.name || '')}`, { reply_markup: taskButtons(t, u._id, true, site) });
    }
  } else if (text === '/today') {
    if (!a.mods.includes('yard')) await say(chat, 'У вас немає доступу до модуля «Двір».');
    else {
      let list = await db.collection('bookings').find({ date: kyivDate() }).toArray();
      if (!a.acts.includes('seeAll')) list = list.filter(b => b.createdBy === u._id);
      list = list.filter(b => b.status !== 'cancelled').sort((x, y) => x.start - y.start);
      await say(chat, list.length ? `<b>Двір сьогодні (${list.length})</b>\n` + list.slice(0, 40).map(b => `${hm(b.start)} ${escH(b.plate)} — ${ST[b.status] || b.status}`).join('\n') : 'На сьогодні записів немає.');
    }
  } else await say(chat, HELP);
  sendJson(res, 200, { ok: true });
});
