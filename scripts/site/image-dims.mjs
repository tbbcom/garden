#!/usr/bin/env node
// Caches width/height of externally hosted (Blogger) images used in site/content, so the build can give every
// <img> explicit dimensions (CLS = 0) without network access. Reads only the first bytes of each image.
// Run after adding posts with Blogger-hosted images:  node scripts/site/image-dims.mjs
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { imageSize } from 'image-size';

const OUT = 'site/image-dims.json';
const cache = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : {};
const files = [];
async function walk(d) { for (const e of await readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? await walk(p) : p.endsWith('.html') && files.push(p); } }
await walk('site/content');

const urls = new Set();
for (const f of files) {
  const h = await readFile(f, 'utf8');
  for (const m of h.matchAll(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/g)) if (/googleusercontent\.com|bp\.blogspot\.com/.test(m[1])) urls.add(m[1].replace(/&amp;/g, '&'));
}
const todo = [...urls].filter((u) => !cache[u]);
console.log(`${urls.size} external images, ${todo.length} to measure.`);

async function measure(u) {
  for (const bytes of [65535, 524287]) {
    const r = await fetch(u, { headers: { Range: `bytes=0-${bytes}` } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    try { const s = imageSize(buf); if (s.width && s.height) return [s.width, s.height]; } catch { /* need more bytes */ }
  }
  throw new Error('size not found');
}

let fail = 0;
const queue = [...todo];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (queue.length) {
    const u = queue.shift();
    try { cache[u] = await measure(u); } catch (e) { fail++; console.log(`  ✗ ${e.message}: ${u.slice(0, 100)}`); }
  }
}));
const sorted = Object.fromEntries(Object.entries(cache).filter(([u]) => urls.has(u)).sort());
await writeFile(OUT, `${JSON.stringify(sorted, null, 0).replace(/\],"/g, '],\n"')}\n`);
console.log(`Saved ${Object.keys(sorted).length} sizes to ${OUT}${fail ? ` (${fail} failed)` : ''}.`);
