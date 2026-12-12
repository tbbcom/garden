#!/usr/bin/env node
// Fills missing FEATURED and INLINE images from each post's IMAGE BRIEF (Prompt A) with
// Cloudflare Workers AI (FLUX.2 klein, FLUX.1 schnell fallback; free daily allowance), saved as WebP to site/images/<slug>/.
// Every generated file is recorded in site/images/<slug>/ai.json so the build labels it "AI illustration"
// (our Disclaimer promises this). Your own photo with the same filename replaces it: delete the name from ai.json.
// Env: CF_ACCOUNT_ID, CF_AI_TOKEN (API token with "Workers AI: Read" + "Workers AI: Edit"), MAX (default 20), DRY=1
// Usage: node scripts/site/ai-images.mjs [slug ...]
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const { CF_ACCOUNT_ID, CF_AI_TOKEN, DRY } = process.env;
const MAX = Number(process.env.MAX || 20);
const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const only = process.argv.slice(2);
if (!DRY && (!CF_ACCOUNT_ID || !CF_AI_TOKEN)) { console.error('Set CF_ACCOUNT_ID and CF_AI_TOKEN (or DRY=1 to list).'); process.exit(1); }
const sharp = DRY ? null : (await import('sharp')).default;

async function walk(d) { if (!existsSync(d)) return []; const o = []; for (const e of await readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? o.push(...(await walk(p))) : o.push(p); } return o; }
const field = (b, k) => (b.match(new RegExp(`^\\s*${k}:\\s*(.+)$`, 'mi')) || [])[1]?.trim() || '';

function parse(brief) {
  return brief.split(/\n\s*(?=\d+\.\s+[A-Z])/).map((b) => b.trim()).filter((b) => /^\d+\./.test(b)).map((b) => {
    const label = b.split('\n')[0];
    const type = /FEATURED/i.test(label) ? 'featured' : /INLINE/i.test(label) ? 'inline' : 'other';
    const prompt = field(b, 'Prompt A[^:]*') || field(b, 'Prompt');
    const m = prompt.match(/--ar\s+(\d+):(\d+)/);
    const ar = m ? [+m[1], +m[2]] : type === 'featured' ? [16, 9] : [3, 2];
    return { type, file: field(b, 'Filename'), prompt, ar };
  }).filter((x) => x.file && x.prompt && x.type !== 'other');
}

// Midjourney flags mean nothing to FLUX; FLUX has no negative prompt, so the "no text" goes in the prompt.
const clean = (p) => `${p.replace(/--\w+(\s+[\w:.]+)?/g, '').replace(/\s+/g, ' ').trim().replace(/[,.]$/, '')}, no text, no letters, no watermark, no logo`;

// FLUX.2 [klein] takes multipart input with real width/height (no square crop); FLUX.1 schnell is the fallback
// if a model is retired or leaves the free tier. Override with CF_IMAGE_MODELS="model1,model2".
const MODELS = (process.env.CF_IMAGE_MODELS || '@cf/black-forest-labs/flux-2-klein-4b,@cf/black-forest-labs/flux-1-schnell').split(',').map((x) => x.trim());
const dead = new Set();

async function callModel(model, prompt, w, h) {
  const url = `${process.env.CF_API_BASE || 'https://api.cloudflare.com'}/client/v4/accounts/${CF_ACCOUNT_ID}/ai/run/${model}`;
  let body, headers = { Authorization: `Bearer ${CF_AI_TOKEN}` };
  if (model.includes('flux-2')) {
    body = new FormData();
    Object.entries({ prompt, width: w, height: h }).forEach(([k, v]) => body.append(k, String(v)));
  } else {
    body = JSON.stringify({ prompt, steps: 8 });
    headers['Content-Type'] = 'application/json';
  }
  const r = await fetch(url, { method: 'POST', headers, body });
  if (!r.ok) return { status: r.status, text: await r.text() };
  if ((r.headers.get('content-type') || '').startsWith('image/')) return { image: Buffer.from(await r.arrayBuffer()) };
  const j = await r.json();
  const b64 = j.result?.image || j.image;
  return b64 ? { image: Buffer.from(b64, 'base64') } : { status: 500, text: JSON.stringify(j).slice(0, 300) };
}

async function generate(prompt, w, h) {
  for (const model of MODELS) {
    if (dead.has(model)) continue;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = await callModel(model, prompt, w, h);
      if (r.image) return r.image;
      if (r.status === 429 && /neuron|daily|quota|allocation/i.test(r.text)) throw Object.assign(new Error('Daily free Workers AI allowance used up; the next run continues.'), { quota: true });
      if (r.status === 401 || (r.status === 403 && /auth/i.test(r.text))) throw Object.assign(new Error(`Token rejected (${r.status}): needs Workers AI permission.`), { quota: true });
      if (r.status < 500 && r.status !== 429) { console.error(`${model}: ${r.status} ${r.text.slice(0, 200)}; trying the next model.`); dead.add(model); break; }
      await new Promise((ok) => setTimeout(ok, 5000 * attempt));
    }
  }
  throw new Error('No image model worked (see messages above).');
}

const files = [...(await walk('site/content/posts')), ...(await walk('site/content/articles'))].filter((f) => f.endsWith('.html')).sort();
let made = 0, pending = 0;
outer: for (const f of files) {
  const slug = path.basename(f, '.html');
  if (only.length && !only.includes(slug)) continue;
  const m = (await readFile(f, 'utf8')).match(/IMAGE BRIEF[^\n]*\n([\s\S]*?)-->/);
  if (!m) continue;
  const dir = `site/images/${slug}`;
  const manifest = existsSync(`${dir}/ai.json`) ? JSON.parse(await readFile(`${dir}/ai.json`, 'utf8')) : [];
  for (const it of parse(m[1])) {
    const out = `${dir}/${it.file.replace(/\.\w+$/, '.webp')}`;
    if (existsSync(out)) continue;
    pending++;
    if (made >= MAX) continue;
    if (DRY) { console.log(`would make ${out}  [${it.ar.join(':')}]`); made++; continue; }
    try {
      const w = 1200, h = Math.round((w * it.ar[1]) / it.ar[0]);
      // Model sizes must be multiples of 16; the final resize trims the last few pixels.
      const raw = await generate(clean(it.prompt), w, Math.round(h / 16) * 16);
      const webp = await sharp(raw).resize(w, h, { fit: 'cover', position: 'attention' }).webp({ quality: 78, effort: 5 }).toBuffer();
      await mkdir(dir, { recursive: true });
      await writeFile(out, webp);
      if (!manifest.includes(path.basename(out))) manifest.push(path.basename(out));
      await writeFile(`${dir}/ai.json`, `${JSON.stringify(manifest, null, 2)}\n`);
      made++;
      console.log(`made ${out} (${Math.round(webp.length / 1024)} KB)`);
    } catch (e) {
      console.error(`${out}: ${e.message}`);
      if (e.quota) break outer;
    }
  }
}
console.log(`${DRY ? 'Would make' : 'Made'} ${made} image(s); ${Math.max(pending - made, 0)} still missing.`);
