# Posting and editing on the static site

Every page is a file in this repo. Commit a change to `main` and **Deploy www** publishes it in about a minute.

## Schedule posts (3 a week)
A post whose `date:` is in the future stays off the live site, sitemap, feeds and hub pages. **Deploy www** is scheduled hourly, so each post goes live at the first run after its date and IndexNow is pinged automatically. GitHub often starts scheduled runs late (hours, on quiet repos), so allow up to a few hours; to publish at once, run **Deploy www** by hand (Actions → Deploy www → Run workflow).

1. Put finished articles in `site/drafts/articles/` (front matter as below, `date:` can be anything).
2. Run `node scripts/site/schedule-drafts.mjs` (or name files in priority order: `node scripts/site/schedule-drafts.mjs wallpaper carpet`). It moves them to `site/content/articles/` with dates on Monday, Wednesday and Friday at 12:00 UTC (8 pm Malaysia time; 7 am US Eastern), after the last post already queued.
3. Run `node scripts/site/image-briefs.mjs` (adds photo slots), then commit and push. `node scripts/site/build.mjs` lists everything still scheduled.

**Reliable hourly publishing:** GitHub's own hourly schedule often runs hours late (on Dec 19 it ran about every 6 hours), so the Cloudflare Worker **hgl-deploy-cron** (code in `infra/deploy-cron/worker.js`, cron `41 * * * *`) starts Deploy www every hour through the GitHub API. It needs one secret, set once in Cloudflare → Workers & Pages → hgl-deploy-cron → Settings → Variables and Secrets → **Add → Secret** `GH_TOKEN`: a fine-grained GitHub token (github.com → Settings → Developer settings → Fine-grained tokens) for repository **tbbcom/garden** only, permission **Actions: Read and write**, longest expiry. When the token expires, runs stop starting on time: make a new one and replace the secret. The GitHub schedule stays as a backup; runs never overlap (concurrency group).

Options: `DAYS=1,3,5` (UTC weekdays, 0 = Sunday), `SLOTS=12:00` (comma-separate for more than one post a day), `START=2027-01-04`. Back to 2 a day: `DAYS=0,1,2,3,4,5,6 SLOTS=12:00,18:00`. The preview host shows scheduled posts so you can check them first.

**Why 3 a week (until AdSense approves the site):** Google has no posting-frequency rule; its risk is *scaled content abuse* (many pages made mainly to rank, with little original value). A steady cadence of genuinely useful, tool-backed posts is safe; dumping dozens of thin pages at once is what gets sites demoted and AdSense applications rejected. Seasonal posts that would land out of season (for example fall cleanup in spring) stay in `site/drafts/articles/` until their season. Add your experience paragraph and a real photo to each post when you can: that is the strongest E-E-A-T signal you control.

## Edit a post
1. On GitHub, open `site/content/posts/YYYY/MM/slug.html` (pages: `site/content/pages/slug.html`).
2. Click the pencil icon, edit, then **Commit changes**.
3. Change the `updated:` date in the front matter when the edit is meaningful (it shows as "Updated" and tells Google).

## New post
Create `site/content/posts/2026/11/your-slug.html`. The folder and file name are the URL: `/2026/11/your-slug.html`.

```
---
title: How to Grow Spinach: Planting, Care and Harvest
description: One sentence, 140–155 characters, that answers the search and makes people click.
date: 2026-11-09T08:00:00+08:00
updated: 2026-11-09T08:00:00+08:00
hub: grow-food
image: /images/how-to-grow-spinach/featured.webp
imageAlt: What the featured image shows
author: Fadzilla
draft: true
---
<p>The direct answer first…</p>
<h2>…</h2>
```

- `hub`: one of `grow-food`, `garden-design`, `soil-compost`, `pests-weeds`, `houseplants`, `home-diy`.
- `draft: true` shows the post on preview.homegardenlot.com only. Delete the line to publish.
- The featured image (`image` + `imageAlt`) opens the post automatically. Notes inside `<!-- -->` (image briefs, reminders) never appear on the page.
- The table of contents (before the first H2), FAQ schema (from `.hgl-faq`), related guides, breadcrumbs, schema, sitemap, feed and search are added automatically.

## Images
1. Make the image (prompts are in each post brief), export **WebP**, 1200 px wide, under ~150 KB (squoosh.app is free).
2. On GitHub: **Add file → Upload files** into `site/images/<post-slug>/` (type the folder name in the path box), commit.
3. Use it in the post: `<img src="/images/<post-slug>/featured.webp" alt="What the picture shows">`
4. For the featured image (cards, Pinterest, Google Discover, social), also set `image:` in the front matter to the same path.

The build adds width/height (no layout shift) and lazy loading, and **fails** if an image is missing or has no `alt`, so a typo never reaches the live site.
AI illustrations: say so in the caption or alt (our Disclaimer promises this), never present them as real results.

## Automatic AI images (free, daily)
**AI images** (Actions) runs every day at 06:23 Malaysia time. For every post with an IMAGE BRIEF it makes each missing
featured and inline image from **Prompt A** with Cloudflare Workers AI (FLUX.2 klein with FLUX.1 schnell as fallback, inside the free daily allowance),
saves a 1200 px WebP with the exact filename, commits it and redeploys. Run it by hand any time: Actions → AI images → Run workflow.

- Every AI file is listed in `site/images/<slug>/ai.json`, and the page shows **"AI illustration"** under it (our Disclaimer promises this).
- Your own photo wins: upload it with the same filename, and delete that name from `ai.json` so the label goes away.
- Featured slots that already have the title-card illustration are left alone.
- One-time setup: Cloudflare dashboard → **My Profile → API Tokens → Create token → Custom**: permission *Account · Workers AI · Edit* (and Read).
  Add GitHub secrets `CF_AI_TOKEN` (that token) and `CF_ACCOUNT_ID` (Cloudflare dashboard → Workers & Pages → Account ID, right column).

## Image briefs and automatic image slots
`docs/IMAGE-BRIEFS.md` lists every image each post still needs (filename, alt, title, caption, prompts).
Upload a WebP with the **exact filename** to the folder shown and commit: inline images appear in their slot,
and a featured photo replaces the illustration, on the next deploy. Nothing shows until the file exists.
After adding new posts with an IMAGE BRIEF, run `node scripts/site/image-briefs.mjs` to add their slots and refresh the list.
