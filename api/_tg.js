// Telegram: виклики Bot API, кнопки до завдань, надсилання сповіщень.
import crypto from 'node:crypto';
const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN || '';
export const tgOn = () => !!TOKEN();
export const tgSecret = () => crypto.createHash('sha256').update('hetmerp-tg:' + TOKEN()).digest('hex').slice(0, 48);
export const escH = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export async function tgCall(method, payload) {
  if (!TOKEN()) return null;
  if (globalThis.__HETMERP_TG) return globalThis.__HETMERP_TG(method, payload); // для тестів
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000),
    });
    const j = await r.json().catch(() => null);
    if (!j?.ok) console.error('telegram', method, j?.description);
    return j?.ok ? j.result : null;
  } catch (e) { console.error('telegram', method, e.message); return null; }
}
export async function tgSendDoc(chatId, filename, buf, caption) {
  if (!TOKEN()) return null;
  if (globalThis.__HETMERP_TG) return globalThis.__HETMERP_TG('sendDocument', { chat_id: chatId, filename, size: buf.length, caption });
  const fd = new FormData();
  fd.append('chat_id', String(chatId));
  if (caption) fd.append('caption', caption);
  fd.append('document', new Blob([buf], { type: 'application/gzip' }), filename);
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN()}/sendDocument`, { method: 'POST', body: fd, signal: AbortSignal.timeout(20000) });
    const j = await r.json().catch(() => null);
    if (!j?.ok) console.error('telegram sendDocument', j?.description);
    return j?.ok ? j.result : null;
  } catch (e) { console.error('telegram sendDocument', e.message); return null; }
}
export async function siteUrl(db) { return (await db.collection('config').findOne({ _id: 'tg' }))?.site || ''; }

/* кнопки під повідомленням про завдання: що може зробити саме цей отримувач */
export function taskButtons(t, uid, isManager, site) {
  const row = [];
  if (t && t.assignee === uid && t.status === 'new') row.push({ text: '▶ Взяти в роботу', callback_data: `t:work:${t._id}` });
  if (t && t.assignee === uid && t.status === 'work') row.push({ text: t.author === uid ? '✓ Виконано' : '✓ Здати на перевірку', callback_data: `t:submit:${t._id}` });
  if (t && isManager && t.status === 'review') row.push({ text: '✓ Прийняти', callback_data: `t:accept:${t._id}` });
  const kb = row.length ? [row] : [];
  if (site) kb.push([{ text: 'Відкрити Hetman.ERP', url: site }]);
  return kb.length ? { inline_keyboard: kb } : undefined;
}
