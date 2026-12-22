import { esc, stripTags } from './util.js';
import * as store from '../data/store.js';

const PRIORITY = /kafka|sqs|transactional|saga|outbox|idempotency/;
const TOTAL = 30 * 60, COUNT = 4;
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Weighted draw without replacement: weak, unseen and priority topics come up more often. */
function draw(cards, quizStats, states, n) {
  const w = (c) => {
    const q = quizStats[`quiz:${c.id}`], s = states[`card:${c.id}`];
    let x = 1 + (PRIORITY.test(c.id) ? 2 : 0) + (q ? q.wrong * 2 - q.right * 0.5 : 1);
    x += s ? (s.lapses ?? 0) * 1.5 + (s.ease && s.ease < 2.2 ? 1 : 0) : 1;
    return Math.max(0.3, x);
  };
  const pool = [...cards], out = [];
  while (out.length < n && pool.length) {
    const ws = pool.map(w); let r = Math.random() * ws.reduce((a, b) => a + b, 0), k = 0;
    while (k < pool.length - 1 && (r -= ws[k]) > 0) k++;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

export async function mock(el, _a, api) {
  const cards = (await api.getCards()).filter((c) => c.answerEn);
  const [qs, st] = await Promise.all([store.all('quiz:'), api.states('card')]);
  const picked = draw(cards, qs, st, COUNT);
  const hist = ((await store.get('mock')) ?? []).slice(-5).reverse();
  el.innerHTML = `<div class="stage"><div class="flash"><div class="meta">Thi thử</div><h2>${COUNT} câu, ${TOTAL / 60} phút.</h2>
    <p>Trả lời thành tiếng hoặc gõ vào ô, rồi xem đáp án mẫu và tự chấm. Câu hay sai và các chủ đề trọng tâm (Kafka, @Transactional, saga/outbox, idempotency) được ưu tiên.</p>
    ${hist.length ? `<p class="meta">Lần gần đây: ${hist.map((h) => `${h.avg.toFixed(1)}/3 (${new Date(h.at).toLocaleDateString('vi-VN')})`).join(' · ')}</p>` : ''}
    <button class="btn" id="go">Bắt đầu</button></div></div>`;
  el.querySelector('#go').onclick = () => run(el, picked, api);
}

function run(el, picked, api) {
  let i = 0, left = TOTAL, shown = false; const marks = [];
  const t0 = Date.now();
  const tick = setInterval(() => {
    if (!el.querySelector('#clock')) return clearInterval(tick);
    left = Math.max(0, TOTAL - Math.floor((Date.now() - t0) / 1000));
    el.querySelector('#clock').textContent = mmss(left);
    if (!left) { clearInterval(tick); finish(); }
  }, 500);
  addEventListener('hashchange', () => clearInterval(tick), { once: true });
  function show() {
    if (i >= picked.length) return finish();
    const c = picked[i]; shown = false;
    el.innerHTML = `<div class="stage"><div class="flash"><div class="meta">Câu ${i + 1}/${picked.length} · còn <b id="clock">${mmss(left)}</b></div>
      <h2>${esc(c.title)}</h2>${c.questionEn ? `<p class="q-en" lang="en">${esc(c.questionEn)}</p>` : ''}
      <textarea id="ans" rows="5" placeholder="Nói to hoặc gõ ý chính của bạn ở đây (không bắt buộc)" style="width:100%;font:inherit;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--text)"></textarea>
      <button class="btn" id="rev">Xem đáp án mẫu</button>
      <div id="back" hidden>${c.html}</div>
      <div class="grades" id="gr" hidden><p class="meta" style="grid-column:1/-1">Bạn trả lời được đến mức nào?</p>
        ${['Chưa nhớ', 'Thiếu ý', 'Khá ổn', 'Rất tốt'].map((t, n) => `<button class="btn" data-m="${n}">${n + 1}. ${t}</button>`).join('')}</div></div></div>`;
    el.querySelector('#rev').onclick = reveal;
    el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => mark(+b.dataset.m)));
  }
  function reveal() { if (shown) return; shown = true; el.querySelector('#back').hidden = false; el.querySelector('#gr').hidden = false; el.querySelector('#rev').hidden = true; el.querySelector('#ans').readOnly = true; }
  async function mark(m) {
    if (!shown) return;
    marks.push({ id: picked[i].id, title: picked[i].title, m });
    await api.grade('card', picked[i].id, m); i++; show();
  }
  async function finish() {
    clearInterval(tick);
    for (let k = i; k < picked.length; k++) marks.push({ id: picked[k].id, title: picked[k].title, m: 0, skipped: true });
    const avg = marks.reduce((a, b) => a + b.m, 0) / marks.length;
    const h = (await store.get('mock')) ?? []; h.push({ at: Date.now(), avg, secs: Math.min(TOTAL, Math.floor((Date.now() - t0) / 1000)) }); await store.put('mock', h.slice(-20));
    const weak = marks.filter((x) => x.m <= 1);
    el.innerHTML = `<div class="stage"><div class="flash"><div class="meta">Kết quả · ${mmss(Math.min(TOTAL, Math.floor((Date.now() - t0) / 1000)))} đã dùng</div>
      <h2>${avg.toFixed(1)}/3 điểm tự chấm</h2>
      <div class="opts">${marks.map((x) => `<a class="btn" href="#/learn/${x.id}">${['Chưa nhớ', 'Thiếu ý', 'Khá ổn', 'Rất tốt'][x.m]}${x.skipped ? ' (chưa làm)' : ''} · ${esc(stripTags(x.title))}</a>`).join('')}</div>
      <p>${weak.length ? `${weak.length} câu cần ôn lại; chúng sẽ quay lại trong phần Ôn tập sớm hơn.` : 'Không có câu yếu nào.'}</p>
      <div class="toolbar"><a class="btn" href="#/mock" id="again">Thi lượt khác</a><a class="btn ghost" href="#/quiz">Làm quiz</a></div></div></div>`;
    el.querySelector('#again').onclick = (e) => { e.preventDefault(); mock(el, [], api); };
  }
  const key = (e) => {
    if (!el.querySelector('#rev') && !el.querySelector('#gr')) return removeEventListener('keydown', key);
    if (e.target.tagName === 'TEXTAREA' && !(e.ctrlKey || e.metaKey)) return;
    if (e.code === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); reveal(); }
    else if (shown && /^[1-4]$/.test(e.key)) mark(+e.key - 1);
  };
  addEventListener('keydown', key);
  addEventListener('hashchange', () => removeEventListener('keydown', key), { once: true });
  show();
}
