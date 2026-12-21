// Data-driven lesson player: renders a scene (actors, links, steps) as an animated SVG explainer.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n); return n;
};
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const h = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const md = (s) => h(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
const plain = (s) => String(s ?? '').replace(/[`*]/g, '');

export function mountPlayer(host, scene, { lang = 'vi', onLang } = {}) {
  const t = (x) => (x && typeof x === 'object' ? x[lang] ?? x.vi ?? x.en : x ?? '');
  const [W, H] = scene.viewBox ?? [920, 440];
  const actors = new Map(); scene.actors.forEach((a) => actors.set(a.id, a));
  const links = new Map((scene.links ?? []).map((l) => [l.id, l]));
  let step = 0, playing = false, timers = [], raf = [], autoTimer = null, speed = 1;

  host.innerHTML = `
  <div class="lesson" data-scene="${h(scene.id)}">
    <div class="lesson-main">
      <div class="lesson-stage">
        <div class="lesson-bar">
          <span class="chip">${h(scene.minutes)} phút</span><span class="chip">${h(scene.level ?? '')}</span><span class="chip" data-count></span>
          <span class="grow"></span>
          <button class="icon-btn" data-act="lang" aria-label="Đổi ngôn ngữ chú thích">${lang.toUpperCase()}</button>
          <button class="icon-btn" data-act="replay" title="Phát lại (R)" aria-label="Phát lại bước này">↻</button>
          <button class="icon-btn" data-act="play" title="Tự chạy (Space)" aria-label="Tự chạy các bước" aria-pressed="false">▶</button>
        </div>
        <p class="swipe-hint" data-hint>${lang === 'en' ? '← Swipe sideways to see the whole scene →' : '← Vuốt ngang để xem hết hoạt hình →'}</p>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(t(scene.title))}" class="lesson-svg"></svg>
      </div>
      <aside class="lesson-panel" aria-live="polite">
        <div class="step-head"><span class="chip tag" data-tag></span><span class="step-no" data-no></span></div>
        <h2 data-title></h2><div class="step-body" data-body></div>
        <div class="key" data-keywrap><div class="key-t">Ý chính</div><div data-key></div></div>
        <div class="step-nav"><button class="btn small ghost" data-act="back">Quay lại</button><button class="btn small" data-act="next"></button></div>
        <div class="kbd">← → bước · Space tự chạy · R phát lại</div>
      </aside>
    </div>
    <ol class="rail" aria-label="Các bước"></ol>
  </div>`;
  const svg = host.querySelector('svg');
  const stageEl = host.querySelector('.lesson-stage');
  // After the user changes step, bring the whole lesson back into view if it was scrolled partly off-screen.
  const lessonEl = host.querySelector('.lesson');
  host.addEventListener('click', (e) => {
    if (!e.target.closest('[data-act=next],[data-act=back],[data-act=replay],.rail button')) return;
    requestAnimationFrame(() => {
      const r = lessonEl.getBoundingClientRect();
      if (r.top < 52 || r.bottom > innerHeight) lessonEl.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    });
  });
  stageEl?.addEventListener('scroll', () => host.querySelector('[data-hint]')?.remove(), { once: true, passive: true });
  const defs = el('defs', {}, svg);
  const grid = el('pattern', { id: `g-${scene.id}`, width: 28, height: 28, patternUnits: 'userSpaceOnUse' }, defs);
  el('path', { d: 'M28 0H0V28', fill: 'none', class: 'grid-line' }, grid);
  el('rect', { width: W, height: H, fill: `url(#g-${scene.id})` }, svg);
  const linkLayer = el('g', {}, svg), actorLayer = el('g', {}, svg), packetLayer = el('g', {}, svg);

  // ---- geometry
  const box = (a, pos) => ({ x: pos[0], y: pos[1], w: a.w ?? 150, h: a.h ?? 70 });
  const anchor = (a, pos, toward) => {
    const b = box(a, pos), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const dx = toward[0] - cx, dy = toward[1] - cy; if (!dx && !dy) return [cx, cy];
    const k = Math.min((b.w / 2 + 6) / Math.abs(dx || 1e-9), (b.h / 2 + 6) / Math.abs(dy || 1e-9));
    return [cx + dx * k, cy + dy * k];
  };
  const center = (a, pos) => [pos[0] + (a.w ?? 150) / 2, pos[1] + (a.h ?? 70) / 2];
  function linkPath(l, st) {
    const A = actors.get(l.from), B = actors.get(l.to), pa = st.pos(A.id), pb = st.pos(B.id);
    if (l.from === l.to) { const [cx, cy] = center(A, pa), w = (A.w ?? 150) / 2; return `M${cx - 28} ${pa[1] - 4} C${cx - 60} ${pa[1] - 70} ${cx + 60} ${pa[1] - 70} ${cx + 28} ${pa[1] - 4}`; }
    const ca = center(A, pa), cb = center(B, pb);
    const p1 = anchor(A, pa, cb), p2 = anchor(B, pb, ca);
    if (!l.bend) return `M${p1[0]} ${p1[1]} L${p2[0]} ${p2[1]}`;
    const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2, dx = p2[0] - p1[0], dy = p2[1] - p1[1], n = Math.hypot(dx, dy) || 1;
    return `M${p1[0]} ${p1[1]} Q${mx - (dy / n) * l.bend} ${my + (dx / n) * l.bend} ${p2[0]} ${p2[1]}`;
  }

  // ---- state for step i (cumulative, recomputed from scratch)
  function stateAt(i) {
    const s = new Map();
    for (const a of actors.values()) s.set(a.id, { show: !a.hidden, tone: a.tone ?? 'neutral', label: a.label, sub: a.sub, at: a.at });
    for (const l of links.values()) s.set(l.id, { show: !l.hidden, tone: l.tone ?? 'neutral', label: l.label });
    const timed = [];
    for (let n = 0; n <= i; n++) for (const op of scene.steps[n].set ?? []) {
      const o = { ...op }; if (n === i && o.delay) { timed.push(o); continue; }
      const cur = s.get(o.id); if (!cur) continue;
      if ('show' in o) cur.show = o.show; if (o.tone) cur.tone = o.tone; if ('label' in o) cur.label = o.label; if ('sub' in o) cur.sub = o.sub; if (o.at) cur.at = o.at;
    }
    return { map: s, timed, pos: (id) => s.get(id).at };
  }

  // ---- DOM nodes
  const nodes = new Map();
  for (const a of scene.actors) {
    const g = el('g', { class: `actor kind-${a.kind ?? 'box'}`, 'data-id': a.id }, actorLayer);
    const w = a.w ?? 150, hh = a.h ?? 70, kind = a.kind ?? 'box';
    if (kind === 'box' || kind === 'queue' || kind === 'cell') {
      el('rect', { class: 'slab', x: 0, y: 7, width: w, height: hh, rx: kind === 'cell' ? 8 : 16 }, g);
      el('rect', { class: 'face', x: 0, y: 0, width: w, height: hh, rx: kind === 'cell' ? 8 : 16 }, g);
    } else if (kind === 'db') {
      el('path', { class: 'slab', d: `M0 ${14 + 7}v${hh - 28}a${w / 2} 14 0 0 0 ${w} 0v${-(hh - 28)}`, transform: 'translate(0 0)' }, g);
      el('path', { class: 'face', d: `M0 14v${hh - 28}a${w / 2} 14 0 0 0 ${w} 0v${-(hh - 28)}a${w / 2} 14 0 0 0 ${-w} 0z` }, g);
      el('ellipse', { class: 'face top', cx: w / 2, cy: 14, rx: w / 2, ry: 14 }, g);
    } else if (kind === 'pill') {
      el('rect', { class: 'face', x: 0, y: 0, width: w, height: hh, rx: hh / 2 }, g);
    }
    const lab = el('text', { class: 'lab', x: w / 2, y: a.sub ? hh / 2 - 5 : hh / 2 + 6, 'text-anchor': 'middle' }, g);
    const sub = el('text', { class: 'sub', x: w / 2, y: hh / 2 + 16, 'text-anchor': 'middle' }, g);
    nodes.set(a.id, { g, lab, sub });
  }
  for (const l of links.values()) {
    const g = el('g', { class: 'link', 'data-id': l.id }, linkLayer);
    const p = el('path', { class: 'line', 'marker-end': '' }, g);
    const tx = el('text', { class: 'ltxt', 'text-anchor': 'middle' }, g);
    nodes.set(l.id, { g, p, tx });
  }

  function paint(st) {
    for (const a of scene.actors) {
      const n = nodes.get(a.id), s = st.map.get(a.id);
      n.g.style.transform = `translate(${s.at[0]}px, ${s.at[1]}px) scale(${s.show ? 1 : 0.94})`;
      n.g.style.opacity = s.show ? 1 : 0;
      n.g.dataset.tone = s.tone;
      n.lab.textContent = t(s.label) ?? ''; n.sub.textContent = t(s.sub) ?? '';
    }
    for (const l of links.values()) {
      const n = nodes.get(l.id), s = st.map.get(l.id);
      const vis = s.show && st.map.get(l.from).show && st.map.get(l.to).show;
      const d = linkPath(l, { pos: st.pos, map: st.map });
      n.p.setAttribute('d', d); n.g.dataset.tone = s.tone; n.g.style.opacity = vis ? 1 : 0;
      n.tx.textContent = t(s.label) ?? '';
      const len = n.p.getTotalLength?.() ?? 0;
      if (len) { const pt = n.p.getPointAtLength(len / 2); n.tx.setAttribute('x', pt.x); n.tx.setAttribute('y', pt.y - 10); }
    }
  }

  // ---- packets
  function sendPacket(sp, startMs) {
    const l = links.get(sp.link), n = nodes.get(sp.link);
    const dur = (sp.dur ?? 900) / speed;
    const g = el('g', { class: 'packet', 'data-tone': sp.tone ?? 'accent' }, packetLayer); g.style.opacity = 0;
    const label = t(sp.label) ?? ''; const w = Math.max(30, label.length * 7.2 + 18);
    el('rect', { x: -w / 2, y: -12, width: w, height: 24, rx: 12 }, g);
    const tx = el('text', { y: 4.5, 'text-anchor': 'middle' }, g); tx.textContent = label;
    const path = n.p, len = path.getTotalLength();
    const pos = (u) => { const q = path.getPointAtLength((sp.back ? 1 - u : u) * len); return `translate(${q.x}px, ${q.y}px)`; };
    g.style.transform = pos(0);
    const start = performance.now() + startMs;
    const tick = (now) => {
      const u = Math.min(1, Math.max(0, (now - start) / dur));
      if (now >= start) { g.style.opacity = 1; const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; g.style.transform = pos(e); }
      if (u < 1) raf.push(requestAnimationFrame(tick)); else { g.style.opacity = 0; setTimeout(() => g.remove(), 120); }
    };
    raf.push(requestAnimationFrame(tick));
    return (sp.dur ?? 900) / speed;
  }

  function clearRuns() { timers.forEach(clearTimeout); raf.forEach(cancelAnimationFrame); timers = []; raf = []; packetLayer.replaceChildren(); }

  function show(i, { animate = true } = {}) {
    step = Math.max(0, Math.min(scene.steps.length - 1, i));
    clearRuns();
    const st = stateAt(step), S = scene.steps[step];
    paint(st);
    const run = animate && !reduced();
    // timed state changes and packets for the current step
    if (run) {
      let clock = 0;
      for (const sp of S.send ?? []) { const start = clock + (sp.wait ?? 0); const d = sendPacket(sp, start); if (!sp.par) clock = start + d; }
      for (const o of st.timed) timers.push(setTimeout(() => { applyOp(st, o); paint(st); }, o.delay / speed));
    } else for (const o of st.timed) applyOp(st, o);
    if (!run) paint(st);
    // panel
    const q = (s) => host.querySelector(s);
    q('[data-tag]').textContent = t(S.tag) ?? ''; q('[data-tag]').dataset.kind = (S.tagKind ?? 'idea');
    q('[data-no]').textContent = `Bước ${step + 1}/${scene.steps.length}`;
    q('[data-title]').innerHTML = md(t(S.title)); q('[data-body]').innerHTML = (t(S.body) ?? '').split('\n').map((p) => `<p>${md(p)}</p>`).join('');
    q('[data-keywrap]').hidden = !S.key; q('[data-key]').innerHTML = md(t(S.key));
    q('[data-count]').textContent = `${scene.steps.length} bước`;
    const nx = q('[data-act=next]'); nx.textContent = step === scene.steps.length - 1 ? 'Phát lại từ đầu' : `Tiếp: ${plain(t(scene.steps[step + 1].short ?? scene.steps[step + 1].title))}`;
    q('[data-act=back]').disabled = step === 0;
    host.querySelectorAll('.rail button').forEach((b, k) => { b.setAttribute('aria-current', k === step ? 'step' : 'false'); b.classList.toggle('done', k < step); });
  }
  function applyOp(st, o) {
    const cur = st.map.get(o.id); if (!cur) return;
    if ('show' in o) cur.show = o.show; if (o.tone) cur.tone = o.tone; if ('label' in o) cur.label = o.label; if ('sub' in o) cur.sub = o.sub; if (o.at) cur.at = o.at;
  }

  // ---- rail + controls
  const rail = host.querySelector('.rail');
  scene.steps.forEach((S, k) => {
    const li = document.createElement('li'); const b = document.createElement('button');
    b.type = 'button'; b.textContent = k + 1; b.title = plain(t(S.title)); b.setAttribute('aria-label', `Bước ${k + 1}: ${plain(t(S.title))}`);
    b.onclick = () => { stopAuto(); show(k); }; li.appendChild(b); rail.appendChild(li);
  });
  function stopAuto() { playing = false; clearTimeout(autoTimer); const b = host.querySelector('[data-act=play]'); b.textContent = '▶'; b.setAttribute('aria-pressed', 'false'); }
  function auto() {
    if (!playing) return;
    autoTimer = setTimeout(() => { if (step >= scene.steps.length - 1) return stopAuto(); show(step + 1); auto(); }, 5200 / speed);
  }
  const act = {
    next: () => { stopAuto(); show(step >= scene.steps.length - 1 ? 0 : step + 1); },
    back: () => { stopAuto(); show(step - 1); },
    replay: () => show(step),
    play: () => { if (playing) return stopAuto(); playing = true; const b = host.querySelector('[data-act=play]'); b.textContent = '❚❚'; b.setAttribute('aria-pressed', 'true'); auto(); },
    lang: () => { lang = lang === 'vi' ? 'en' : 'vi'; host.querySelector('[data-act=lang]').textContent = lang.toUpperCase(); rail.querySelectorAll('button').forEach((b, k) => { b.title = plain(t(scene.steps[k].title)); }); show(step, { animate: false }); onLang?.(lang); },
  };
  host.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) act[b.dataset.act](); });
  const onKey = (e) => {
    if (!host.isConnected) return removeEventListener('keydown', onKey);
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); act.next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); act.back(); }
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); act.play(); }
    else if (e.key.toLowerCase() === 'r') act.replay();
  };
  addEventListener('keydown', onKey);
  show(0);
  return { show, destroy() { clearRuns(); stopAuto(); removeEventListener('keydown', onKey); } };
}
