// Локальний сервер, що повторює Vercel: /api/* — функції, решта — файли з public/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fakeDb } from './fakeMongo.js';
globalThis.__HETMERP_FAKE_DB = fakeDb();
let tgCalls = null;
if (process.env.TELEGRAM_BOT_TOKEN) tgCalls = (await import('./tgmock.js')).calls;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const port = +process.env.PORT || 3999;
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__tg' && tgCalls) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(tgCalls)); }
  if (u.pathname.startsWith('/api/')) {
    const name = u.pathname.slice(5).replace(/[^a-z]/g, '');
    const file = path.join(root, 'api', name + '.js');
    if (!fs.existsSync(file) || name.startsWith('_')) { res.statusCode = 404; return res.end('no'); }
    let raw = ''; for await (const c of req) raw += c;
    req.body = raw && /json/.test(req.headers['content-type'] || '') ? JSON.parse(raw) : raw;
    req.query = Object.fromEntries(u.searchParams);
    const mod = await import(file);
    return mod.default(req, res);
  }
  const f = path.join(root, 'public', u.pathname === '/' ? 'index.html' : u.pathname);
  if (!f.startsWith(path.join(root, 'public')) || !fs.existsSync(f)) { res.statusCode = 404; return res.end('404'); }
  const ext = path.extname(f);
  res.setHeader('Content-Type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }[ext] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log('http://localhost:' + port));
