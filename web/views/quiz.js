import { esc } from './util.js';
import * as store from '../data/store.js';

const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const sentences = (t) => t.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [t];
const TERM = /^(?:[A-Za-z]*[a-z][A-Z][A-Za-z]*|[A-Z]{2,}[A-Za-z]*|\d+)$/;
const clean = (w) => w.replace(/^[("'`]+|[)"'`.,;:!?]+$/g, '');

function terms(card) { return [...new Set(card.answerEn.split(/\s+/).map(clean).filter((w) => TERM.test(w)))]; }

/** Build up to `n` questions from cards + keywords. */
export function build(cards, keywords, n = 10) {
  const withEn = cards.filter((c) => c.answerEn);
  const pool = withEn.flatMap((c) => terms(c).map((t) => ({ t, id: c.id })));
  const qs = []; const used = new Set();
  const kinds = shuffle(['q', 'cloze', 'cloze', 'q', 'kw', 'q', 'cloze', 'kw', 'q', 'cloze']);
  for (const kind of kinds) {
    if (qs.length >= n) break;
    if (kind === 'q') {
      const c = pick(withEn.filter((x) => !used.has(x.id)), 1)[0]; if (!c) continue; used.add(c.id);
      const same = withEn.filter((x) => x.id !== c.id && x.chapter === c.chapter);
      const others = [...pick(same, 3), ...pick(withEn.filter((x) => x.id !== c.id && x.chapter !== c.chapter), 3)].slice(0, 3);
      if (others.length < 3) continue;
      qs.push({ kind, card: c.id, prompt: 'Đoạn trả lời này trả lời câu hỏi nào?', stem: sentences(c.answerEn).slice(0, 2).join(' '), stemEn: true,
        options: shuffle([c.title, ...others.map((o) => o.title)]), answer: c.title, why: c.title });
    } else if (kind === 'cloze') {
      const c = pick(withEn.filter((x) => terms(x).length && !used.has(x.id)), 1)[0]; if (!c) continue; used.add(c.id);
      const term = pick(terms(c), 1)[0];
      const isNum = /^\d+$/.test(term);
      const wrong = [...new Set(pool.filter((p) => p.id !== c.id && p.t !== term && /^\d+$/.test(p.t) === isNum).map((p) => p.t))];
      if (wrong.length < 3) continue;
      const stem = c.answerEn.split(/(\s+)/).map((w) => (clean(w) === term ? w.replace(term, '_____') : w)).join('');
      qs.push({ kind, card: c.id, prompt: 'Điền từ còn thiếu', stem, stemEn: true, options: shuffle([term, ...pick(wrong, 3)]), answer: term, why: c.title });
    } else {
      const k = pick(keywords.filter((x) => !used.has(x)), 1)[0]; if (!k?.example) continue; used.add(k);
      const right = k.right.split(/[,/]/)[0].trim();
      const re = new RegExp(right.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      if (!re.test(k.example)) continue;
      const said = k.said.split(/[,/]/).map((s) => s.replace(/\(.*?\)/g, '').trim()).filter(Boolean);
      const extra = keywords.filter((x) => x !== k).map((x) => x.right.split(/[,/]/)[0].trim());
      const opts = [...new Set([right, ...said.slice(0, 2), ...pick(extra, 3)])].slice(0, 4);
      if (!opts.includes(right) || opts.length < 3) continue;
      qs.push({ kind, prompt: 'Từ nào đúng?', stem: k.example.replace(re, '_____'), stemEn: true, options: shuffle(opts), answer: right, why: `${right}: ${k.hint}` });
    }
  }
  return qs.slice(0, n);
}

export async function quiz(el, _a, api) {
  const [cards, keywords] = await Promise.all([api.getCards(), api.getKeywords()]);
  const qs = build(cards, keywords, 10);
  let i = 0, score = 0; const wrong = [];
  const finish = async () => {
    el.innerHTML = `<div class="stage"><div class="flash"><div class="meta">Kết quả</div><h2>${score}/${qs.length} câu đúng</h2>
      ${wrong.length ? `<p>Cần xem lại:</p><div class="opts">${wrong.map((q) => `<a class="btn" href="#/learn/${q.card}">${esc(q.why)}</a>`).join('')}</div>` : '<p>Không sai câu nào.</p>'}
      <div class="toolbar"><a class="btn" href="#/quiz" id="again">Làm bộ mới</a><a class="btn ghost" href="#/mock">Thi thử</a></div></div></div>`;
    el.querySelector('#again').onclick = (e) => { e.preventDefault(); quiz(el, _a, api); };
  };
  async function answer(q, choice, btn) {
    const ok = choice === q.answer;
    if (ok) score++; else wrong.push(q);
    el.querySelectorAll('.opts .btn').forEach((b) => { b.disabled = true; if (b.dataset.v === q.answer) b.classList.add('ok'); });
    if (!ok) btn.classList.add('no');
    if (q.card) { const key = `quiz:${q.card}`; const s = (await store.get(key)) ?? { right: 0, wrong: 0 }; s[ok ? 'right' : 'wrong']++; await store.put(key, s); }
    const fb = el.querySelector('#fb'); fb.hidden = false;
    fb.innerHTML = `<p>${ok ? 'Đúng.' : 'Chưa đúng.'} ${esc(q.why)}</p><button class="btn" id="nx">${i + 1 >= qs.length ? 'Xem kết quả' : 'Câu tiếp (Enter)'}</button>`;
    const next = () => { removeEventListener('keydown', onKey); i++; draw(); };
    const onKey = (e) => { if (e.key === 'Enter') next(); };
    el.querySelector('#nx').onclick = next; addEventListener('keydown', onKey);
    addEventListener('hashchange', () => removeEventListener('keydown', onKey), { once: true });
  }
  function draw() {
    if (i >= qs.length) return finish();
    const q = qs[i];
    el.innerHTML = `<div class="stage"><div class="flash"><div class="meta">Câu ${i + 1}/${qs.length} · Đúng ${score} · Phím 1-4 chọn đáp án</div>
      <h2>${esc(q.prompt)}</h2><p ${q.stemEn ? 'lang="en"' : ''} class="stem">${esc(q.stem)}</p>
      <div class="opts">${q.options.map((o, n) => `<button class="btn" data-v="${esc(o)}">${n + 1}. ${esc(o)}</button>`).join('')}</div>
      <div id="fb" hidden></div></div></div>`;
    el.querySelectorAll('.opts .btn').forEach((b) => (b.onclick = () => answer(q, b.dataset.v, b)));
    const onNum = (e) => { const b = el.querySelectorAll('.opts .btn')[+e.key - 1]; if (/^[1-4]$/.test(e.key) && b && !b.disabled) { removeEventListener('keydown', onNum); b.click(); } };
    addEventListener('keydown', onNum);
    addEventListener('hashchange', () => removeEventListener('keydown', onNum), { once: true });
  }
  if (!qs.length) { el.innerHTML = '<div class="narrow"><h1>Chưa đủ dữ liệu để tạo câu hỏi.</h1></div>'; return; }
  draw();
}
