import { esc, speak } from './util.js';
const LABELS = ['Quên', 'Khó', 'Tốt', 'Dễ'];
export async function english(el, [mode = 'cards'], api) {
  const kws = await api.getKeywords();
  const tabs = `<div class="tabs">${[['cards', 'Thẻ từ khoá'], ['listen', 'Nghe và chọn'], ['table', 'Bảng từ khoá']].map(([m, t]) => `<a href="#/english/${m}" ${m === mode ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
  const shell = (inner) => (el.innerHTML = `<div class="stage" style="align-items:start"><div style="width:min(100%,760px)"><h1 style="text-align:center;font-size:clamp(32px,5vw,56px);margin-bottom:8px">Tiếng Anh kỹ thuật</h1><p class="lede" style="margin:0 auto 24px;text-align:center">Những từ nói sai sẽ đổi nghĩa câu trả lời. Nghe, nói to, lặp lại mỗi ngày.</p>${tabs}${inner}</div></div>`);
  const items = kws.map((k, i) => ({ ...k, id: String(i) }));
  if (mode === 'table') {
    return shell(`<div class="table-wrap"><table><thead><tr><th>Hay nói sai</th><th>Nói đúng</th><th>Câu mẫu</th><th></th></tr></thead><tbody>${items.map((k) => `<tr><td>${esc(k.said)}</td><td><strong>${esc(k.right)}</strong></td><td lang="en">${esc(k.example)}</td><td><button class="btn small ghost" data-say="${k.id}">Nghe</button></td></tr>`).join('')}</tbody></table></div>`) ?? el.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => speak(items[b.dataset.say].example)));
  }
  if (mode === 'listen') {
    let score = 0, n = 0;
    const next = () => {
      const target = items[Math.floor(Math.random() * items.length)];
      const opts = [target, ...items.filter((x) => x !== target && x.right !== target.right).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5);
      shell(`<div class="flash"><div class="meta">Điểm ${score}/${n}</div><h2>Bạn nghe thấy từ nào?</h2><div><button class="btn" id="play">Nghe câu</button> <button class="btn ghost" id="slow">Nghe chậm</button></div>
        <div class="opts">${opts.map((o) => `<button class="btn" data-r="${esc(o.right)}">${esc(o.right)}</button>`).join('')}</div><div id="fb" class="toast" aria-live="polite"></div></div>`);
      const play = (r) => speak(target.example, r);
      el.querySelector('#play').onclick = () => play(0.95); el.querySelector('#slow').onclick = () => play(0.7); play(0.95);
      el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => {
        const ok = b.dataset.r === target.right; n++; score += ok ? 1 : 0; b.classList.add(ok ? 'ok' : 'no');
        el.querySelector('#fb').innerHTML = `${ok ? 'Đúng.' : `Đáp án: <strong>${esc(target.right)}</strong>.`} <span lang="en">${esc(target.example)}</span> <button class="btn small" id="nx">Câu tiếp</button>`;
        el.querySelectorAll('[data-r]').forEach((x) => (x.disabled = true)); el.querySelector('#nx').onclick = next;
      }));
    };
    return next();
  }
  const { queue } = await api.queue('kw', items, 8);
  let i = 0;
  const draw = () => {
    if (i >= queue.length) return shell('<div class="flash"><h2>Xong lượt hôm nay.</h2><p>Thử chế độ Nghe và chọn.</p><a class="btn" href="#/english/listen">Nghe và chọn</a></div>');
    const k = queue[i];
    shell(`<div class="flash"><div class="meta">Thẻ ${i + 1}/${queue.length}</div><h2>Đừng nói “${esc(k.said)}”</h2><div id="b" hidden><div class="pair"><div><div class="meta">Hay nói sai</div><div class="bad">${esc(k.said)}</div></div><div><div class="meta">Nói đúng</div><div class="good">${esc(k.right)}</div></div></div>${k.hint ? `<p class="meta">${esc(k.hint)}</p>` : ''}<p lang="en" style="font-size:20px">${esc(k.example)}</p></div>
      <button class="btn" id="s">Hiện đáp án và nghe</button><div class="grades" id="g" hidden>${LABELS.map((t, n) => `<button class="btn" data-g="${n}">${n + 1}. ${t}</button>`).join('')}</div></div>`);
    el.querySelector('#s').onclick = () => { el.querySelector('#b').hidden = false; el.querySelector('#g').hidden = false; el.querySelector('#s').hidden = true; speak(k.example); };
    el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = async () => { await api.grade('kw', k.id, +b.dataset.g); i++; draw(); }));
  };
  draw();
}
