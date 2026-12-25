#!/usr/bin/env node
// Queues new articles from site/drafts/articles/ onto the live schedule: each one moves to site/content/articles/
// with a future `date`, PER_DAY posts on each publishing day (DAYS, UTC weekdays 0=Sun…6=Sat) at the SLOTS times (UTC),
// starting after the last post already queued. Default: 3 a week, Mon/Wed/Fri at 12:00 UTC (steady pace while AdSense reviews).
// The build hides future-dated posts; Deploy www is scheduled hourly, so each post goes live at the first run after its slot.
//   node scripts/site/schedule-drafts.mjs                 → queue every draft article, Mon/Wed/Fri
//   DAYS=0,1,2,3,4,5,6 SLOTS=12:00,18:00 node …            → back to 2 a day, every day
//   node scripts/site/schedule-drafts.mjs siding brick    → only drafts whose file name contains a word, in that order
//   PER_DAY=1 SLOTS=13:00 START=2027-01-05 node scripts/site/schedule-drafts.mjs
// Order matters: put the most seasonal topics first (the earliest slots).
import { readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const SRC = 'site/drafts/articles', DEST = 'site/content/articles';
const SLOTS = (process.env.SLOTS || '12:00').split(',').map((s) => s.trim());
const PER_DAY = Math.max(1, Math.min(Number(process.env.PER_DAY || SLOTS.length), SLOTS.length));
const DAYS = new Set((process.env.DAYS || '1,3,5').split(',').map(Number));
const words = process.argv.slice(2);
const nextDay = (d) => { do d = new Date(d.getTime() + 864e5); while (!DAYS.has(d.getUTCDay())); return d; };

if (!existsSync(SRC)) { console.log('No draft articles.'); process.exit(0); }
let files = (await readdir(SRC)).filter((f) => f.endsWith('.html'));
if (words.length) files = words.flatMap((w) => files.filter((f) => f.includes(w))).filter((f, i, a) => a.indexOf(f) === i);
if (!files.length) { console.log('Nothing to schedule.'); process.exit(0); }

// Next free slot: the day after the latest queued post, or tomorrow, or START.
const dates = [];
for (const f of (await readdir(DEST)).filter((x) => x.endsWith('.html'))) {
  const m = (await readFile(path.join(DEST, f), 'utf8')).match(/^date: (.+)$/m);
  if (m) dates.push(new Date(m[1]));
}
const latest = new Date(Math.max(Date.now(), ...dates.map(Number)));
let day = process.env.START ? new Date(`${process.env.START}T00:00:00Z`) : new Date(Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth(), latest.getUTCDate() + 1));

if (!DAYS.has(day.getUTCDay())) day = nextDay(day);
let slot = 0;
for (const f of files) {
  const dest = path.join(DEST, f);
  if (existsSync(dest)) { console.log(`skip ${f}: already in ${DEST}`); continue; }
  const [h, m] = SLOTS[slot].split(':').map(Number);
  const when = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, m)).toISOString().replace(/\.\d+Z$/, '+00:00');
  let s = await readFile(path.join(SRC, f), 'utf8');
  s = s.replace(/^date: .*$/m, `date: ${when}`).replace(/^updated: .*$/m, `updated: ${when}`).replace(/^draft: .*\n/m, '');
  await writeFile(dest, s);
  await rm(path.join(SRC, f));
  console.log(`${when}  /${f.replace(/\.html$/, '')}/`);
  if (++slot >= PER_DAY) { slot = 0; day = nextDay(day); }
}
console.log('Commit and push. Check the order with: node scripts/site/build.mjs (it lists what is still scheduled).');
