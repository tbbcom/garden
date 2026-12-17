#!/usr/bin/env node
// Pinterest pins (1000x1500 JPEG) for guides: featured photo on top, then the title, the key formula / quick answer,
// the topic and the site name. Reads front matter (title, hub, photo/image) and the first bold answer in the guide.
// Output: site/images/pins/<slug>.jpg (used by the "Pin it" share button). Needs sharp:
//   npm install --no-save sharp && node scripts/site/pins.mjs [--force] [slug ...]
import { mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = 'site/images/pins';
const W = 1000, H = 1500, PHOTO_H = 640;
const HUBS = { 'grow-food': 'Grow Food', 'garden-design': 'Garden Design', 'lawn-care': 'Lawn Care', 'soil-compost': 'Soil & Compost', 'pests-weeds': 'Pests & Weeds', houseplants: 'Houseplants', 'home-diy': 'Home & DIY' };
const args = process.argv.slice(2);
const force = args.includes('--force');
const only = new Set(args.filter((a) => !a.startsWith('--')));
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

// Greedy wrap by an average glyph width (good enough for DejaVu/Inter-like sans at these sizes).
function wrap(s, size, maxW, maxLines) {
  const per = Math.floor(maxW / (size * 0.53));
  const lines = [];
  let cur = '';
  for (const w of s.split(' ')) {
    if ((cur ? `${cur} ${w}` : w).length > per && cur) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[\s,.;:]+\S*$/, '')}…`; }
  return lines;
}

function svg({ title, answer, topic }) {
  const tSize = title.length > 70 ? 52 : 60;
  const tl = wrap(title, tSize, W - 120, 4);
  const aTop = PHOTO_H + 120 + tl.length * tSize * 1.15 + 30;
  const al = wrap(answer, 34, W - 160, Math.max(2, Math.floor((H - 140 - aTop - 40) / 44)));
  const boxH = al.length * 44 + 70;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<rect x="0" y="${PHOTO_H}" width="${W}" height="${H - PHOTO_H}" fill="#f6faf7"/>
<rect x="0" y="${PHOTO_H - 8}" width="${W}" height="8" fill="#247b49"/>
<rect x="60" y="${PHOTO_H + 40}" rx="24" width="${topic.length * 17 + 56}" height="48" fill="#247b49"/>
<text x="88" y="${PHOTO_H + 73}" font-family="Inter, DejaVu Sans, sans-serif" font-weight="700" font-size="26" fill="#fff" letter-spacing="1">${xml(topic.toUpperCase())}</text>
${tl.map((l, i) => `<text x="60" y="${PHOTO_H + 120 + (i + 1) * tSize * 1.12}" font-family="Inter, DejaVu Sans, sans-serif" font-weight="800" font-size="${tSize}" fill="#09090b">${xml(l)}</text>`).join('\n')}
${answer ? `<rect x="60" y="${aTop}" width="${W - 120}" height="${boxH}" rx="20" fill="#fff" stroke="#bfe0c9" stroke-width="3"/>
<rect x="60" y="${aTop}" width="12" height="${boxH}" rx="6" fill="#247b49"/>
<text x="100" y="${aTop + 46}" font-family="Inter, DejaVu Sans, sans-serif" font-weight="700" font-size="24" fill="#247b49" letter-spacing="2">QUICK ANSWER</text>
${al.map((l, i) => `<text x="100" y="${aTop + 92 + i * 44}" font-family="Inter, DejaVu Sans, sans-serif" font-weight="600" font-size="34" fill="#27272a">${xml(l)}</text>`).join('\n')}` : ''}
<rect x="0" y="${H - 110}" width="${W}" height="110" fill="#142c1e"/>
<text x="60" y="${H - 45}" font-family="Inter, DejaVu Sans, sans-serif" font-weight="800" font-size="40" fill="#fff">Home Garden Lot</text>
<text x="${W - 60}" y="${H - 45}" text-anchor="end" font-family="Inter, DejaVu Sans, sans-serif" font-weight="600" font-size="28" fill="#a7d7b5">Free calculator + guide</text>
</svg>`;
}

const files = (await readdir('site/content/articles')).filter((f) => f.endsWith('.html'));
await mkdir(OUT, { recursive: true });
let made = 0;
for (const f of files) {
  const slug = f.replace(/\.html$/, '');
  if (only.size && !only.has(slug)) continue;
  const raw = await readFile(path.join('site/content/articles', f), 'utf8');
  const fm = Object.fromEntries([...raw.match(/^---\n([\s\S]*?)\n---/)[1].matchAll(/^(\w+):\s*(.*)$/gm)].map((m) => [m[1], m[2].trim()]));
  if (/^(true|yes|1)$/i.test(fm.draft || '')) continue;
  const photo = [fm.photo, fm.image].find((p) => p && p.startsWith('/images/') && existsSync(`site${p}`));
  const out = path.join(OUT, `${slug}.jpg`);
  const src = path.join('site/content/articles', f);
  if (!force && existsSync(out) && (await stat(out)).mtimeMs > (await stat(src)).mtimeMs) continue;
  const body = raw.replace(/<!--[\s\S]*?-->/g, '');
  const answer = text((body.match(/<strong>([^<]{25,220})<\/strong>/) || [])[1] || fm.description || '');
  const layers = [{ input: Buffer.from(svg({ title: fm.title.replace(/\s*\([^)]*\)\s*$/, ''), answer, topic: HUBS[fm.hub] || 'Guide' })), top: 0, left: 0 }];
  if (photo) layers.unshift({ input: await sharp(`site${photo}`).resize(W, PHOTO_H, { fit: 'cover' }).toBuffer(), top: 0, left: 0 });
  await sharp({ create: { width: W, height: H, channels: 3, background: photo ? '#ffffff' : '#d4ecdb' } }).composite(layers).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
  made++;
}
console.log(`${made} pin(s) written to ${OUT}.`);
