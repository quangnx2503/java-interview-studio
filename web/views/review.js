import { esc, speak, stripTags } from './util.js';
const LABELS = [['Quên', 'lại sau 10 phút'], ['Khó', ''], ['Tốt', ''], ['Dễ', '']];
export async function review(el, _a, api) {
  const cards = (await api.getCards()).filter((c) => c.answerEn);
  const { queue } = await api.queue('card', cards, 10);
  let i = 0, shown = false;
  const done = () => { el.innerHTML = `<div class="stage"><div class="flash"><h2>Xong phần hôm nay.</h2><p>Quay lại sau khi có thẻ đến hạn, hoặc đọc thêm bài mới.</p><a class="btn" href="#/learn">Đọc tiếp</a></div></div>`; };
  const draw = () => {
    if (i >= queue.length) return done();
    const c = queue[i];
    el.innerHTML = `<div class="stage"><div class="flash" id="fl"><div class="meta">Thẻ ${i + 1}/${queue.length} · Phím Space hiện đáp án, 1-4 chấm điểm</div>
      <h2>${esc(c.title)}</h2>
      <div id="back" hidden>${c.html}</div>
      <button class="btn" id="show">Hiện đáp án</button>
      <div class="grades" id="gr" hidden>${LABELS.map(([t, s], n) => `<button class="btn" data-g="${n}">${n + 1}. ${t}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div></div></div>`;
    shown = false;
    el.querySelector('#show').onclick = reveal;
    el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => rate(+b.dataset.g)));
  };
  function reveal() {
    if (shown) return; shown = true;
    el.querySelector('#back').hidden = false; el.querySelector('#gr').hidden = false; el.querySelector('#show').hidden = true;
    speak(queue[i].answerEn);
  }
  async function rate(g) { if (!shown) return; await api.grade('card', queue[i].id, g); i++; draw(); }
  const key = (e) => {
    if (!el.querySelector('#fl')) return removeEventListener('keydown', key);
    if (e.code === 'Space') { e.preventDefault(); reveal(); }
    else if (/^[1-4]$/.test(e.key)) rate(+e.key - 1);
  };
  addEventListener('hashchange', () => removeEventListener('keydown', key), { once: true });
  addEventListener('keydown', key);
  draw();
}
