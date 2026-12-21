import { esc } from './util.js';
const PRIORITY = [
  ['kafka', 'Kafka', 'Partition, consumer group, offset, replay. Khác SQS ở đâu.'],
  ['spring-transactional', '@Transactional', 'Vì sao gọi nội bộ không có transaction và cách sửa đúng.'],
  ['saga-va-outbox', 'Saga và outbox', 'Compensating action và ghi event cùng transaction.'],
];
export async function home(el, _a, api) {
  const [chapters, cards, st, items, checked] = await Promise.all([api.getChapters(), api.getCards(), api.stats(), api.getChecklistItems(), api.getChecked()]);
  const withAnswer = cards.filter((c) => c.answerEn);
  const q = await api.queue('card', withAnswer);
  const seen = await api.states('card');
  const per = chapters.map((c) => {
    const cs = cards.filter((x) => x.chapter === c.id);
    return { ...c, done: cs.filter((x) => seen[`card:${x.id}`]).length, total: cs.length };
  }).filter((c) => c.total);
  const ids = new Set(cards.map((c) => c.id));
  const scenes = await fetch('content/scenes/index.json').then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const lang = localStorage.getItem('lang') || 'vi'; const tt = (x) => (typeof x === 'object' ? x[lang] ?? x.vi : x);
  el.innerHTML = `
  <section class="hero">
    <h1 data-reveal>Ôn phỏng vấn Senior Java Backend.</h1>
    <p data-reveal>${cards.length} câu hỏi, đáp án mẫu tiếng Anh, thẻ ôn lặp ngắt quãng và luyện từ khoá. Mỗi ngày một ít.</p>
    <div class="row" data-reveal><a class="btn" href="#/review">Ôn ${q.queue.length} thẻ hôm nay</a><a class="btn ghost" href="#/learn">Đọc từ đầu</a></div>
  </section>
  <section class="band alt"><div class="wrap grid">
    <div class="tile" data-reveal><div class="stat">${st.streak}</div><h3>Ngày liên tiếp</h3><p>${st.today} thẻ đã ôn hôm nay, ${st.total} tổng cộng.</p></div>
    <div class="tile" data-reveal><div class="stat">${q.due}</div><h3>Thẻ đến hạn</h3><p>${q.fresh} thẻ mới sẵn sàng.</p></div>
    <div class="tile" data-reveal><div class="stat">${seen && Object.keys(seen).filter((k) => k.startsWith('card:')).length}/${withAnswer.length}</div><h3>Đã gặp</h3><p>Chỉ tính thẻ có đáp án mẫu.</p></div>
  </div></section>
  <section class="band"><div class="wrap">
    <h2 data-reveal>Ba chủ đề cần ôn kỹ</h2><p class="lede" data-reveal>Những phần dễ mất điểm nhất.</p>
    <div class="grid">${PRIORITY.filter(([id]) => ids.has(id)).map(([id, t, d], i) => `<a class="tile" data-reveal href="#/learn/${id}"><h3>${t}</h3><p>${d}</p></a>`).join('')}</div>
  </div></section>
  ${scenes.length ? `<section class="band alt"><div class="wrap"><h2 data-reveal>Xem nó chạy</h2><p class="lede" data-reveal>${scenes.length} hoạt hình từng bước cho những chủ đề dễ nhầm nhất.</p>
    <div class="grid">${scenes.map((x) => `<a class="tile scene-tile" data-reveal href="#/lab/${x.id}"><div class="meta-row"><span class="chip">${esc(x.level)}</span><span class="chip">${x.steps} bước</span></div><h3>${esc(tt(x.title))}</h3><p>${x.minutes} phút</p></a>`).join('')}</div></div></section>` : ''}
  <section class="band"><div class="wrap">
    <h2 data-reveal>Tiến độ theo chương</h2><br>
    <div class="chapters">${per.map((c) => `<a data-reveal href="#/learn/${cards.find((x) => x.chapter === c.id).id}"><div class="tile"><h3>${esc(c.title)}</h3><p>${c.done}/${c.total} thẻ đã gặp</p><div class="bar"><i style="--p:${c.done / c.total}"></i></div></div></a>`).join('')}</div>
  </div></section>
  ${items.length ? `<section class="band alt"><div class="narrow"><h2 data-reveal>Việc cần làm</h2><br><div id="chk">${items.map((i) => `<label class="check"><input type="checkbox" data-id="${i.id}" ${checked[i.id] ? 'checked' : ''}><span>${esc(i.text)}</span></label>`).join('')}</div></div></section>` : ''}`;
  el.querySelector('#chk')?.addEventListener('change', (e) => api.setChecked(e.target.dataset.id, e.target.checked));
}
