// Parse content/source/interview.md into content/*.json
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, inline } from './lib/md.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isPublic = process.argv.includes('--public');
const src = readFileSync(join(root, 'content/source/interview.md'), 'utf8').replace(/\r\n/g, '\n');

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

// Sections that hold personal data: dropped from the public build.
// Private terms live in content/source/private-terms.txt (gitignored): one regex alternative per line,
// first block "chapters:" then "text:". Without the file nothing extra is filtered.
const terms = (() => { try { return readFileSync(new URL('../content/source/private-terms.txt', import.meta.url), 'utf8'); } catch { return ''; } })();
const block = (name) => terms.split(/\r?\n/).filter((l) => l.startsWith(name + ':')).map((l) => l.slice(name.length + 1).trim()).filter(Boolean).join('|') || '(?!)';
const PERSONAL_CHAPTERS = new RegExp(block('chapters'), 'i');
const PERSONAL_TEXT = new RegExp(block('text'), 'i');

function parse(text) {
  const out = []; let ch = null, card = null, inFence = false;
  for (const line of text.split('\n')) {
    if (/^```/.test(line)) inFence = !inFence;
    const h2 = !inFence && line.match(/^## (.+)/);
    const h3 = !inFence && line.match(/^### (.+)/);
    if (h2) { ch = { title: h2[1].trim(), intro: [], cards: [] }; out.push(ch); card = null; continue; }
    if (h3 && ch) { card = { title: h3[1].trim(), lines: [] }; ch.cards.push(card); continue; }
    if (card) card.lines.push(line); else if (ch) ch.intro.push(line);
  }
  return out;
}
const chapters = parse(src);

// Extra, public-safe content kept in the repo (content/extra/*.md):
//  - deepen.md: "### <card title or id>" blocks holding only "- *Q* → A" lines, appended to that card.
//  - wwh.md: what/how/why lines per card id (see below).
//  - any other file: whole chapters, inserted after the chapter named in a first line
//    "<!-- after: <chapter title> -->" (default "Java core").
const extraDir = join(root, 'content/extra');
const extraChapters = [];
let deepenCount = 0;
let deepenText = '';
// wwh.md: "### <card id>" blocks with "- **Là gì:** …", "- **Thế nào:** …", "- **Vì sao:** …" lines,
// shown as a what/how/why box at the top of the card.
const wwh = new Map();
const WWH_KEYS = { 'Là gì': 'what', 'Thế nào': 'how', 'Vì sao': 'why' };
// scenarios.md: "### <card id>" blocks with "- **Tình huống:** …" (VI problem), "- **Problem:** …" (EN),
// "- **Cách xử lý:** …" (VI solution) and "- **Solution:** …" (EN). Shown as a "Tình huống thực tế" box
// under the what/how/why box, and added to the card's follow-ups so Review → Đào sâu practises it.
const scenarios = new Map();
const SC_KEYS = { 'Tình huống': 'qVi', 'Problem': 'q', 'Cách xử lý': 'aVi', 'Solution': 'a' };
// A block title may be a card title, its id, or "<chapter id>-<card id>" for cards with duplicate titles.
const findCard = (key) => {
  for (const c of chapters) for (const k of c.cards) if (k.title === key || slug(k.title) === key) return k;
  for (const c of chapters) for (const k of c.cards) if (`${slug(c.title)}-${slug(k.title)}`.slice(0, 80) === key) return k;
  return null;
};
if (existsSync(extraDir)) {
  for (const f of readdirSync(extraDir).filter((n) => n.endsWith('.md')).sort()) {
    const text = readFileSync(join(extraDir, f), 'utf8').replace(/\r\n/g, '\n');
    if (f === 'wwh.md') {
      for (const b of parse('## x\n' + text)[0].cards) {
        const v = {};
        for (const m of b.lines.join('\n').matchAll(/^- \*\*(Là gì|Thế nào|Vì sao):\*\*\s*(.+)$/gm)) v[WWH_KEYS[m[1]]] = m[2].trim();
        if (!v.what || !v.how || !v.why) console.warn(`wwh: "${b.title}" is missing a line`);
        wwh.set(b.title, v);
      }
    } else if (f === 'scenarios.md') {
      for (const b of parse('## x\n' + text)[0].cards) {
        const v = {};
        for (const m of b.lines.join('\n').matchAll(/^- \*\*(Tình huống|Problem|Cách xử lý|Solution):\*\*\s*(.+)$/gm)) v[SC_KEYS[m[1]]] = m[2].trim();
        if (!v.qVi || !v.q || !v.aVi || !v.a) console.warn(`scenario: "${b.title}" is missing a line`);
        scenarios.set(b.title, v);
      }
    } else if (f === 'deepen.md') {
      deepenText = text;
    } else {
      const after = (text.match(/^<!--\s*after:\s*(.+?)\s*-->/) || [])[1] ?? 'Java core';
      extraChapters.push(...parse(text).map((c) => ({ ...c, after })));
    }
  }
  // Insert in file order; each chapter goes right after its anchor (and after earlier extras with the same anchor).
  for (const ec of extraChapters) {
    const { after, ...chap } = ec;
    let at = chapters.findIndex((c) => c.title === after);
    if (at < 0) { console.warn(`extra: anchor chapter "${after}" not found, appended`); at = chapters.length - 1; }
    while (chapters[at + 1] && chapters[at + 1].extra) at++;
    chapters.splice(at + 1, 0, { ...chap, extra: true });
  }
  // Follow-ups are merged after the extra chapters are in place, so they can target those cards too.
  for (const b of deepenText ? parse('## x\n' + deepenText)[0].cards : []) {
    const hit = findCard(b.title);
    if (!hit) { if (!isPublic) console.warn(`deepen: no card titled "${b.title}"`); continue; }
    const add = b.lines.join('\n').trim();
    if (!/Câu đào sâu/.test(hit.lines.join('\n'))) hit.lines.push('', '**Câu đào sâu:**', '');
    hit.lines.push(add); deepenCount += (add.match(/^- \*/gm) || []).length;
  }
}

const used = new Set();
const wwhUsed = new Set();
const scUsed = new Set();
const cards = [];
const chapterMeta = [];
const dropped = [];
let order = 0;

for (const c of chapters) {
  const personal = PERSONAL_CHAPTERS.test(c.title);
  const cid = slug(c.title);
  const introMd = c.intro.join('\n').trim();
  if (isPublic && personal) { dropped.push(`chapter: ${c.title}`); continue; }
  chapterMeta.push({ id: cid, title: c.title, introHtml: introMd ? render(introMd) : '', cardCount: c.cards.length, order: order++ });
  for (const k of c.cards) {
    let md = k.lines.join('\n').trim();
    if (isPublic) {
      if (PERSONAL_TEXT.test(k.title)) { dropped.push(`card: ${k.title}`); continue; }
      // Remove only the paragraphs that carry personal/project details. A Vietnamese answer
      // ("**Trả lời:**") goes with the paragraph after it, so it is dropped when that one is.
      const paras = md.split(/\n{2,}/);
      const kept = paras.filter((para, n) => !PERSONAL_TEXT.test(para)
        && !(/^\*\*Trả lời:\*\*/.test(para.trim()) && paras[n + 1] && PERSONAL_TEXT.test(paras[n + 1])));
      if (kept.length !== paras.length) dropped.push(`paragraphs in: ${k.title}`);
      md = kept.join('\n\n').trim();
    }
    let id = slug(k.title);
    if (used.has(id)) id = `${cid}-${id}`.slice(0, 80);
    used.add(id);
    const w = wwh.get(id); if (w) wwhUsed.add(id);
    const wwhHtml = w ? `<dl class="wwh">${[['what', 'Là gì'], ['how', 'Thế nào'], ['why', 'Vì sao']].map(([k, l]) => `<div class="wwh-${k}"><dt>${l}</dt><dd>${inline(w[k] || '')}</dd></div>`).join('')}</dl>\n` : '';
    let sc = scenarios.get(id); if (sc) scUsed.add(id);
    if (sc && isPublic && PERSONAL_TEXT.test(Object.values(sc).join(' '))) { dropped.push(`scenario: ${k.title}`); sc = null; }
    const scHtml = sc ? `<section class="scenario"><h3>Tình huống thực tế</h3><p class="sc-q" lang="vi">${inline(sc.qVi || '')}</p><p class="sc-q-en" lang="en">${inline(sc.q || '')}</p><details class="sc-a"><summary>Xem cách xử lý</summary><p lang="vi">${inline(sc.aVi || '')}</p><p class="sc-a-en" lang="en">${inline(sc.a || '')}</p></details></section>\n` : '';
    // English model answers are the italic paragraphs that start with a quote.
    const answers = [...md.matchAll(/^\*["“”](.+?)["“”]\*\s*$/gm)].map((m) => m[1]);
    const answerEn = answers[0] ?? '';
    // "**Q:** ..." is the question in English, "**Trả lời:** ..." the Vietnamese model answer.
    const questionEn = (md.match(/^\*\*Q:\*\*\s*(.+)$/m) || [])[1]?.trim() ?? '';
    const answerVi = (md.match(/^\*\*Trả lời:\*\*\s*(.+)$/m) || [])[1]?.trim() ?? '';
    // A follow-up may be followed by an indented "VI: ..." line with its Vietnamese answer.
    const followUps = [...md.matchAll(/^- \*(.+?)\*\s*→\s*(.+)$(?:\n[ \t]{2,}VI:\s*(.+)$)?/gm)]
      .map((m) => ({ q: m[1], a: m[2], ...(m[3] ? { vi: m[3].trim() } : {}) }));
    if (sc) followUps.push({ q: sc.q, a: sc.a, vi: sc.aVi, scenario: true });
    const code = [...md.matchAll(/```(\w*)\n([\s\S]*?)```/g)].map((m) => ({ lang: m[1] || 'text', code: m[2].trimEnd() }));
    cards.push({
      id, chapter: cid, title: k.title, answerEn, followUps,
      ...(questionEn ? { questionEn } : {}), ...(answerVi ? { answerVi } : {}),
      hasCode: code.length > 0, hasTable: /^\|/m.test(md),
      ...(w ? { wwh: w } : {}), ...(sc ? { scenario: sc } : {}),
      html: wwhHtml + scHtml + render(md), text: md.replace(/[`*#|>\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000),
    });
  }
}

// Keyword table (English pitfalls) and the study checklist.
const kwSec = chapters.find((c) => /Từ khoá tiếng Anh/.test(c.title));
const keywords = [];
if (kwSec) {
  for (const l of kwSec.intro) {
    if (!l.startsWith('|') || /^\|\s*-/.test(l) || /Bạn đã nói/.test(l)) continue;
    const [said, right, example] = l.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    keywords.push({ said: said.replace(/\*\*/g, ''), right: right.replace(/\*\*/g, '').replace(/\s*\(.*\)$/, ''), hint: (right.match(/\((.*)\)/) || [])[1] ?? '', example });
  }
}
const checklist = [...src.matchAll(/^- \[ \] (.+)$/gm)].map((m, i) => ({ id: `c${i + 1}`, text: m[1] }))
  .filter((c) => !(isPublic && PERSONAL_TEXT.test(c.text)));

// Full build -> content/ (gitignored). Public build -> content-public/ (committed, used by CI).
const outDir = join(root, isPublic ? 'content-public' : 'content');
mkdirSync(outDir, { recursive: true });
const write = (f, o) => writeFileSync(join(outDir, f), JSON.stringify(o));
write('chapters.json', chapterMeta);
write('cards.json', cards);
write('keywords.json', keywords);
write('checklist.json', checklist);

const h3Count = chapters.reduce((n, c) => n + c.cards.length, 0);
console.log(`mode=${isPublic ? 'public' : 'full'} chapters=${chapterMeta.length} cards=${cards.length} (source ### = ${h3Count}) keywords=${keywords.length} checklist=${checklist.length}`);
if (dropped.length) console.log('dropped:\n  ' + dropped.join('\n  '));
const noAnswer = cards.filter((c) => !c.answerEn).length;
console.log(`deep follow-ups added from extra: ${deepenCount}; total follow-ups: ${cards.reduce((n, c) => n + c.followUps.length, 0)}`);
console.log(`cards with English model answer: ${cards.length - noAnswer}`);
const allFu = cards.flatMap((c) => c.followUps);
console.log(`cards with English question: ${cards.filter((c) => c.questionEn).length}; with Vietnamese answer: ${cards.filter((c) => c.answerVi).length}; follow-ups with Vietnamese: ${allFu.filter((f) => f.vi).length}/${allFu.length}`);
const noWwh = cards.filter((c) => !c.wwh).map((c) => c.id);
console.log(`cards with what/how/why: ${cards.length - noWwh.length}/${cards.length}`);
if (process.argv.includes('--list-missing-wwh')) console.log(noWwh.join('\n'));
console.log(`cards with scenario: ${cards.filter((c) => c.scenario).length}/${cards.length}`);
if (!isPublic) for (const k of scenarios.keys()) if (!scUsed.has(k)) console.warn(`scenario: no card with id "${k}"`);
if (!isPublic) for (const k of wwh.keys()) if (!wwhUsed.has(k)) console.warn(`wwh: no card with id "${k}"`);
