// Assemble dist/ for GitHub Pages. --public uses the filtered, committed content-public/.
import { cpSync, rmSync, mkdirSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isPublic = process.argv.includes('--public');
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'content'), { recursive: true });
cpSync(join(root, 'web'), dist, { recursive: true });
// Hand-written content (scenes, english decks) is always public.
for (const d of ['scenes', 'english']) if (existsSync(join(root, 'content', d))) cpSync(join(root, 'content', d), join(dist, 'content', d), { recursive: true });
// Generated content comes from the filtered folder in public mode.
const gen = join(root, isPublic ? 'content-public' : 'content');
for (const f of readdirSync(gen, { withFileTypes: true })) if (f.isFile() && f.name.endsWith('.json')) cpSync(join(gen, f.name), join(dist, 'content', f.name));
writeFileSync(join(dist, '.nojekyll'), '');
writeFileSync(join(dist, '404.html'), '<!doctype html><meta charset="utf-8"><title>Not found</title><meta http-equiv="refresh" content="0; url=./"><a href="./">Back to the app</a>');
console.log(`dist ready (${isPublic ? 'public' : 'full'})`);
