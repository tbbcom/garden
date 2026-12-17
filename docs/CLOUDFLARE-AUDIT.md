# Cloudflare audit: homegardenlot.com

_Checked 17 Dec 2026 against the live zone (read-only API calls; nothing was changed). Plan: Free. Origin: GitHub Pages (Actions deploy), proxied by Cloudflare._

**Hosting note:** the site runs on **GitHub Pages**, not Cloudflare Pages. GitHub Pages ignores `_headers` and `_redirects`. The build still writes both (`_site/_headers`, `_site/_redirects`) so a later move to Cloudflare Pages is a 10-minute job, but **today the headers and cache rules below must be set in the Cloudflare dashboard**.

## Status at a glance

| Area | Setting | Live value | Verdict |
|---|---|---|---|
| TLS | SSL/TLS mode | Full (strict) | ✅ |
| TLS | Always Use HTTPS | On | ✅ |
| TLS | Minimum TLS | 1.2 | ✅ |
| TLS | HSTS | **Off** | ⚠️ Turn on (step 1) |
| Canonical host | apex → www 301 (Single Redirect) | On, keeps path | ✅ |
| Canonical host | tools.* → www 301 | On | ✅ |
| Trailing slash | `/stud-calculator` → `/stud-calculator/` | 301 (GitHub Pages) | ✅ |
| Bots | Bot Fight Mode | Off | ✅ (keeps Googlebot/Bingbot/Pinterest unchallenged) |
| Bots | Block AI bots | Disabled | ✅ |
| Bots | **Managed robots.txt** | **On: blocks ChatGPT-User, Claude-User, Perplexity-User, Google-Agent, GPTBot, ClaudeBot, Google-Extended** | ❌ Fix (step 2) |
| Security | Security Level | Medium | ✅ |
| Security | Browser Integrity Check | **On** | ⚠️ Turn off (step 3) |
| Security | WAF custom rules | **None** | ⚠️ Add 2 (step 4) |
| Speed | Rocket Loader | Off | ✅ keep off |
| Speed | Brotli / HTTP/3 / 0-RTT / Early Hints | On | ✅ |
| Speed | Email Address Obfuscation | **On** | ⚠️ Turn off (step 3) |
| Speed | Tiered Cache | **Off** | ⚠️ Turn on Smart Tiered Cache (free) |
| Speed | Cache rule "Cache www pages" | Edge 2 h, browser = origin (GitHub sends 10 min) | ✅ HTML; ⚠️ assets (step 5) |
| Indexing | Crawler Hints | On | ✅ |
| Indexing | IndexNow | Sent by the Deploy www workflow on every changed page | ✅ |
| Headers | nosniff, Referrer-Policy, Permissions-Policy | **Missing** | ⚠️ Add (step 6) |

---

## 1. HSTS (2 min)
**SSL/TLS → Edge Certificates → HTTP Strict Transport Security → Enable.**
- Max-Age: **12 months** (31536000) · Include subdomains: **On** · Preload: **Off** (only after 3 months without problems) · No-Sniff header: **On**.
- Safe because every host (apex, www, tools) already serves HTTPS with a valid certificate.

## 2. Unblock AI answer engines in robots.txt (2 min) — highest SEO impact
The live `/robots.txt` starts with **Cloudflare's managed block**, not the file this repo builds. It disallows the *user-triggered* fetchers that ChatGPT, Claude, Perplexity and Gemini use when someone asks a question and the assistant opens your page to cite it. That directly cancels the AEO work (llms.txt, quick answers, FAQ schema).

**Security → Bots → "Instruct AI bot traffic with robots.txt"** (also shown as *AI Crawl Control → Robots.txt*): set to **Off**, or choose the policy that only adds `Content-Signal` lines (keep `ai-train=no` if you want to refuse training).

After the change, `https://www.homegardenlot.com/robots.txt` should be:
```
User-agent: *
Allow: /

Sitemap: https://www.homegardenlot.com/sitemap.xml
```
Want to keep refusing **training** crawlers only? Add these to `robots.txt` in `scripts/site/build.mjs` instead of using the managed file (training ≠ citation):
```
User-agent: GPTBot
User-agent: CCBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: meta-externalagent
Disallow: /
```
Never block: `Googlebot`, `Bingbot`, `Applebot`, `DuckDuckBot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Perplexity-User`, `Claude-SearchBot`, `Claude-User`, `Pinterestbot`.

Verify: AI Crawl Control → Crawlers shows these as **Allowed**; then in Bing Webmaster Tools → URL Inspection fetch a page.

## 3. Remove page-weight and false-positive risks (2 min)
- **Scrape Shield → Email Address Obfuscation: Off.** It injects `email-decode.min.js` on any page with an address; the site uses a contact form, not raw emails.
- **Security → Settings → Browser Integrity Check: Off.** It can challenge legitimate fetchers with unusual headers (feed readers, Pinterest, IndexNow verification, AI user agents). The WAF rule below blocks the real junk instead.
- **Keep Off:** Rocket Loader (it delays the calculators' scripts and hurts INP), Bot Fight Mode, "I'm Under Attack" (only during an active DDoS).
- **Caching → Tiered Cache → Smart Tiered Caching: On** (free; fewer origin hits to GitHub Pages, faster cold pages abroad).

## 4. WAF custom rules (free plan: 5 rules) (5 min)
**Security → WAF → Custom rules → Create rule.** Order matters: allowlist first.

**Rule 1 — Skip for verified bots**
- Expression:
  ```
  (cf.client.bot) or (cf.verified_bot_category in {"Search Engine Crawler" "AI Search" "AI Assistant" "Feed Fetcher" "Page Preview" "Monitoring & Analytics"})
  ```
- Action: **Skip** → all remaining custom rules, Rate limiting rules, Managed rules, Super Bot Fight Mode. Log: on.

**Rule 2 — Block exploit probes (a static site has none of these)**
- Expression:
  ```
  (http.request.uri.path contains "/wp-") or (http.request.uri.path contains "xmlrpc.php") or (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (http.request.uri.path contains "/vendor/phpunit") or (http.request.uri.path contains "/cgi-bin") or (ends_with(http.request.uri.path, ".php")) or (http.request.uri.path contains "/.aws") or (http.request.uri.path contains "/config.json")
  ```
- Action: **Block** (returns 403 at the edge: zero origin load, and Google never crawls these URLs because nothing links to them).

## 5. Cache rules for assets (3 min)
**Caching → Cache Rules → Create rule** (place it **above** "Cache www pages"):
- Name: `Versioned assets: 1 year`
- Expression:
  ```
  (http.host eq "www.homegardenlot.com" and starts_with(http.request.uri.path, "/assets/") and http.request.uri.query contains "v=")
  ```
- Cache eligibility: Eligible · Edge TTL: **Override, 1 year** · Browser TTL: **Override, 1 year**.

Safe because the build now adds a content hash to every site script (`/assets/hgl.js?v=1a2b3c…`): a changed file gets a new URL, so a long cache never serves stale code. Keep the existing "Cache www pages" rule (2 h edge for HTML); the deploy workflow purges the cache after each release.

Optional second rule `Images: 30 days`: `starts_with(http.request.uri.path, "/images/")` → Edge 30 days, Browser 7 days.

## 6. Security headers (Transform Rule) (3 min)
**Rules → Transform Rules → Modify Response Header → Create rule** · Expression: `(http.host eq "www.homegardenlot.com")` · **Set static**:

| Header | Value |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), payment=(), usb=(), browsing-topics=(), geolocation=(self), clipboard-write=(self)` |

Do **not** add `X-Frame-Options` site-wide: `/embed/*` pages must stay frameable by other sites (that is the backlink engine). If you want it, add a second rule for `not starts_with(http.request.uri.path, "/embed/")` with `X-Frame-Options: SAMEORIGIN`.

Preview hosts: `preview.homegardenlot.com` (the old CNAME in this repo) didn't answer during this audit; delete its DNS record if it's unused. If you keep it, add a rule for `(http.host eq "preview.homegardenlot.com")` → set `X-Robots-Tag: noindex, nofollow`. The preview build already sends `noindex` and a blocking robots.txt.

## 7. Verify (5 min)
```
curl -sI https://homegardenlot.com/stud-calculator | grep -i location      # → https://www.homegardenlot.com/stud-calculator/
curl -sI https://www.homegardenlot.com/ | grep -iE "strict-transport|x-content-type|referrer-policy"
curl -s  https://www.homegardenlot.com/robots.txt | head                      # no ChatGPT-User / Claude-User disallow
curl -sI "https://www.homegardenlot.com/assets/hgl.js?v=test" | grep -i cache-control
curl -s -o /dev/null -w "%{http_code}\n" https://www.homegardenlot.com/wp-login.php   # → 403
```
Then: Google Search Console → URL Inspection → Test live URL on one guide and one calculator (both should be "URL is available to Google"), and Security → Events should show no challenges for Googlebot or Bingbot.

## What lives in the repo (no dashboard needed)
- Canonical tags, `noindex` on search/archives/project list, sitemap, feed, robots.txt, `llms.txt`, `llms-full.txt`: `scripts/site/build.mjs`.
- 301 redirects for moved URLs: `scripts/site/cloudflare-rules.mjs` (Deploy www → *apply_redirects*); also emitted to `_redirects`.
- IndexNow after each deploy and a full cache purge: `.github/workflows/deploy-www.yml`.
- Google Indexing API: **not used on purpose.** Google only allows it for job postings and livestream pages; using it for articles breaks its terms. Google picks up changes through the sitemap `lastmod` and Search Console.
