// Minimal markdown -> HTML for the subset used in the source document.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s)
    .replace(/\\([_*\[\]()#|])/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => (u.startsWith('#/') ? `<a href="${u}">${t}</a>` : u.startsWith('#') ? t : `<a href="${u}" rel="noopener">${t}</a>`));
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
}

export function render(md) {
  const lines = md.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = line.match(/^```(\w*)/);
    if (fence) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
      i++;
      out.push(`<pre data-lang="${fence[1] || 'text'}"><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      out.push('<div class="table-wrap"><table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') +
        '</tr></thead><tbody>' + body.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }
    const li = line.match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)/);
    if (li) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)/);
        if (m) { items.push({ t: m[2], vi: [] }); i++; }
        else if (/^\s{2,}\S/.test(lines[i]) && items.length) {
          // An indented "VI: ..." line is the Vietnamese version of the item above it.
          const cont = lines[i].trim(), last = items[items.length - 1];
          if (/^VI:\s*/.test(cont)) last.vi.push(cont.replace(/^VI:\s*/, '')); else if (last.vi.length) last.vi[last.vi.length - 1] += ' ' + cont; else last.t += ' ' + cont;
          i++;
        }
        else break;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>` + items.map(({ t, vi }) => `<li>${inline(t.replace(/^\[[ x]\]\s*/, ''))}${vi.map((v) => `<span class="fu-vi" lang="vi">${inline(v)}</span>`).join('')}</li>`).join('') + `</${tag}>`);
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|\||\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) buf.push(lines[i++]);
    if (!buf.length) { buf.push(lines[i++]); }
    const para = buf.join(' ');
    const p = para.trim();
    // "*"..."*" is the English model answer, "**Trả lời:**" its Vietnamese version, "**Q:**" the question in English.
    if (/^\*["“].*["”]\*$/.test(p)) out.push(`<p class="answer" lang="en">${inline(para)}</p>`);
    else if (/^\*\*Trả lời:\*\*/.test(p)) out.push(`<p class="answer answer-vi" lang="vi">${inline(para)}</p>`);
    else if (/^\*\*Q:\*\*/.test(p)) out.push(`<p class="q-en" lang="en">${inline(para)}</p>`);
    else out.push(`<p>${inline(para)}</p>`);
  }
  return out.join('\n');
}
