// Tiny static server: web/ at the root, content/ at /content. Use --base=/name to mimic a GitHub project page.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) ?? `--${n}=${d}`).split('=')[1];
const port = Number(arg('port', 3100));
const base = arg('base', '').replace(/\/$/, '');
const dir = arg('dir', ''); // e.g. --dir=dist to serve the built site
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

async function resolve(path) {
  const rel = normalize(path).replace(/\\/g, '/').replace(/^\/+/, '');
  const candidates = dir ? [join(root, dir, rel)] : rel.startsWith('content/') ? [join(root, rel)] : [join(root, 'web', rel)];
  for (const c of candidates) {
    try { const s = await stat(c); if (s.isDirectory()) return join(c, 'index.html'); return c; } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (base) {
    if (!path.startsWith(base + '/') && path !== base) { res.writeHead(404); return res.end('outside base'); }
    path = path.slice(base.length) || '/';
  }
  if (path.includes('..') || path.startsWith('/content/source')) { res.writeHead(403); return res.end(); }
  const file = await resolve(path);
  if (!file) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(await readFile(file));
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}${base}/  (${dir || 'web+content'})`));
