import { esc, speak } from './util.js';
import { mountPlayer } from '../anim/player.js';
let player;
export async function learn(el, [id], api) {
  player?.destroy(); player = null;
  const [chapters, cards] = await Promise.all([api.getChapters(), api.getCards()]);
  const card = cards.find((c) => c.id === id) ?? cards[0];
  const idx = cards.indexOf(card);
  const ch = chapters.find((c) => c.id === card.chapter);
  const nav = chapters.map((c) => {
    const cs = cards.filter((x) => x.chapter === c.id); if (!cs.length) return '';
    return `<details ${c.id === card.chapter ? 'open' : ''}><summary>${esc(c.title)}</summary>${cs.map((x) => `<a href="#/learn/${x.id}" ${x.id === card.id ? 'aria-current="page"' : ''}>${esc(x.title)}</a>`).join('')}</details>`;
  }).join('');
  const prev = cards[idx - 1], next = cards[idx + 1];
  el.innerHTML = `<div class="learn"><aside class="side" aria-label="Mục lục">${nav}</aside>
  <article class="article ${localStorage.getItem('hideAnswers') ? 'hide-answers' : ''}" id="art">
    <div class="crumb">${esc(ch.title)}</div><h1>${esc(card.title)}</h1>
    <div class="toolbar">
      ${card.answerEn ? '<button class="btn small" id="say">Nghe đáp án</button><button class="btn small ghost" id="slow">Nghe chậm</button><button class="btn small ghost" id="hide">Che đáp án để tự trả lời</button>' : ''}
    </div>
    <div id="scene"></div>
    ${ch.introHtml && idx === cards.findIndex((c) => c.chapter === ch.id) ? `<div>${ch.introHtml}</div>` : ''}
    ${card.html}
    <nav class="pager">${prev ? `<a href="#/learn/${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#/learn/${next.id}">${esc(next.title)} →</a>` : ''}</nav>
  </article></div>`;
  const art = el.querySelector('#art');
  el.querySelector('#say')?.addEventListener('click', () => speak(card.answerEn));
  el.querySelector('#slow')?.addEventListener('click', () => speak(card.answerEn, 0.7));
  el.querySelector('#hide')?.addEventListener('click', () => {
    art.classList.toggle('hide-answers'); art.classList.contains('hide-answers') ? localStorage.setItem('hideAnswers', '1') : localStorage.removeItem('hideAnswers');
  });
  art.addEventListener('click', (e) => { if (e.target.closest('.answer') && art.classList.contains('hide-answers')) e.target.closest('.answer').style.filter = 'none'; });
  const sceneIndex = await fetch('content/scenes/index.json').then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const hit = sceneIndex.find((s) => s.cardIds?.includes(card.id));
  if (hit) {
    const scene = await fetch(`content/scenes/${hit.id}.json`).then((r) => r.json());
    const host = el.querySelector('#scene'); host.className = 'scene-embed';
    host.innerHTML = '<h2>Hoạt hình minh hoạ</h2><div class="slot"></div><a class="btn small ghost" href="#/lab/' + hit.id + '">Mở toàn trang</a>';
    player = mountPlayer(host.querySelector('.slot'), scene, { lang: localStorage.getItem('lang') || 'vi', onLang: (l) => localStorage.setItem('lang', l) });
  }
  document.title = `${card.title} · Java Interview Studio`;
}
