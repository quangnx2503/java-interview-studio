import { mountPlayer } from '../anim/player.js';
import { esc } from './util.js';
const load = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(p); return r.json(); });
let current;
export async function lab(el, [id], api) {
  current?.destroy(); current = null;
  const index = await load('content/scenes/index.json');
  const lang = localStorage.getItem('lang') || 'vi';
  const t = (x) => (typeof x === 'object' ? x[lang] ?? x.vi : x);
  if (!id) {
    el.innerHTML = `<section class="hero"><h1 data-reveal>Xem nó chạy.</h1><p data-reveal>Mỗi chủ đề khó có một hoạt hình từng bước. Bấm qua, phát lại, và tự giải thích bằng lời của mình.</p></section>
      <section class="band alt"><div class="wrap grid">${index.map((s) => `<a class="tile scene-tile" data-reveal href="#/lab/${s.id}"><div class="meta-row"><span class="chip">${esc(s.level)}</span><span class="chip">${s.steps} bước</span></div><h3>${esc(t(s.title))}</h3><p>${s.minutes} phút</p></a>`).join('')}</div></section>`;
    return;
  }
  const scene = await load(`content/scenes/${id}.json`);
  const cards = await api.getCards();
  const related = (scene.cardIds ?? []).map((cid) => cards.find((c) => c.id === cid)).filter(Boolean);
  el.innerHTML = `<div class="wrap lesson-page"><div class="crumb"><a href="#/lab">Hoạt hình</a> / ${esc(scene.level)}</div><h1>${esc(t(scene.title))}</h1><div id="player"></div>
    ${related.length ? `<h2 class="rel-h">Đọc thêm</h2><div class="grid">${related.map((c) => `<a class="tile" href="#/learn/${c.id}"><h3>${esc(c.title)}</h3></a>`).join('')}</div>` : ''}</div>`;
  current = mountPlayer(el.querySelector('#player'), scene, { lang, onLang: (l) => localStorage.setItem('lang', l) });
  document.title = `${t(scene.title)} · Java Interview Studio`;
}
