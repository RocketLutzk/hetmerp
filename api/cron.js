// Щоранку (розклад у vercel.json): нагадування, зведення в Telegram, резервна копія адміністраторам.
import { handle, sendJson, getDb, httpError, accOf } from './_lib.js';
import { sweepReminders, dailyDigest, makeBackup, kyivDate } from './_jobs.js';
import { tgSendDoc, tgOn } from './_tg.js';
export default handle(async (req, res) => {
  const s = process.env.CRON_SECRET;
  if (!s) throw httpError(500, 'Додайте CRON_SECRET у Vercel');
  if (req.headers.authorization !== `Bearer ${s}`) throw httpError(401, 'Немає доступу');
  const db = await getDb();
  const reminders = await sweepReminders(db, { force: true });
  const digests = await dailyDigest(db);
  let backups = 0;
  if (tgOn()) {
    const gz = await makeBackup(db), name = `hetmerp-backup-${kyivDate()}.json.gz`;
    for (const u of await db.collection('users').find({}).toArray())
      if (u.tg && accOf(u).acts.includes('admin') && await tgSendDoc(u.tg, name, gz, `Резервна копія Hetman.ERP за ${kyivDate()}`)) backups++;
  }
  sendJson(res, 200, { ok: true, reminders, digests, backups });
});
