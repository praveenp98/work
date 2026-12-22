# Rocco features: one inventory (Dec 22, 2026)

Every customer-facing feature, what the seller sees, which plan has it, its honest status and where it lives. For marketing (demo scripts, posts, threads). **Status comes from `lib/status.ts`; prices from `lib/facts.ts` / `lib/pricing.ts` / `lib/tier.ts` / `lib/makeover.ts`.** If either file changes, change this page the same day.

## How to read the status column

| Tag | Meaning (lib/status.ts) | What a demo may show |
|---|---|---|
| **Live** | made live in a US account | the change being approved and made (on the demo account, labelled) |
| **Dry-run** | passed Amazon's dry-run checks, not yet run on a live customer account | the plan, the reason, the Approve screen. Never "Done in Amazon" on a real account. Say "checked with Amazon, not yet run on a customer account" |
| **Built** | built with Amazon's check before each send, never sent on a real account | making the thing (images, page) and the preview. Never "published" |
| **Read-only** | reads and writes down only, never changes Amazon | everything it shows |
| **Works (no Amazon change)** | not in lib/status.ts because it never writes to Amazon: free tools, plans, file reads | everything it shows |
| **Off** | built, switched off | nothing; mention only as "coming" if at all |
| **Early** | early access | say "early access" |

Marketplaces outside the US and Vendor Central: **early access** (changes verified live in the US only). Every claim below is about the US unless it says otherwise.

## Plans and prices (from lib/facts.ts, Dec 22)

| Plan | Price | Who |
|---|---|---|
| Hire Rocco | $279/mo or $2,790/yr; whole team; 3 Amazon accounts, +$49/mo per extra account; 10 listing makeovers included | brand owners |
| Rocco Reseller | $99/mo or $990/yr | arbitrage, online-retail, wholesale |
| Rocco Agency | per account per month: $149 (10+) / $119 (25+) / $99 (50+) billed yearly, or $179 / $143 / $119 monthly; min 10 accounts | agencies |
| Rocco Listings | $49/mo or $490/yr; 3 listings on the calendar (+$2/mo per extra listing); 1 full makeover a month | brands who only want listings |
| Rocco Logs | $39 per account/mo or $390 per account/yr; min 5 accounts | anyone running several tools |
| Launch kit | $49 once, one new product | new products |
| A+ skill / listing makeover | $19 per listing (included makeovers first) | anyone in Claude |
| Extra brand video | $10 once (when it's switched on) | Hire Rocco, Agency |

14-day money-back guarantee on plans. Flat prices, never a % of ad spend. Free: connect and look (read-only), the 10 tools at /free, the AI shopping check, the 90-day launch plan.

## The inventory

Plans: **H** = Hire Rocco, **A** = Agency, **R** = Reseller, **L** = Listings, **G** = Logs. Source: `lib/tier.ts` `can()` / `FULL_ONLY` / `ONLY`, `lib/dash-nav.ts`.

### Ads

| # | Feature | What the seller sees | Plans | Status | Lives in | One-line proof a demo can show | Script |
|---|---|---|---|---|---|---|---|
| 1 | Today's jobs: block wasted searches, bid changes | Each morning a ranked list of fixes, each with the reason ("spent $60, never sold"). Approve → made in Amazon → result checked later → Undo | H, A | **Live** (bids + negatives, US) | `/w/<token>` (Today); connector `todays_jobs` | On /demo: open a job, read its reason, tap Approve, see it logged | [today-jobs](demo-scripts/today-jobs.md) |
| 2 | Budgets, placements, budget schedule, budget pacer | Budget shifts to winners, "budget runs out at 1 PM" warning, Placement Boost, day-of-week / hour budget rules | H, A | **Dry-run** | Today's jobs, "More from Rocco" | The job card with its reason and the old → new value, before approval | [ad-depth](demo-scripts/ad-depth.md) |
| 3 | New campaigns from winners | Searches that sell → their own exact campaign; winning ASINs → product-targeting campaign; old ad group blocked | H, A | **Dry-run** | Today → New campaigns | The job listing which searches move and why | [new-campaigns](demo-scripts/new-campaigns.md) |
| 4 | Launch ads for products with none | "No ads · Launch ads →" on Products; Amazon's suggested keywords, bid ceiling worked back from price; Pause = Undo | H, A | **Dry-run** | `/w/<token>/products` | The keyword list with Amazon's suggested bids and the ceiling | [new-campaigns](demo-scripts/new-campaigns.md) |
| 5 | Searches to rank for | Brand Analytics searches that fit the title and you don't bid on → one "Rocco - Rank" exact campaign | H, A | **Dry-run** | Today → New campaigns (weekly) | The R/K list with search volumes | [new-campaigns](demo-scripts/new-campaigns.md) |
| 6 | Competitors to target | Competitor pages from your own ad data + pasted ASINs; pre-ticks only where you're ≥5% cheaper; one product-targeting campaign | H, A | **Dry-run** | `/w/<token>/products` | The price check table (you vs them) | [new-campaigns](demo-scripts/new-campaigns.md) |
| 7 | Pro checks | Organic cannibalization, SQP keyword choice, auto targeting groups, brand defense campaign, best child ASIN, SB bids | H, A | **Dry-run** | Today, "More from Rocco" (weekly) | The finding with its numbers ("organic click share 41%") | [ad-depth](demo-scripts/ad-depth.md) |
| 8 | Keyword watch | Your key searches with share ▲/▼ week over week (SQP; ads fallback); "Check my keywords now" | H, A, L | **Works (read only)** | Today → More from Rocco; connector `keyword_watch` | The ▲/▼ list | [listing-rewrite-keywords](demo-scripts/listing-rewrite-keywords.md) |
| 9 | Brand ads: product image ads | Sponsored Brands product collection (3–10 ASINs, headline ≤ 32), keywords from searches that sell, bid ceiling price × 6% × 30% | H, A (Brand Registry) | **Dry-run** | `/w/<token>/brand-ads`, public `/brand-ads` | The plan: headline, products, keywords, bid ceiling | [brand-ads](demo-scripts/brand-ads.md) |
| 10 | Brand ads: video | 15 s video from the real product photo | H, A | **Off** (no video provider key) | same | Nothing. Don't show or promise it | [brand-ads](demo-scripts/brand-ads.md) |
| 11 | Tidy campaigns | Names, portfolios, idle campaigns in one scan | H, A | **Dry-run** (campaign updates) | `/w/<token>/tidy` | The scan result | (no script; mention only) |

### Listings

| # | Feature | What the seller sees | Plans | Status | Lives in | One-line proof | Script |
|---|---|---|---|---|---|---|---|
| 12 | Listing calendar | 12-month strip of moments; per product: searches vs what the listing says, locked title words, re-ordered bullets, new bullet, search terms diff; tick → put live → Undo; result after 14/28 days | H, A, L | **Dry-run** (listing writes) | `/w/<token>/listings`; public `/listings`; connector `listing_calendar`, `listing_month_prepare` → `listing_month_publish` | The "what shoppers searched vs what your listing says" table and the bullet diff | [listing-calendar](demo-scripts/listing-calendar.md) |
| 13 | Rewrite it with Rocco | Copy written from the searches that sell the product → live with Undo | H, A, L | **Dry-run** | `/w/<token>/products`; connector `listing_copy_draft` → `listing_copy_publish`, `listing_undo` | The draft next to the current bullets | [listing-rewrite-keywords](demo-scripts/listing-rewrite-keywords.md) |
| 14 | AI shopping check (free) | 20 questions shoppers ask AI about this kind of product; answered / partly / not, with the exact words quoted; fixes | everyone, free | **Works (no Amazon change)** | public `/tools/ai-shopping-check`; connector `ai_shopping_check` | Paste a product, get the score with quotes | [ai-shopping](demo-scripts/ai-shopping.md) |
| 15 | Product details AI reads | Empty catalog fields shoppers ask AI about; suggestions only when the listing says it; fill empty fields only, each with Undo | H, A, L | Check **read only so far**; fill **Dry-run**. Needs the DataDoe catalog table on (on for Praveen's org since Dec 22; not yet run on a real product) | `/w/<token>/ai-shopping` | The empty-field list with quoted suggestions | [ai-shopping](demo-scripts/ai-shopping.md) |
| 16 | Listing & A+ image studio | Listing images 2–7 and a full A+ page (10 images, 5 modules) from the product's own photos; brand page link read for look; Download all; review link | H, A, L (image studio needs a paid plan + connected account) | Making + downloading **works today**; putting images into slots and publishing A+ **Built, not yet run live** | `/w/<token>/images` | Images rendering, "Download all .zip", "Get a review link" | [image-studio](demo-scripts/image-studio.md) |
| 17 | Any Amazon product link (preview) | Paste a link/ASIN → listing + A+ images as a preview, never put on an account | H, A, L | **Works (preview only)** | `/w/<token>/images` (link mode) | Paste a public link, get preview images | [image-studio](demo-scripts/image-studio.md) |
| 18 | Write it for me (new product) | Add photos → 3 titles, 5 bullets, search terms; no Amazon listing needed | H, A, L | **Works (no Amazon change)** | `/w/<token>/images` (link mode) | The 3 titles + 5 bullets appearing | [image-studio](demo-scripts/image-studio.md) |
| 19 | Share for review | Review link: copy + images + Download all + comments per part | H, A, L | **Works** | studio → "Get a review link" → `/review/<ws>/<key>` | A teammate's comment on one image | [image-studio](demo-scripts/image-studio.md) |
| 20 | A+ skill in Claude | In Claude: plan → make images (page shown in the chat) → prepare ($19 link or confirm id) → publish after yes → Undo | anyone with Claude; 1 free preview listing; $19 per listing to publish | Plan + images in chat **work**; publish **Built, not yet run live** | connector `aplus_*`; `/aplus-skill`, skill zip | The A+ page appearing inside the Claude chat | [aplus-skill](demo-scripts/aplus-skill.md) |
| 21 | Launch kit | For a product not on Amazon yet: copy, images, A+, a Day-N 90-day plan (4 phases, bid ceiling from price), a before-you-ship checklist; hand-off to the live listing | $49 once (any team with a connected account); free plan + checklist at `/launch` | Plan + checklist **work (free)**; images **download today**; putting parts live **Dry-run** (copy) / **Built** (images, A+) | public `/launch`, `/w/<token>/launch-kit`; connector `launch_plan` | Type a price and launch date on /launch, get the dated plan with the bid ceiling | [launch-kit](demo-scripts/launch-kit.md) |

### Stock, price, reseller

| # | Feature | What the seller sees | Plans | Status | Lives in | One-line proof | Script |
|---|---|---|---|---|---|---|---|
| 22 | One-tap restock plan | "Restock 2 products before they run out", editable quantities (~60 days of sales minus stock and inbound) → shipment plan created in Amazon → finish in Send to Amazon | H, A, R | **Not yet run live** (first live test pending; lib/status.ts counts it with the dry-run writes) | Today's jobs | The restock card with quantities | [restock](demo-scripts/restock.md) |
| 23 | Buy Box check + price match | Won / shared / lost per SKU; match price inside your min/max; repricer spotted → read-only with the reason | H, A, R | **Dry-run** (prices); the check itself reads live | Today → "Buy Box & stock" card | The card: lost SKUs and why | [reseller](demo-scripts/reseller.md) |
| 24 | Aged stock | Units past 180 days + Amazon's estimated fees; drop price 10% or a removal order | H, A, R | **Dry-run** | same card | The aged units and the fee estimate | [reseller](demo-scripts/reseller.md) |
| 25 | Sourcing ROI check | Paste ASIN + buy cost → profit, ROI, Buy / Thin / Skip from Amazon's own fee quote | H, A, R | **Works (reads only)**. Free public version hidden (no public account set) | `/w/<token>/sourcing` | A pasted list turning into Buy / Skip verdicts | [reseller](demo-scripts/reseller.md) |
| 26 | Invoice vault | Upload invoices → Claude reads → matched to ASINs → sold vs invoiced gaps → per-ASIN PDF pack | every paid plan | **Works (no Amazon change)** | `/w/<token>/invoices` | An ASIN showing "sold 140, invoiced 120" | [reseller](demo-scripts/reseller.md) |

### Watch, prove, report

| # | Feature | What the seller sees | Plans | Status | Lives in | One-line proof | Script |
|---|---|---|---|---|---|---|---|
| 27 | Change log + results + Undo (Rocco's own changes) | What changed, why, who approved, the result 7 days (blocked search) / 14 days (bids, budgets, campaigns) later; Undo button | every paid plan | **Works** (records live changes; results need the 7/14 days) | `/w/<token>/log`, `log.csv` | A logged change with who approved it and its Undo button | [today-jobs](demo-scripts/today-jobs.md) |
| 28 | Rocco Logs | One log of every change from every tool: Rocco, Amazon's own ads history, ads settings history (incl. Sponsored Display, "seen between" two checks), daily listing snapshot, promotions, weekly A+, changes other AI tools report (`log_change`, Claude Code hook); filters, alerts, CSV/JSON/Markdown, monthly client report; Put it back (paid) | G (also in every plan) | **Read-only** (never changes Amazon; Put it back is an approved Action, dry-run). The Dec 21 extra feeds haven't had their first live run yet | `/w/<token>/log`, public `/logs`, `/logs/setup`; connector `account_log`, `account_log_summary`, `log_change` | "Outside Rocco" rows: a change some other tool made, found and labelled | [rocco-logs](demo-scripts/rocco-logs.md) |
| 29 | Before Rocco history | On connect: Amazon's ads change history read ("last change by hand 34 days ago") | every plan + free look | **Works (read)** | free first look, change log | The "Before Rocco" section | [free-first-look](demo-scripts/free-first-look.md) |
| 30 | Analytics, Report | Trends per range; a printable account report | H, A, R | **Works (read)** | `/w/<token>/analytics`, `/report` | (supporting shots only) | — |
| 31 | Account health | Account health and brand defense page | every plan | **Check before filming** (the health-alerts answer page waits on Seller Performance in DataDoe + a live test) | `/w/<token>/health` | — | — |

### How you use it

| # | Feature | What the seller sees | Plans | Status | Lives in | One-line proof | Script |
|---|---|---|---|---|---|---|---|
| 32 | Free first look | Connect Amazon free (DataDoe, Amazon's own sign-in); history, plan, profit, analytics, read-only jobs; pay at the first approved change | everyone | **Works (read-only)** | `/start`, every "Connect your Amazon · free" button | The jobs list with "Hire me to make these changes" | [free-first-look](demo-scripts/free-first-look.md) |
| 33 | Rocco connector in Claude / ChatGPT | `todays_jobs` → pick codes → `prepare_changes` (exact list, 15-min id) → yes → `make_changes`; `undo_change`; plus listing, calendar, log, A+, launch and AI-check tools | every plan (tools follow the plan) | Reads **work** (OAuth checked Dec 22). **No live change has been made from a chat yet** | `https://rocco.works/mcp/login`, `/connector` | Claude listing today's jobs and the exact change list from prepare_changes | [connector](demo-scripts/connector.md) |
| 34 | Ask Rocco + texts | Ask on the dashboard; morning ping on iMessage / WhatsApp; approve by text (YES G1) once jobs were reviewed on the site | H, A, R | Dashboard Ask **works**. Texting: built, LoopMessage key set in Vercel (Dec 3); **confirm a live text before filming**. Slack: hidden (keys missing) | Today → Ask Rocco; "Ping me" | A question answered from the account's numbers | [texting](demo-scripts/texting.md) |
| 35 | Autopilot levels | Approve every move (default), or let small moves inside limits run | H, A | Opt-in; same status as the job it runs | Today → settings | The level picker | [today-jobs](demo-scripts/today-jobs.md) |
| 36 | Rocco Agency | All clients queue, one login, teammates with named approvals, weekly client report per account | A | Same status as each job; queue + report **work (read)** | `/w/<token>/queue`, `/agency` | The All clients queue | [agency](demo-scripts/agency.md) |
| 37 | Ten free tools | Roast, Leak Detector, Agency Audit, Second Opinion, Wrapped, Am I Overpaying, Health Check, What Worked, Could I Fire My Agency, Rocco Watches; files read in the browser | everyone, free | **Works (no Amazon change)** | `/free`, `/tools/*` | "Try it with a sample account" → grade + findings | [free-tools](demo-scripts/free-tools.md) |
| 38 | Vendor Central | Vendor page | early | **Early access** | `/w/<token>/vendor` | — | — |

## Recording rules (all scripts)

- **Data:** the public `/demo` (made-up brand, labelled "Demo account · made-up brand and numbers"), public pages, or a made-up workspace with fixture data. **Never Habit Nest, never a client account.** `/demo/brand-ads` uses Habit Nest photos: don't film it until it's rebuilt on a made-up product.
- **No live change on screen that hasn't happened.** "Done in Amazon" only for bids and negatives, and only on the labelled demo account.
- Every number on screen comes from the screen. Sample numbers say "sample account" or "demo account".
- No Amazon trademarks in our names; "Amazon" only as the marketplace. Don't name Amazon's shopping assistant.
- Founder line (lib/founder.ts): Veen "manages Amazon ad accounts every day and automated the repetitive part of that job". No "my brand" story, no case study, no customer results.
- Say "nothing changes until you say so", not "never changes without asking" (autopilot is opt-in).
