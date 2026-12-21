// Progress lives in the browser: IndexedDB, one record per key, namespaced by profile.
const DB = 'java-interview-studio';
let dbp;
function db() {
  dbp ??= new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}
const tx = async (mode, fn) => {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction('kv', mode); const out = fn(t.objectStore('kv'));
    t.oncomplete = () => resolve(out.result); t.onerror = () => reject(t.error);
  });
};
export const profile = {
  get: () => localStorage.getItem('profile') || 'default',
  set: (n) => localStorage.setItem('profile', n),
  list: () => JSON.parse(localStorage.getItem('profiles') || '["default"]'),
  add(n) { const l = new Set(this.list()); l.add(n); localStorage.setItem('profiles', JSON.stringify([...l])); },
};
const k = (key) => `${profile.get()}:${key}`;
export const get = (key) => tx('readonly', (s) => s.get(k(key)));
export const put = (key, value) => tx('readwrite', (s) => s.put(value, k(key)));
export async function all(prefix) {
  const d = await db(); const p = `${profile.get()}:${prefix}`;
  return new Promise((resolve, reject) => {
    const out = {}; const req = d.transaction('kv').objectStore('kv').openCursor(IDBKeyRange.bound(p, p + '\uffff'));
    req.onsuccess = () => { const c = req.result; if (c) { out[c.key.slice(profile.get().length + 1)] = c.value; c.continue(); } else resolve(out); };
    req.onerror = () => reject(req.error);
  });
}
export async function exportAll() {
  const d = await db();
  return new Promise((resolve) => {
    const out = {}; const req = d.transaction('kv').objectStore('kv').openCursor();
    req.onsuccess = () => { const c = req.result; if (c) { out[c.key] = c.value; c.continue(); } else resolve({ version: 1, profiles: profile.list(), data: out }); };
  });
}
export async function importAll(json) {
  if (json?.version !== 1) throw new Error('Tệp không đúng định dạng');
  json.profiles.forEach((p) => profile.add(p));
  await tx('readwrite', (s) => { for (const [key, v] of Object.entries(json.data)) s.put(v, key); return { result: 1 }; });
}
