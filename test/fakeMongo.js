// Імітація потрібної частини драйвера MongoDB у пам'яті — лише для локальних тестів.
const clone = v => v === undefined ? v : (Buffer.isBuffer(v) ? Buffer.from(v) : JSON.parse(JSON.stringify(v)));
function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function matchVal(v, cond) {
  if (cond && typeof cond === 'object' && !Array.isArray(cond) && Object.keys(cond).some(k => k.startsWith('$'))) {
    return Object.entries(cond).every(([op, x]) => {
      switch (op) {
        case '$ne': return v !== x; case '$lt': return v < x; case '$lte': return v <= x;
        case '$gt': return v > x; case '$gte': return v >= x;
        case '$in': return x.includes(v); case '$nin': return !x.includes(v);
        default: throw new Error('op ' + op);
      }
    });
  }
  return Array.isArray(v) ? v.includes(cond) || JSON.stringify(v) === JSON.stringify(cond) : v === cond;
}
const match = (d, f) => Object.entries(f || {}).every(([k, c]) => matchVal(d[k], c));
class Cursor {
  constructor(docs) { this.docs = docs; }
  sort(s) { const [[k, dir]] = Object.entries(s); this.docs.sort((a, b) => cmp(a[k], b[k]) * dir); return this; }
  limit(n) { this.docs = this.docs.slice(0, n); return this; }
  async toArray() { return this.docs.map(clone); }
}
class Col {
  constructor() { this.m = new Map(); }
  find(f = {}, o = {}) {
    let docs = [...this.m.values()].filter(d => match(d, f));
    if (o.projection) docs = docs.map(d => Object.fromEntries(Object.entries(d).filter(([k]) => k === '_id' || o.projection[k])));
    return new Cursor(docs);
  }
  async findOne(f, o) { const r = await this.find(f, o).limit(1).toArray(); return r[0] || null; }
  async countDocuments(f) { return this.find(f).docs.length; }
  async insertOne(d) { if (this.m.has(d._id)) throw new Error('dup'); this.m.set(d._id, { ...d }); }
  async replaceOne(f, d, o = {}) {
    const ex = this.find(f).docs[0];
    if (ex) this.m.set(ex._id, { ...d, _id: ex._id });
    else if (o.upsert) this.m.set(f._id, { ...d, _id: f._id });
  }
  async updateOne(f, u) { const ex = this.find(f).docs[0]; if (ex) Object.assign(ex, clone(u.$set)); }
  async deleteMany(f) { for (const d of this.find(f).docs) this.m.delete(d._id); }
  async insertMany(a) { for (const d of a) await this.insertOne(clone(d)); }
  async deleteOne(f) { const ex = this.find(f).docs[0]; if (ex) this.m.delete(ex._id); }
}
export function fakeDb() { const cols = {}; return { collection: n => (cols[n] ||= new Col()), _cols: cols }; }
