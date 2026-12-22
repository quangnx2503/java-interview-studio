import { esc, speak, stripTags } from './util.js';
const LABELS = [['Quên', 'lại sau 10 phút'], ['Khó', ''], ['Tốt', ''], ['Dễ', '']];
// follow-ups are plain text with `code` spans
const md = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

export async function review(el, [mode], api) {
  const deep = mode === 'deep';
  const all = await api.getCards();
  const items = deep
    ? all.flatMap((c) => c.followUps.map((f, n) => ({ id: `${c.id}#${n}`, card: c, q: f.q, a: f.a, vi: f.vi, sc: f.scenario ? c.scenario?.qVi ?? '' : null })))
    : all.filter((c) => c.answerEn);
  const { queue } = await api.queue(deep ? 'deep' : 'card', items, 10);
  const tabs = `<nav class="mode-tabs" aria-label="Chế độ ôn tập"><a href="#/review" ${deep ? '' : 'aria-current="page"'}>Thẻ</a><a href="#/review/deep" ${deep ? 'aria-current="page"' : ''}>Đào sâu <small>${items.length} câu</small></a></nav>`;
  let i = 0, shown = false;
  const done = () => { el.innerHTML = `<div class="stage">${tabs}<div class="flash"><h2>Xong phần hôm nay.</h2><p>Quay lại sau khi có thẻ đến hạn, hoặc đọc thêm bài mới.</p><a class="btn" href="#/learn">Đọc tiếp</a> <a class="btn ghost" href="#/review/${deep ? '' : 'deep'}">${deep ? 'Ôn thẻ' : 'Ôn câu đào sâu'}</a></div></div>`; };
  const draw = () => {
    if (i >= queue.length) return done();
    const c = queue[i];
    const head = deep
      ? `<div class="meta">Câu ${i + 1}/${queue.length} · ${c.sc != null ? 'Tình huống thực tế · ' : ''}Thẻ: ${esc(c.card.title)} · Space hiện đáp án, 1-4 chấm điểm</div><h2 lang="en"${c.sc != null ? ' class="sc-h"' : ''}>${md(c.q)}</h2>${c.sc ? `<p class="q-en sc-vi" lang="vi">${md(c.sc)}</p>` : ''}<div id="back" hidden><div class="answer" lang="en">${md(c.a)}</div>${c.vi ? `<p class="answer-vi" lang="vi">${md(c.vi)}</p>` : ''}<p><a class="btn small ghost" href="#/learn/${c.card.id}">Mở thẻ gốc</a></p></div>`
      : `<div class="meta">Thẻ ${i + 1}/${queue.length} · Phím Space hiện đáp án, 1-4 chấm điểm</div><h2>${esc(c.title)}</h2>${c.questionEn ? `<p class="q-en" lang="en">${esc(c.questionEn)}</p>` : ''}<div id="back" hidden>${c.html}</div>`;
    el.innerHTML = `<div class="stage">${tabs}<div class="flash" id="fl">${head}
      <button class="btn" id="show">Hiện đáp án</button>
      <div class="grades" id="gr" hidden>${LABELS.map(([t, s], n) => `<button class="btn" data-g="${n}">${n + 1}. ${t}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div></div></div>`;
    shown = false;
    el.querySelector('#show').onclick = reveal;
    el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => rate(+b.dataset.g)));
  };
  function reveal() {
    if (shown) return; shown = true;
    el.querySelector('#back').hidden = false; el.querySelector('#gr').hidden = false; el.querySelector('#show').hidden = true;
    const c = queue[i]; speak(deep ? stripTags(md(c.a)) : c.answerEn);
  }
  async function rate(g) { if (!shown) return; await api.grade(deep ? 'deep' : 'card', queue[i].id, g); i++; draw(); }
  const key = (e) => {
    if (!el.querySelector('.flash')) return removeEventListener('keydown', key);
    if (e.code === 'Space') { e.preventDefault(); reveal(); }
    else if (/^[1-4]$/.test(e.key)) rate(+e.key - 1);
  };
  addEventListener('hashchange', () => removeEventListener('keydown', key), { once: true });
  addEventListener('keydown', key);
  draw();
}
