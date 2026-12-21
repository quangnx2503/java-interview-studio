import { esc, speak } from './util.js';
import { mountPlayer } from '../anim/player.js';
let player, cleanup;
export async function learn(el, [id], api) {
  player?.destroy(); player = null; cleanup?.(); cleanup = null;
  const [chapters, cards, sceneIndex] = await Promise.all([
    api.getChapters(), api.getCards(),
    fetch('content/scenes/index.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
  ]);
  const card = cards.find((c) => c.id === id) ?? cards[0];
  const idx = cards.indexOf(card);
  const ch = chapters.find((c) => c.id === card.chapter);
  const hit = sceneIndex.find((s) => s.cardIds?.includes(card.id));
  const nav = chapters.map((c) => {
    const cs = cards.filter((x) => x.chapter === c.id); if (!cs.length) return '';
    return `<details ${c.id === card.chapter ? 'open' : ''}><summary>${esc(c.title)}</summary>${cs.map((x) => `<a href="#/learn/${x.id}" ${x.id === card.id ? 'aria-current="page"' : ''}>${esc(x.title)}</a>`).join('')}</details>`;
  }).join('');
  const prev = cards[idx - 1], next = cards[idx + 1];
  const wide = matchMedia('(min-width:1480px)');
  const docked = localStorage.getItem('tocDocked') !== '0';
  el.innerHTML = `<div class="learn-bar"><button class="btn small ghost" id="toc-btn" aria-expanded="false" aria-controls="toc">☰ Mục lục</button><span class="crumb">${esc(ch.title)}</span></div>
  <div class="toc-backdrop" id="toc-bd" hidden></div>
  <div class="learn-wrap ${hit ? 'has-scene' : ''} ${docked ? 'docked' : ''}" id="wrap">
  <aside class="side" id="toc" aria-label="Mục lục" aria-hidden="true" inert>${nav}</aside>
  <article class="article ${localStorage.getItem('hideAnswers') ? 'hide-answers' : ''}" id="art">
    <h1>${esc(card.title)}</h1>
    <div class="toolbar">
      ${card.answerEn ? '<button class="btn small" id="say">Nghe đáp án</button><button class="btn small ghost" id="slow">Nghe chậm</button><button class="btn small ghost" id="hide">Che đáp án để tự trả lời</button>' : ''}
    </div>
    ${ch.introHtml && idx === cards.findIndex((c) => c.chapter === ch.id) ? `<div>${ch.introHtml}</div>` : ''}
    ${card.html}
    <nav class="pager">${prev ? `<a href="#/learn/${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#/learn/${next.id}">${esc(next.title)} →</a>` : ''}</nav>
  </article>
  ${hit ? `<aside class="lesson-col" aria-label="Hoạt hình minh hoạ"><div class="slot"></div><a class="btn small ghost" href="#/lab/${hit.id}">Mở toàn trang</a></aside>` : ''}
  </div>`;

  // Table of contents: docked column on wide screens (collapsible, remembered); otherwise a drawer
  // opened by click or by hovering the button.
  const wrap = el.querySelector('#wrap'), toc = el.querySelector('#toc'), btn = el.querySelector('#toc-btn'), bd = el.querySelector('#toc-bd');
  const canHover = matchMedia('(hover:hover)').matches;
  let pinned = false, leaveTimer;
  const isDocked = () => wide.matches && wrap.classList.contains('docked');
  const setDrawer = (open) => {
    toc.classList.toggle('open', open); bd.hidden = !open || !pinned;
    btn.setAttribute('aria-expanded', String(open)); toc.setAttribute('aria-hidden', String(!open)); toc.inert = !open;
    if (open) { const cur = toc.querySelector('[aria-current]'); if (cur) toc.scrollTop = Math.max(0, cur.offsetTop - toc.clientHeight / 2); }
    else if (document.activeElement && toc.contains(document.activeElement)) btn.focus();
  };
  const sync = () => {
    if (isDocked()) { toc.classList.remove('open'); bd.hidden = true; toc.removeAttribute('aria-hidden'); toc.inert = false; btn.setAttribute('aria-expanded', 'true'); const cur = toc.querySelector('[aria-current]'); if (cur) toc.scrollTop = Math.max(0, cur.offsetTop - toc.clientHeight / 2); }
    else setDrawer(false);
  };
  btn.addEventListener('click', () => {
    clearTimeout(leaveTimer);
    if (wide.matches) { wrap.classList.toggle('docked'); localStorage.setItem('tocDocked', wrap.classList.contains('docked') ? '1' : '0'); pinned = false; sync(); return; }
    if (toc.classList.contains('open') && pinned) { pinned = false; setDrawer(false); } else { pinned = true; setDrawer(true); }
  });
  if (canHover) {
    btn.addEventListener('mouseenter', () => { if (isDocked()) return; clearTimeout(leaveTimer); if (!toc.classList.contains('open')) { pinned = false; setDrawer(true); } });
    const leave = () => { if (isDocked() || pinned) return; clearTimeout(leaveTimer); leaveTimer = setTimeout(() => setDrawer(false), 350); };
    btn.addEventListener('mouseleave', leave); toc.addEventListener('mouseleave', leave);
    toc.addEventListener('mouseenter', () => clearTimeout(leaveTimer));
  }
  bd.addEventListener('click', () => { pinned = false; setDrawer(false); });
  toc.addEventListener('click', (e) => { if (e.target.closest('a') && !isDocked()) { pinned = false; setDrawer(false); } });
  const onKey = (e) => { if (e.key === 'Escape' && toc.classList.contains('open')) { pinned = false; setDrawer(false); } };
  addEventListener('keydown', onKey); wide.addEventListener('change', sync);
  cleanup = () => { removeEventListener('keydown', onKey); wide.removeEventListener('change', sync); clearTimeout(leaveTimer); };
  sync();

  const art = el.querySelector('#art');
  el.querySelector('#say')?.addEventListener('click', () => speak(card.answerEn));
  el.querySelector('#slow')?.addEventListener('click', () => speak(card.answerEn, 0.7));
  el.querySelector('#hide')?.addEventListener('click', () => {
    art.classList.toggle('hide-answers'); art.classList.contains('hide-answers') ? localStorage.setItem('hideAnswers', '1') : localStorage.removeItem('hideAnswers');
  });
  art.addEventListener('click', (e) => { if (e.target.closest('.answer') && art.classList.contains('hide-answers')) e.target.closest('.answer').style.filter = 'none'; });
  document.title = `${card.title} · Java Interview Studio`;
  if (hit) {
    const scene = await fetch(`content/scenes/${hit.id}.json`).then((r) => r.json());
    player = mountPlayer(el.querySelector('.lesson-col .slot'), scene, { lang: localStorage.getItem('lang') || 'vi', onLang: (l) => localStorage.setItem('lang', l) });
  }
}
