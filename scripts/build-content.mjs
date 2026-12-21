// Parse content/source/interview.md into content/*.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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

const lines = src.split('\n');
const chapters = [];
let ch = null, card = null, inFence = false;
for (const line of lines) {
  if (/^```/.test(line)) inFence = !inFence;
  const h2 = !inFence && line.match(/^## (.+)/);
  const h3 = !inFence && line.match(/^### (.+)/);
  if (h2) { ch = { title: h2[1].trim(), intro: [], cards: [] }; chapters.push(ch); card = null; continue; }
  if (h3 && ch) { card = { title: h3[1].trim(), lines: [] }; ch.cards.push(card); continue; }
  if (card) card.lines.push(line); else if (ch) ch.intro.push(line);
}

const used = new Set();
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
      // Remove only the paragraphs that carry personal/project details.
      const kept = md.split(/\n{2,}/).filter((para) => !PERSONAL_TEXT.test(para));
      if (kept.length !== md.split(/\n{2,}/).length) dropped.push(`paragraphs in: ${k.title}`);
      md = kept.join('\n\n').trim();
    }
    let id = slug(k.title);
    if (used.has(id)) id = `${cid}-${id}`.slice(0, 80);
    used.add(id);
    // English model answers are the italic paragraphs that start with a quote.
    const answers = [...md.matchAll(/^\*["“”](.+?)["“”]\*\s*$/gm)].map((m) => m[1]);
    const answerEn = answers[0] ?? '';
    const followUps = [...md.matchAll(/^- \*(.+?)\*\s*→\s*(.+)$/gm)].map((m) => ({ q: m[1], a: m[2] }));
    const code = [...md.matchAll(/```(\w*)\n([\s\S]*?)```/g)].map((m) => ({ lang: m[1] || 'text', code: m[2].trimEnd() }));
    cards.push({
      id, chapter: cid, title: k.title, answerEn, followUps,
      hasCode: code.length > 0, hasTable: /^\|/m.test(md),
      html: render(md), text: md.replace(/[`*#|>\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000),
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
console.log(`cards with English model answer: ${cards.length - noAnswer}`);
