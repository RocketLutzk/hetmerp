import crypto from 'node:crypto';
import { handle, sendJson, body, currentUser, httpError } from './_lib.js';
// Фото і PDF до завдань зберігаються в MongoDB (колекція files), до 3 МБ кожен.
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'];
const MAX = 3 * 1048576;
export default handle(async (req, res) => {
  const me = await currentUser(req);
  const files = me.db.collection('files');
  const id = String(req.query?.id || new URL(req.url, 'http://x').searchParams.get('id') || '');
  if (req.method === 'GET') {
    if (!/^[a-f0-9]{24,40}$/.test(id)) throw httpError(400, 'Невірний id');
    const f = await files.findOne({ _id: id });
    if (!f) throw httpError(404, 'Файл не знайдено');
    const buf = Buffer.from(f.data?.buffer || f.data);
    res.statusCode = 200;
    res.setHeader('Content-Type', f.type);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(f.name || 'file')}`);
    return res.end(buf);
  }
  if (req.method === 'POST') {
    const { name, type, data } = body(req);
    if (!TYPES.includes(type)) throw httpError(415, 'Можна лише фото (JPG, PNG, WEBP) або PDF');
    const buf = Buffer.from(String(data || ''), 'base64');
    if (!buf.length) throw httpError(400, 'Порожній файл');
    if (buf.length > MAX) throw httpError(413, 'Файл більший за 3 МБ');
    const fid = crypto.randomBytes(16).toString('hex');
    await files.insertOne({ _id: fid, name: String(name || 'file').slice(0, 120), type, size: buf.length, data: buf, by: me.id, at: Date.now() });
    return sendJson(res, 200, { id: fid, url: '/api/file?id=' + fid, sizeBytes: buf.length, contentType: type });
  }
  if (req.method === 'DELETE') {
    const f = await files.findOne({ _id: id }, { projection: { by: 1 } });
    if (f && f.by !== me.id && !me.can('admin')) throw httpError(403, 'Видалити може лише той, хто завантажив');
    await files.deleteOne({ _id: id });
    return sendJson(res, 200, { deleted: !!f });
  }
  throw httpError(405, 'Метод не підтримується');
});
