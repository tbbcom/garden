#!/usr/bin/env node
// Checks the built _site: every internal link and asset resolves, every old Blogger URL still exists,
// and each indexable page has a title, description, canonical and one H1.
import { readFile, readdir } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';

const OUT = '_site';
const files = [];
async function walk(d) { for (const e of await readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? await walk(p) : files.push(p); } }
await walk(OUT);
const resolve = (u) => {
  const p = decodeURIComponent(u.split(/[?#]/)[0]);
  const f = path.join(OUT, p);
  if (p.endsWith('/')) return existsSync(path.join(f, 'index.html'));
  return existsSync(f) && statSync(f).isFile() || existsSync(path.join(f, 'index.html'));
};
const broken = new Map();
const problems = [];
const titles = new Map(), descs = new Map();
let noDims = 0;
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const h = await readFile(f, 'utf8');
  const rel = '/' + path.relative(OUT, f).split(path.sep).join('/');
  for (const m of h.matchAll(/\s(?:href|src)=["']([^"']+)["']/g)) {
    const u = m[1];
    if (!u.startsWith('/') || u.startsWith('//')) continue;
    if (!resolve(u)) (broken.get(u) || broken.set(u, new Set()).get(u)).add(rel);
  }
  // JSON-LD must parse, and never carry self-made ratings or reviews (Google spam policy: manual-action risk).
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { problems.push(`${rel}: invalid JSON-LD (${e.message.slice(0, 60)})`); }
    if (/"(AggregateRating|Review)"/.test(m[1])) problems.push(`${rel}: AggregateRating/Review in schema (remove unless backed by real, on-page reviews)`);
  }
  for (const m of h.matchAll(/<img\b[^>]*>/g)) {
    if (!/\swidth=/.test(m[0])) noDims++;
    if (!/\salt=/.test(m[0])) problems.push(`${rel}: <img> without alt`);
  }
  // Search Console guards: redirect stubs must not be noindex, and inline JSON must not hold wildcard paths Googlebot crawls as links.
  if (/http-equiv="refresh"/.test(h) && /content="noindex/.test(h)) problems.push(`${rel}: redirect stub is noindex (drops its signals)`);
  if (/"href_matches"/.test(h)) problems.push(`${rel}: href_matches in speculation rules (Googlebot crawls the pattern as a URL)`);
  if (/<meta name="robots" content="noindex, follow">|<meta name="robots" content="noindex">/.test(h) || /http-equiv="refresh"/.test(h) || rel.startsWith('/embed/')) continue;
  const t = (h.match(/<title>([^<]*)<\/title>/) || [])[1];
  const d = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  if (t) (titles.get(t) || titles.set(t, []).get(t)).push(rel);
  if (d) (descs.get(d) || descs.set(d, []).get(d)).push(rel);
  const h1 = (h.match(/<h1[\s>]/g) || []).length;
  if (!/<title>[^<]{10,}<\/title>/.test(h)) problems.push(`${rel}: title`);
  if (!/<meta name="description" content="[^"]{50,}"/.test(h)) problems.push(`${rel}: description`);
  if (!/<link rel="canonical"/.test(h)) problems.push(`${rel}: canonical`);
  if (h1 !== 1) problems.push(`${rel}: ${h1} H1`);
}
for (const [k, map] of [['title', titles], ['description', descs]]) for (const [v, list] of map) if (list.length > 1) problems.push(`duplicate ${k} "${v.slice(0, 50)}": ${list.slice(0, 3).join(', ')}`);
for (const f of ['sitemap.xml', 'robots.txt', 'llms.txt', 'llms-full.txt', 'feed.xml']) if (!existsSync(path.join(OUT, f))) problems.push(`missing /${f}`);
if (noDims) console.log(`Note: ${noDims} <img> without width/height (run node scripts/site/image-dims.mjs for Blogger-hosted images).`);
const exp = JSON.parse(await readFile('migration/export/blogger.json', 'utf8'));
const REMOVED = new Set(['/p/html-hook-builder.html']); // approved removal
const lost = exp.items.filter((x) => x.status === 'live' && x.path && !REMOVED.has(x.path) && !resolve(x.path)).map((x) => x.path);
console.log(`${files.length} files checked.`);
if (broken.size) console.log(`Broken internal links (${broken.size}):\n` + [...broken].slice(0, 40).map(([u, s]) => `  ${u}  ← ${[...s].slice(0, 3).join(', ')}${s.size > 3 ? ` +${s.size - 3}` : ''}`).join('\n'));
if (lost.length) console.log(`Old Blogger URLs missing: ${lost.join(', ')}`);
if (problems.length) console.log(`SEO basics (${problems.length}):\n  ` + problems.slice(0, 40).join('\n  '));
if (broken.size || lost.length || problems.length) process.exit(1);
console.log('All good.');
