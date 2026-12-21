import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schedule, fresh } from './sm2.js';

const T = 1_000_000;
test('good answers grow the interval 1, 3, then by ease', () => {
  let s = schedule(fresh(), 2, T); assert.equal(s.interval, 1);
  s = schedule(s, 2, T); assert.equal(s.interval, 3);
  s = schedule(s, 2, T); assert.equal(s.interval, Math.round(3 * 2.5));
});
test('again resets reps, counts a lapse and is due in 10 minutes', () => {
  const s = schedule({ ...fresh(), reps: 4, interval: 20 }, 0, T);
  assert.equal(s.reps, 0); assert.equal(s.lapses, 1); assert.equal(s.due, T + 600000);
});
test('ease never drops below 1.3', () => {
  let s = fresh(); for (let i = 0; i < 20; i++) s = schedule(s, 0, T);
  assert.equal(s.ease, 1.3);
});
test('easy raises ease', () => assert.ok(schedule(fresh(), 3, T).ease > 2.5));
