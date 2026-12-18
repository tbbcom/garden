# Missing calculators roadmap + backlink checklist

_17 Dec 2026. Builds on [TOOL-RESEARCH.md](TOOL-RESEARCH.md) (keyword data, Oct 2026) and [LINK-BUILDING.md](LINK-BUILDING.md)._

## Where things stand

The five "priority" calculators in the brief are already covered:

| Calculator | Status | URL |
|---|---|---|
| Stud | ✅ Live (garden-calc) | `/stud-calculator/` |
| Baseboard | ✅ Live (garden-calc) | `/baseboard-calculator/` |
| Exterior paint | ✅ Live (garden-calc) | `/exterior-paint-calculator/` |
| Interior paint | ✅ Live (garden-calc) | `/paint-calculator/` |
| Sand | ✅ Live (garden-calc) | `/sand-calculator/` |
| Compost | ✅ **New in this change** (this repo) | `/compost-calculator/` |

All 10 tools ranked in TOOL-RESEARCH.md, plus fence, board foot and ~45 more, are live. **33 of 39 Home & DIY guides** link to a matching calculator, and every guide with a matching tool now shows a "Skip the math" box above its table of contents (built automatically).

Guides with **no** matching calculator (the real gaps):

| Guide | Gap | Verdict |
|---|---|---|
| How much paint do I need? | No **interior** paint calculator; the guide only had the exterior one (CTA now hidden so it doesn't mislead) | **Build #1** |
| What R-value insulation do I need? | No insulation calculator | Build #3 (small SERP, but completes the guide) |
| How to paint kitchen cabinets | Paint quantity for cabinets | Covered by #1 (add a "cabinets / doors / trim" mode) |
| Peel-and-stick wallpaper renters guide | — | ✅ Now linked to `/wallpaper-calculator/` |
| How to hang art, decor trends, sustainable decor | Not quantity questions | No tool needed |

## Build next (in this order)

Each is built in **tbbcom/garden-calc** (same engine as the other 60 tools: page, embed, pin, FAQ schema, llms entry come free). Volumes are US monthly searches from the Oct 2026 research; re-check in Ubersuggest before building.

| # | Calculator | Why now | Effort | Expected outcome |
|---|---|---|---|---|
| 1 | ✅ **Built Dec 2026.** **Interior paint calculator** (`/paint-calculator/`: rooms, walls minus doors/windows, ceilings, primer, trim, coats, gallons + quarts + pails; cabinets mode still open) | Brand-dominated head term (49.5k, see "Skip"), but the long tail ("how much paint for a 12x12 room", "how many gallons of paint for a bedroom") is winnable, and it fixes the most-visited Home & DIY guide's dead end | ½ day: `coating.js` already has the exterior math | Guide → tool click-through 10–20%; AdSense RPM on DIY pages is 2–3× garden pages |
| 2 | ✅ **Built Dec 2026** (`/fence-cost-calculator/`). **Fence picket + rail add-on / privacy fence cost** | Extends the live fence calculator (12.1k, CPC $4.48) into "cost to build a fence" queries | ½ day | Higher-CPC pageviews within 60–90 days |
| 3 | **Insulation calculator** (R-value by zone → inches → batts/bags) | Completes the R-value guide; Lowe's holds #1 so treat it as a guide companion, not a ranking bet | 1 day | Keeps users on site; supports the HVAC cluster (BTU, mini-split) |
| 4 | **Seed starting calendar by frost date** (count back weeks from the user's last frost) | Reuses frost data; perfect Jan–Mar seasonal timing; pairs with the frost reminder sign-up | 1 day | Email sign-ups (the reminder form) + spring traffic spike |
| 5 | **Lawn top-dressing / overseeding cost** | Fills the gap between sod, grass seed and compost tools | ½ day | Internal links across the lawn hub |

Skip (from research): roofing, garden planner, "grow a garden" (Roblox), rain barrel — low winnability or wrong audience.

**Programmatic pages next:** `data/pseo/raised-bed-soil.json` builds 9 size pages + a chart hub at `/raised-bed-soil/`. Watch them in Search Console for 6–8 weeks. Only if they get impressions, add the next dataset (e.g. mulch by bed size, or gravel by driveway size), one at a time. Never add a dataset whose numbers you can't source.

## Backlink checklist (free, ~2 h/week)

The embed button is now on every calculator page (copyable iframe **plus** a plain credit link, which is the part that counts for SEO).

### Weekly
- [ ] Search `"embed" + garden club`, `master gardener newsletter`, `community garden resources` for your state list (frost dates by state pages are the hook). Send the state page + embed code. Template in LINK-BUILDING.md.
- [ ] Answer 2 questions on Reddit (r/vegetablegardening, r/landscaping, r/DIY) or Quora with the number, the formula and the calculator link only where it actually answers the question.
- [ ] Pin 5 new pins: guides (`site/images/pins/`, made every Monday by the Social pins workflow) and tools (`garden-calc` pins feed). Pinterest is the fastest free traffic for this niche.

### Monthly
- [ ] **University extension outreach**: find extension pages that list "online calculators" or "soil and mulch resources" (search `site:edu mulch calculator`, `site:edu frost dates resources`). Offer the free, ad-free embed. Extension links are the strongest E-E-A-T signal available to a small site.
- [ ] Check Search Console → Links for new linking sites; thank them and offer a second embed.
- [ ] Look up who embeds you: search `"homegardenlot.com/embed"`; ask for the credit link if they removed it.

### Quarterly data study (one linkable asset per quarter)
- [ ] **Q1 2027: "Last frost dates are moving: 1991–2020 vs 1981–2010 normals by state"** from the NOAA data the frost tool already uses. Publish as a guide with a chart + downloadable CSV; pitch to local news garden columns and extension blogs in February.
- [ ] Q2: "How much does a raised bed cost to fill in every state" (bag counts × your own store price survey; state the date and stores).
- [ ] Q3: "Average lawn size by US state" (public parcel data) to feed the sod, seed and fertilizer tools.
- [ ] Q4: "Most-saved projects" from anonymous calculator usage (GA4 `project_save` and `embed_copy` events, now tracked).

### Track
GA4 events added in this change: `project_save`, `project_csv`, `project_print`, `embed_open`, `embed_copy`, `reminder_signup`. Mark `embed_copy` and `reminder_signup` as key events.
