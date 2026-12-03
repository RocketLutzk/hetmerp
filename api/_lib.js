// Спільна логіка сервера Hetman.ERP: база, сесії, PIN, права доступу.
// Файли з "_" на початку Vercel не публікує як окремі адреси.
import crypto from 'node:crypto';

/* ---------- база ---------- */
let clientPromise = null;
export async function getDb() {
  if (globalThis.__HETMERP_FAKE_DB) return globalThis.__HETMERP_FAKE_DB; // для локальних тестів
  const uri = process.env.MONGODB_URI;
  if (!uri) throw httpError(500, 'Не задано MONGODB_URI у налаштуваннях Vercel');
  if (!clientPromise) {
    const { MongoClient } = await import('mongodb');
    clientPromise = new MongoClient(uri, { maxPoolSize: 5 }).connect().catch(e => { clientPromise = null; throw e; });
  }
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB || 'hetmerp');
}

export function httpError(status, message) { const e = new Error(message); e.status = status; return e; }

export function handle(fn) {
  return async (req, res) => {
    try { await fn(req, res); }
    catch (e) {
      const st = e.status || 500;
      if (st >= 500) console.error(e);
      sendJson(res, st, { error: st >= 500 && !e.status ? 'Помилка сервера' : e.message });
    }
  };
}
export function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}

/* ---------- сесії ---------- */
function secret() {
  return process.env.SESSION_SECRET || crypto.createHash('sha256').update('hetmerp-session:' + (process.env.MONGODB_URI || 'dev')).digest('hex');
}
const b64u = s => Buffer.from(s).toString('base64url');
const sign = s => crypto.createHmac('sha256', secret()).update(s).digest('base64url');
const DAYS30 = 30 * 864e5;
export function setSession(res, uid) {
  const p = b64u(JSON.stringify({ u: uid, exp: Date.now() + DAYS30 }));
  const tok = p + '.' + sign(p);
  res.setHeader('Set-Cookie', `hs=${tok}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DAYS30 / 1000}`);
}
export function clearSession(res) { res.setHeader('Set-Cookie', 'hs=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'); }
function readSession(req) {
  const m = /(?:^|;\s*)hs=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [p, s] = m[1].split('.');
  if (!p || !s) return null;
  const good = sign(p);
  if (good.length !== s.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(s))) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url').toString()); return o.exp > Date.now() ? o.u : null; } catch { return null; }
}

/* ---------- PIN ---------- */
export function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { pinSalt: salt, pinHash: crypto.scryptSync(String(pin), salt, 32).toString('hex') };
}
export function checkPin(u, pin) {
  if (!u?.pinHash || !u?.pinSalt) return false;
  const h = crypto.scryptSync(String(pin), u.pinSalt, 32);
  const g = Buffer.from(u.pinHash, 'hex');
  return h.length === g.length && crypto.timingSafeEqual(h, g);
}
export const validPin = p => /^\d{4,6}$/.test(String(p || ''));
export function normPhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 9) d = '380' + d; else if (d.length === 10 && d[0] === '0') d = '38' + d;
  return /^380\d{9}$/.test(d) ? d : null;
}
export const safeUser = u => { if (!u) return u; const { pinHash, pinSalt, tg, ...rest } = u; return { ...rest, hasPin: !!pinHash, tgOn: !!tg }; };

/* ---------- права (так само, як у додатку) ---------- */
const MODIDS = ['yard', 'tasks', 'stock', 'prod', 'sales', 'buy', 'fin', 'hr'];
const TABS = ['over', 'plan', 'new', 'wh', 'guard', 'queue', 'yrep', 'settings'];
const ACTS = ['book', 'seeAll', 'gate', 'dock', 'cascade', 'settings', 'admin', 'tasksAll'];
const DEFACC = {
  logist: { mods: ['yard', 'tasks'], tabs: ['plan', 'new'], acts: ['book'] },
  guard: { mods: ['yard', 'tasks'], tabs: ['guard', 'queue'], acts: ['gate', 'seeAll'] },
  warehouse: { mods: ['yard', 'tasks', 'stock'], tabs: ['wh', 'plan'], acts: ['dock', 'cascade', 'seeAll'] },
  prodhead: { mods: MODIDS, tabs: TABS, acts: ACTS },
  sa: { mods: MODIDS, tabs: TABS, acts: ACTS },
};
export function accOf(u) {
  if (!u) return { mods: [], tabs: [], acts: [] };
  if (u.role === 'sa') return DEFACC.sa;
  const a = u.access;
  if (a && Array.isArray(a.mods)) return { mods: a.mods, tabs: a.tabs || [], acts: (a.acts || []).filter(x => ACTS.includes(x)) };
  return DEFACC[u.role] || { mods: [], tabs: [], acts: [] };
}
export function subsDeep(users, id, seen = new Set()) {
  const out = [];
  for (const u of users) if (u.lead === id && !seen.has(u._id)) { seen.add(u._id); out.push(u._id, ...subsDeep(users, u._id, seen)); }
  return out;
}

/* поточний користувач з усім, що потрібно для перевірки прав */
export async function currentUser(req, { required = true } = {}) {
  const uid = readSession(req);
  const db = await getDb();
  const u = uid ? await db.collection('users').findOne({ _id: uid }) : null;
  if (!u) { if (required) throw httpError(401, 'Увійдіть знову'); return null; }
  const acc = accOf(u);
  const can = a => acc.acts.includes(a);
  let _all = null;
  const allUsers = async () => (_all ||= await db.collection('users').find({}, { projection: { _id: 1, lead: 1, role: 1 } }).toArray());
  return { id: u._id, u, acc, can, db, allUsers };
}

/* ---------- шляхи і перевірка даних ---------- */
export const COLS = ['users', 'config', 'bookings', 'drivers', 'blocks', 'tasks', 'notes', 'audit'];
export const ID_RE = /^[A-Za-z0-9_.:@+~-]{1,120}$/;
export function parsePath(path) {
  const parts = String(path || '').split('/');
  if (parts.length !== 2 || !COLS.includes(parts[0]) || !ID_RE.test(parts[1])) throw httpError(400, 'Невірний шлях: ' + path);
  return { c: parts[0], id: parts[1] };
}
export function cleanData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw httpError(400, 'Дані мають бути об’єктом');
  const s = JSON.stringify(d);
  if (s.length > 256 * 1024) throw httpError(413, 'Запис завеликий');
  const o = JSON.parse(s);
  for (const k of Object.keys(o)) if (k === '_id' || k.startsWith('$') || k.includes('.')) delete o[k];
  return o;
}
