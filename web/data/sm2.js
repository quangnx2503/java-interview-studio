// Simplified SM-2. grade: 0 again, 1 hard, 2 good, 3 easy. Pure function, times in ms.
const DAY = 86400000;
export const fresh = () => ({ ease: 2.5, interval: 0, reps: 0, lapses: 0, due: 0 });

export function schedule(state, grade, now = Date.now()) {
  const s = { ...fresh(), ...state };
  if (grade === 0) {
    s.reps = 0; s.lapses += 1; s.interval = 0; s.ease = Math.max(1.3, s.ease - 0.2);
    s.due = now + 10 * 60000;
    return s;
  }
  if (grade === 1) { s.interval = Math.max(1, Math.round(s.interval * 1.2)); s.ease = Math.max(1.3, s.ease - 0.15); }
  else if (s.reps === 0) s.interval = grade === 3 ? 3 : 1;
  else if (s.reps === 1) s.interval = grade === 3 ? 6 : 3;
  else s.interval = Math.round(s.interval * s.ease * (grade === 3 ? 1.3 : 1));
  if (grade === 3) s.ease += 0.15;
  s.reps += 1;
  s.due = now + s.interval * DAY;
  return s;
}
