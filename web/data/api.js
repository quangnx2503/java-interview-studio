import { schedule, fresh } from './sm2.js';
import * as store from './store.js';

const cache = {};
const load = (name) => (cache[name] ??= fetch(`content/${name}.json`).then((r) => { if (!r.ok) throw new Error(name); return r.json(); }));

export const getChapters = () => load('chapters');
export const getCards = async ({ chapter } = {}) => (await load('cards')).filter((c) => !chapter || c.chapter === chapter);
export const getCard = async (id) => (await load('cards')).find((c) => c.id === id);
export const getKeywords = () => load('keywords');
export const getChecklistItems = () => load('checklist');

const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);

export async function grade(ns, id, g) {
  const key = `${ns}:${id}`;
  const next = schedule((await store.get(key)) ?? fresh(), g);
  await store.put(key, next);
  const log = (await store.get('log')) ?? {};
  log[day()] = (log[day()] ?? 0) + 1;
  await store.put('log', log);
  return next;
}
export const states = (ns) => store.all(`${ns}:`);

/** Cards for today: due ones first, then up to `newLimit` unseen ones. */
export async function queue(ns, items, newLimit = 10) {
  const st = await states(ns); const now = Date.now();
  const due = items.filter((c) => st[`${ns}:${c.id}`] && st[`${ns}:${c.id}`].due <= now);
  const fresh_ = items.filter((c) => !st[`${ns}:${c.id}`]).slice(0, newLimit);
  return { queue: [...due, ...fresh_], due: due.length, fresh: fresh_.length, seen: Object.keys(st).length };
}

export async function stats() {
  const log = (await store.get('log')) ?? {};
  let streak = 0; const d = new Date();
  if (!log[day(d)]) d.setDate(d.getDate() - 1);
  while (log[day(d)]) { streak++; d.setDate(d.getDate() - 1); }
  return { streak, today: log[day()] ?? 0, total: Object.values(log).reduce((a, b) => a + b, 0) };
}
export const getChecked = async () => (await store.get('checklist')) ?? {};
export async function setChecked(id, v) { const c = await getChecked(); c[id] = v; await store.put('checklist', c); }
