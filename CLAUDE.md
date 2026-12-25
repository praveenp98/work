# CLAUDE.md: project memory for Claude Code

Read this first in every session. Then read `docs/PROGRESS.md` (latest entries at the top) before doing anything.

## What this repo is
Praveen's workspace for the **Ship or Die $100K Hackathon** (Nov 16 – Dec 16, 2026, profit-scored, solo entry).
Chosen product: **Amazon Brain** — a hosted MCP server + mascot that runs an Amazon account alongside Claude/ChatGPT connectors (see STATUS below).

> **STATUS (Dec 24, 2026): new direction = the tactics library (`/tactics`, docs/TACTICS.md): 52 sourced tactics for brands, resellers, agencies, vendors; 13 free, the rest opened by pasting the post you came from (`content/tactics/posts.json`); connector tool `amazon_tactics`. $29/mo or $290/yr (`ws.tactics`, an add-on, `hasLibrary`, /tactics/welcome); Dodo products and Vercel ids set, no real purchase tested yet.**
>
> **STATUS (Dec 23, 2026): home page v3 pitches the Rocco connector: copy-prompt hero → `/setup.md`, every product as a prompt card (`lib/home-mcp.ts`, `where` must stay true, test `lib/home-mcp.test.ts`), email capture `prompt-pack`, logo-left header. Brand ads + Buy Box price match are not connector tools yet.**
>
> **STATUS (Dec 22, 2026, night): free checks run in Claude (`lib/claude-prompts.ts`, skill `skills/rocco-amazon-check`); AI search: `lib/ai-traffic.ts` (AI referrals `ai:<engine>` in funnel, `ai_bot_visit` in PostHog via proxy.ts), research docs/AEO-RESEARCH-2026-12.md, compare pages for Amazon Seller Assistant + Selling Partner plugin.**
>
> **STATUS (Dec 22, 2026, later): every live/dry-run claim reads `lib/status.ts`; facts + all prices in `lib/facts.ts` (llms, help, /press, /faq, /security, /changelog). Change status only after a real account test. Report: docs/FIX-PLAN-2026-12-22.md.**
>
> **STATUS (Dec 22, 2026): AI shopping page `/w/<token>/ai-shopping`: product details AI reads (`lib/ai-details.ts`, `lib/ai-details-account.ts`: product type definition + DataDoe "Product Catalog by ASIN (Raw JSON)" → empty catalog fields, quoted suggestions, fill empty only with Undo) + the questions check (moved from Products). Needs that DataDoe table switched on.**
>
> **STATUS (Dec 21, 2026, night 6): Brand ads `/w/<token>/brand-ads` (`lib/sb-ads.ts`, `app/api/w/brand-ads`, docs/BRAND-ADS.md): SB video (product photo → first frame → Higgsfield 15 s video → Amazon asset check → campaign) + SB product collection ad; bids price × 6% × 30%; Pause = Undo; formats dry-run validated, not run live. Hire Rocco + Agency only, 2 videos/account/mo, extra video $10 (`DODO_PRODUCT_ID_EXTRA_VIDEO`, `ws.brandVideos`); needs `HIGGSFIELD_KEY` in Vercel.**
>
> **STATUS (Dec 21, 2026, night 5): Listings = 3 listings + 1 makeover/mo ($49, ~73%), extra listings $2/listing/mo (`DODO_PRODUCT_ID_EXTRA_LISTING`, `ws.extraListings`, `calProducts`). Launch kit plan = Day N in 4 phases with bid ceiling `launchBids` (price × 7% CVR × 35% ACoS; $38 → $0.93), progress + ticks. Calendar: junk filter, 5-day lead, resolutions. Shared `components/Waiting.tsx` on slow buttons.**
>
> **STATUS (Dec 21, 2026, night 4): Today = headline → jobs → Results → Ask Rocco; everything else in a closed "More from Rocco" drawer. Phone fixes: `<select>` max-width (was widening pages to 834px), review page root class `rvb` (`.rv` is the scroll-reveal class), More sheet = scrollable tile grid.**
>
> **STATUS (Dec 21, 2026, night): listing calendar uses searches from tools connected in Claude (`listing_month_prepare` `outside_searches`), US holidays (`usHolidays`, listing only) and the seller's own yearly events (`ws.amazon.listingEvents`, `OwnEvents.tsx`, `listing_event_add`); SQP + Brand Analytics lead otherwise.**
>
> **STATUS (Dec 21, 2026, late): prices live in code (80%+ margin): Rocco Listings $49/mo · $490/yr (`ws.tier = "listings"`, /listings), Rocco Logs $39/account/mo · $390/yr min 5 (`"logs"`, /logs, seats), Launch kit $49 once (= one makeover credit, no plan). No daily jobs on either (`jobsIncluded`). Dodo products created Dec 21, ids in Vercel (docs/DODO-SETUP.md). Logs now also read SD/settings snapshots, promotions, weekly A+.**
>
> **STATUS (Dec 21, 2026): four new products live in code: Rocco Logs (every change from every tool: Amazon ads history + listing snapshot diff + `log_change` self-report / Claude Code hook; `/w/<token>/log`, `/logs/setup`, table `log_entries`), Listing calendar (`/w/<token>/listings`, SQP + BA + season, approve + Undo, own cron), AI shopping check (free `/tools/ai-shopping-check`, score only counts literal quotes, no rank claims), Launch kit (`/launch`, `/w/<token>/launch-kit`). Theme v2 "control room" in `app/theme.css` (tokens in globals.css :root; `marketing/brand/tokens.ts` must match). Prices unchanged.**
>
> **STATUS (Dec 17, 2026): DataDive-inspired builds on official data only: Products page "Rewrite it with Rocco" (copy from the searches that sell the product → live with Undo, `lib/listing-write.ts`), Keyword watch card with "Check my keywords now" (SQP share ▲/▼, ads fallback, `lib/rules/keyword-watch.ts`, `/api/w/keywords`, `ws.amazon.keywordWatch`), connector tools `keyword_watch`, `listing_copy_draft` → `listing_copy_publish`, `listing_undo`, `rocco_usage` (`lib/mcp/listingTools.ts`). No organic rank number (would need scraping).**
>
> **STATUS (Dec 16, 2026): outbound lead engine (`lib/outbound/engine.ts`, `scripts/leads/`, docs/LEAD-ENGINE.md): intent signals (hiring an Amazon role from Supabase `hiring_leads`, Shopify brands with an Amazon app from StoreRadar, LinkedIn engagement via Gojiberry once its key works) → free Monid people + email → scored → 3 Smartlead DRAFT campaigns (hire / A+ / agency). Nothing sends until Praveen approves; postal address and Rocco-owned mailboxes still needed.**
>
> **STATUS (Dec 16, 2026, night): share for review: studio → "Get a review link" → `/review/<ws>/<key>` (copy + images + Download all .zip + comments per part, `lib/review.ts`, `/api/review`); downloads go straight to storage (`?download=`).**
>
> **STATUS (Dec 16, 2026, evening): Rocco writes listings for new products: in link mode add photos → "Write it for me" → 3 titles, 5 bullets, search terms (`lib/listing-copy.ts`, op `write_copy`); no link needed for a product not on Amazon yet. Free for now.**
>
> **STATUS (Dec 16, 2026): image studio "Any Amazon product link (preview only)": paste a link/ASIN → Rocco reads that one page (`lib/amazon-page.ts`) → listing + A+ images as a preview (`link-<ASIN>`, never put on an account; typed-in fallback when Amazon blocks).**
>
> **STATUS (Dec 14, 2026, later): A+ skill in Claude (`lib/mcp/aplusTools.ts`, `skills/rocco-aplus`, /aplus-skill): aplus_plan → aplus_make_images (page shown in the chat + preview link) → aplus_prepare_publish ($19 link per listing first, or confirm id) → aplus_publish after the yes → aplus_undo. One free preview listing without a plan; Hire Rocco keeps 10 included.**
>
> **STATUS (Dec 14, 2026): A+ studio plans a full page: 10 images in 5 Standard modules (banner, 3 features, 4 steps, side images left/right), and reads a brand page link pasted in the note (`lib/brand-site.ts`) to match its look and story; facts stay from the Amazon listing.**
>
> **STATUS (Dec 13, 2026): "Searches to rank for" job (New campaigns): R = Brand Analytics popular searches that fit a product title and you don't bid on, K = Amazon's suggested keywords not yet bid on; approve = one "Rocco - Rank" exact campaign, Undo pauses (`lib/rules/rank.ts`, `lib/rank-data.ts`). Weekly with pro checks; Brand Analytics and SQP are on in DataDoe (Dec 19).**
>
> **STATUS (Dec 9, 2026, evening): the Rocco connector (MCP) reads today's jobs and makes approved ones in Amazon: `todays_jobs` → seller picks codes → `prepare_changes` (exact list + one-time 15-min id) → seller says yes → `make_changes`; `undo_change` puts one back. Same gateway as the dashboard (`lib/make-approved.ts`, `lib/today.ts`).**
>
> **STATUS (Dec 9, 2026): Competitors to target (Products page): price check vs competitor pages from the product's own ads + pasted ASINs, pre-ticks only pages where it's ≥5% cheaper, one-tap product-targeting campaign, Pause = undo (`lib/competitor-targets.ts`). Rating/reviews wait on DataDoe.**
>
> **STATUS (Dec 8, 2026, late night): Invoice vault (/w/<token>/invoices, every paid plan, main nav for resellers): upload invoices → Claude reads → matched to ASINs → sold vs invoiced gaps → per-ASIN PDF pack the seller uploads. Private bucket, kept until deleted, no retailer logins.**
>
> **STATUS (Dec 8, 2026, evening): jobs grouped in fixed sections, judged on ACoS/TACoS vs target; per-row results after every live write; stricter blocking; coupons + Brand Tailored Promotions as steps.**
>
> **STATUS (Dec 8, 2026): home page (/) speaks to all four buyers: brands, agencies, resellers, vendors (lib/home-personas.ts). Every claim on it must be true today.**
>
> **STATUS (Dec 7, 2026): connect-first onboarding. Every CTA = "Connect your Amazon · free" (DataDoe named as the connection partner); the free first look loads everything read-only (history, plan, profit, analytics); checkout opens at the first approved change for the plan picked (`ws.audit.plan` → `hireUrl`). Image studio runs on Gemini (`lib/gemini.ts`); $19 makeover needs `DODO_PRODUCT_ID_MAKEOVER`.**
>
> **STATUS (Dec 3, 2026): third product "Rocco Agency" (/agency): per Amazon account per month, 10+ $149 / 25+ $119 / 50+ $99 billed yearly ($179 / $143 / $119 monthly), min 10, `ws.tier = "agency"`, `ws.seats` = accounts paid for (Dodo checkout quantity). Six Dodo products created and set in Vercel (Dec 3); agency checkout goes through Dodo Checkout Sessions (`/api/checkout/agency`) for the exact quantity.**
>
> **STATUS (Dec 3, 2026): second product "Rocco Reseller" $99/mo or $990/yr (/reseller, lib/tier.ts) for arbitrage and wholesale sellers; Dodo products created and set in Vercel (Dec 3); live.**
>
> **STATUS (Nov 25, 2026): rocco.works sells "Hire Rocco": $2,790/yr or $279/mo (flat, no price ladder; vs Dr. PPC $299 + 2% of spend), 14-day money-back guarantee (`GUARANTEE_DAYS`, lib/guarantee.ts), pay at signup → connect Amazon (DataDoe) → today's jobs approved in one tap and made in Amazon. Left for Praveen: Dodo yearly + monthly products (docs/DODO-SETUP.md), DataDoe Settings → Actions + retention (docs/FOUNDER-TEST.md, docs/COSTS.md), LoopMessage keys, founder test on Habit Nest.**

## Source-of-truth files
| File | Purpose |
|---|---|
| `amazon-seller-copilot-prd.md` | The PRD: product map, pricing, GTM (outbound + SEO/AEO), tech plan, 30-day plan. **Follow it.** |
| `100k-hackathon-ideas.md` | All ideas considered and why they were dropped/parked. Don't revive dropped ideas without asking. |
| `docs/PRICING-MODEL.md` | **Pricing (approved, live):** $2,790/yr or $279/mo, 14-day guarantee. |
| `docs/DODO-SETUP.md` | **Payments:** Dodo products (one-time, license keys), env vars, test purchase, TrustMRR. |
| `docs/MOAT.md` | Moat (memory/proof, benchmarks, audience, personality), Rocco Daily content format, conversion levers. |
| `docs/POLAR-SETUP.md` | Obsolete (Polar can't onboard individuals in India). |
| `docs/LAUNCH-SETUP.md` | Brand/domain shortlist, pre-warmed email infra, lead list sources, budget. |
| `docs/AMAZON-BRAIN-PLAN.md` | **Current plan v2:** $50K math, two lanes (Amazon MCP + no setup), mascot, 12 distribution engines, email, testing loop. |
| `docs/KILL-MEMO-HOMEBUYER.md` | Homebuyer Case Builder killed for contest (market ~20K filers/yr). |
| `docs/HIGGSFIELD.md` | Higgsfield: kill as product wrapper; keep as ad-creative engine. |
| `docs/KILL-MEMO-ADS-TRUSTMRR.md` | Kill memo: TrustMRR-for-ads (Ad Library API can't feed it). |
| `docs/JOBS-TO-AUTOMATE.md` | Latest: jobs AI can automate, scored on reach/convert/market. |
| `docs/HIGH-TICKET-SCAN.md` | High-ticket scan (Homebuyer Case Builder later killed, see kill memo). |
| `docs/SONG-GIFT-COMPETITORS.md` | AI song gift competitors + how to check their ads. |
| `docs/MY-PICK.md` | Claude's own pick to win + the 15-minute decision test. Read first. |
| `docs/EXPLOSIVE-IDEAS.md` | Latest: all old ideas killed; two new viral plays (Shaadi Party Kit, Hackathon Launchpad + Throne). Read first. |
| `docs/ODDS-RANKING.md` | All ideas ranked by honest odds of $15K+ and of winning. |
| `docs/KILL-MEMO-TREND-STUDIO.md` | Kill + fix for Desi AI Trend Studio → AI Shaadi & Occasion Studio. |
| `docs/KILL-MEMO.md` | Why the Amazon idea and its MCP pivot are on hold, plus the open options. Read first. |
| `docs/AMAZON-GAPS.md` | Amazon problems outside the MCP connectors (AI-shopping invisibility, CPSC eFiling, tariffs). |
| `docs/COMPETITOR-DRPPC.md` | Dr. PPC (Full Circle agency) launch: pitch, price, strengths, where Rocco wins, what to do. |
| `scripts/record-demo.js` | Re-records the 2-minute demo film (public/demo/rocco-demo.mp4) from /demo/film. |
| `docs/DEMO-SCRIPT.md` | Demo film v2: word-for-word script, shot list, recording guide, edit plan (Praveen records, Claude edits). |
| `docs/VIDEO-SCRIPTS.md` | Marketing video scripts from sellers' home conversations (spouse, sibling, midnight), hooks, recording notes. |
| `docs/AEO-AUDIT.md` / `docs/aeo/` | AEO audit (OpenAEO method, Dec 9): baseline 0/12 on Claude, who AI recommends and cites instead, ranked fix list, paste-pack for other engines, rerun script. |
| `docs/OUTREACH-AEO.md` | Emails to get Rocco onto the "best Amazon PPC tools" lists AI cites (base, agency, news, follow-up), per-site angles, tracker. |
| `docs/AI-VISIBILITY.md` | Getting Rocco cited in Claude/ChatGPT answers (AEO) + listing Rocco inside Claude/ChatGPT (decision pending). |
| `docs/DIRECTORY-LISTINGS.md` | Claude Connectors Directory + ChatGPT plugin listings (paste-ready), review checklist, pre-submit test. Public docs at /connector. |
| `docs/X-DRPPC.md` | Launch-day posts riding Dr. PPC's launch. |
| `docs/DATADOE-WHITELABEL-REPLY.md` | DataDoe white-label quote + draft reply (milestone deal). |
| `lib/compare.ts` | Data for /compare/<slug> pages (competitor prices, sources, checked dates; incl. Ads Agent, DataDoe + Claude, $49 autopilots, PPC VA, Pacvue). Re-check before quoting. Answers link one via `versus:`. |
| `docs/COMPETITOR-DATADIVE-MCP.md` | DataDive MCP (Dec 17): its 57 tools, what sellers love, where Rocco wins (makes the change), ranked list of what to build. |
| `lib/mcp/listingTools.ts` / `lib/listing-write.ts` / `lib/rules/keyword-watch.ts` | Listing copy + keyword watch (Dec 17): `writeListingField` / `undoListingEdit` = the one listing write path (products route + connector); `copyInput` in lib/listing-copy.ts feeds selling searches; `keywordWatch` (pure) → `ws.amazon.pro[acct].keywords`; connector draft → publish (`ws.mcpCopy`, 30 min, one use). |
| `docs/TRUSTMRR-LISTING.md` | Rocco for sale on TrustMRR (Dec 19, $30K ask): every listing field + deal sheet answers, handover checklist. |
| `docs/BLUE-OCEAN.md` | Blue ocean brainstorm (Dec 21): 8 positioning directions vs the red "Amazon MCP / AI PPC" ocean, filters, first pick to test. |
| `docs/LOGS.md` / `docs/LISTING-CALENDAR.md` / `docs/AI-SHOPPING-CHECK.md` / `docs/LAUNCH-KIT-PRODUCT.md` | The four Dec 21 products: how each works, limits, costs, what's not built. Code: `lib/rules/log*.ts`, `lib/mcp/logTools.ts`; `lib/listing-calendar.ts`, `lib/mcp/calendarTools.ts`; `lib/ai-ready.ts`, `lib/mcp/aiReadyTools.ts`; `lib/launch-kit.ts`, `lib/mcp/launchTools.ts`. |
| `docs/PLAN-3-PRODUCTS.md` | Plan (Dec 21): Rocco Listings = listing calendar (SQP + season, monthly, approve + Undo), launch kit, AI shopping check, Rocco Logs (every change from every tool in one log); offer, landing test, build order, decisions pending. |
| `docs/TACTICS.md` / `content/tactics/*.md` / `lib/tactics.ts` / `lib/tactics-md.ts` / `lib/mcp/tacticTools.ts` | Tactics library: format and checks, who can open what, paste-the-link unlock, how to add a tactic or a post, price proposal. |
| `docs/COMPETITORS.md` | Competitor map, pricing, gaps and positioning. |
| `docs/GTM-PLAYBOOK.md` | All marketing channels, buyer targets per channel, offers, daily rhythm, cold email rules. |
| `docs/E2E-TEST.md` | Ordered end-to-end launch test checklist. |
| `docs/GO-LIVE.md` | Launch checklist: deploy, payments, tracker, env vars (what Praveen must set up). |
| `docs/LAUNCH-KIT.md` | Copy-paste listing text, assets and directory checklist (also live at /press; source `content/launch-kit.json`). |
| `docs/AMAZON-API-APPLICATIONS.md` | Paste-ready Amazon Ads API + SP-API applications (for a text-only Rocco). |
| `docs/BOARDY-STUDY.md` | How Boardy grew + Text Rocco design, and how texting works with Amazon connected in Claude. |
| `docs/X-DAY1.md` | Day-1 X posts for Rocco + Praveen, with UTMs. |
| `docs/IMESSAGE-DATA-PLAN.md` | How iMessage gets real Amazon data (direct API connection, Claude bridge, texted reports) + AI tool layer. |
| `docs/MANAGER-CADENCE.md` | Daily/weekly/monthly Amazon manager jobs vs what Rocco's MCP covers, and build order. |
| `docs/RESTOCK.md` | One-tap restock: what Rocco creates in Amazon, DataDoe Actions to enable, edge cases. |
| `docs/FOUNDER-TEST.md` | Praveen's no-paywall test of the full flow on Habit Nest. |
| `docs/COSTS.md` | Real costs at 100 sellers (upfront vs per account), profit, cheaper options. |
| `docs/ROUTINE.md` | **Praveen's daily / weekly / monthly checks** + admin commands. |
| `docs/LIGHTS-ON.md` | **Praveen's final go-live checklist** (what's pending, in order) + open decisions. |
| `docs/SUPPORT.md` | Predicted support tickets, macros, where to look. Customer help lives in `lib/help.ts` (/help, /llms-full.txt). |
| `docs/AI-USAGE.md` | Every place Claude runs, limits, cost, Amazon-only scope (`lib/prompts/scope.ts`). |
| `docs/ANALYTICS.md` | Hackathon tracker + PostHog setup, funnel events, dashboards to build. |
| `docs/SECURITY.md` | Threat model, what's protected, env vars Praveen must set, kill switch. |
| `marketing/copy/reddit-posts.md` | Reddit playbook + topic briefs (facts, sources, questions). **No paste-ready text:** r/FulfillmentByAmazon bans AI-written posts; Praveen writes every word. Banned on r/AmazonSeller (appeal only). |
| `docs/REDDIT-PLAN.md` | Reddit plan (Nov 25): 30/60/90, sub research method, compliant organic, capped ads test, agency verdict (none before Dec 16), weekly cadence, Inkstreak note. Reddit is not the Dec 16 lever. |
| `docs/PARTNERSHIPS.md` | Partner plan: 20% of every payment for as long as the referred seller stays a paying customer (share set Nov 25, recurring confirmed Dec 3), paid after the 14-day guarantee. Partner types in order (PPC freelancers/agencies first), how to find 30 targets, personal outreach, tracking, maths. |
| `docs/PARTNER-PAGES-PROMPT.md` | Paste-ready build prompt: /partners hub + 3 type pages, noindex /p/[code], `partner` cookie → Dodo metadata (not `ref`), partners tables, /admin/partners payouts, rel="sponsored" links, light static pages. |
| `app/agency` / `lib/tier.ts` `AGENCY` | Rocco Agency: per-account bands, `agencyPrice`, seats selector (`components/agency/AgencyPlans.tsx`); seats + add-on subscriptions in `lib/billing.ts` / `lib/accounts.ts`; `agencyAddUrl` in `lib/paywall.ts`. |
| `lib/tier.ts` / `lib/plan-gate.ts` | Products: "full" (Hire Rocco), "reseller" (Rocco Reseller, $99/mo, $990/yr), "agency" (Rocco Agency, per account; `can()` = everything). `tierOf`, `can(ws, feature)`, `FULL_ONLY`; plan-gate: `refusal()` (402 upgrade), `visibleProposals()` (no ad jobs for resellers). Billing sets `ws.tier` from the Dodo product. |
| `lib/partners.ts` / `lib/partner-db.ts` | Partner program (live): copy + `PARTNER_SHARE` for /partners, /partners/agencies, /tools, /communities, /p/[code]; `proxy.ts` sets the `rocco_partner` cookie; `metadata.partner` at checkout → billing → `partner_referrals`; /admin/partners approves and records payouts. Migration 006. |
| `docs/LEAD-MAGNETS.md` | 10 free tools at /free (what each does, how gating works, post copy for Reddit/LinkedIn/X). |
| `lib/season.ts` | Seller calendar per marketplace (events, phases, actions) → dashboard SeasonCard, brief, feeds, /amazon-seller-calendar. |
| `content/sell/*.json` | Beginner guides per marketplace (/sell-on-amazon), live; how they were checked + URLs in `docs/BEGINNER-GUIDES.md`. Switch: `SELL_PUBLISHED` in lib/sell.ts. |
| `lib/doe-actions-data.ts` | All 103 DataDoe Action types (area, read/write, risk, details field). Actions page + planner use it. |
| `lib/free-audit.ts` / `components/dash/Audit.tsx` | Free first look (connect-first, Dec 7): plan intent (`noteAuditPlan`), read-only writes (402), live checklist in `components/start/ConnectAmazon.tsx`. |
| `lib/aplus-images.ts` / `lib/brand-site.ts` | A+ studio → A+ page (Dec 8; full page Dec 14): banner / 3 features / 4 steps / side images left+right → 5 Standard modules, crop to 970×600 / 300×300 / 220×220; brand page link in the note is read for look and story (brand-site.ts), DataDoe APLUS_IMAGES file (`fileId`), validate → add → publish, replaces live A+, Undo restores the previous document. |
| `lib/amazon-page.ts` | Any Amazon product link (Dec 16): `asinFromLink`, `parseAmazonPage` (title, bullets, brand, gallery hiRes photos), `readAmazonPage` (one public page, Dec 6 fallback rule), `manualListing`; creative route op `link_plan`; `link-` skus are preview only (use/aplus_publish refuse). |
| `lib/mcp/aplusTools.ts` / `lib/aplus-flow.ts` / `lib/aplus-page.ts` | A+ skill in Claude (Dec 14): connector tools plan → make images (MCP App view `ui://rocco/aplus-preview.html` + `/aplus-preview/<ws>/<key>`) → prepare (confirm id or $19 makeover link) → publish → undo; `ws.mcpAplus` draft. `aplus-flow` = the one plan/render/publish/undo path (dashboard route + connector). Skill file `skills/rocco-aplus/SKILL.md` (zip in public/skills), page /aplus-skill. Money: `canPreview`/`FREE_PREVIEWS`, `makeoverState(ws, plan)` in lib/makeover.ts. |
| `lib/creative.ts` / `lib/gemini.ts` / `lib/higgsfield.ts` | Listing & A+ image studio: Opus plans, a model renders text-free scenes, Rocco draws the text, DataDoe puts it in a slot. **Decided Dec 6:** switch to Nano Banana Pro via Google's Gemini API (Higgsfield has no public API); $19 per listing, 10 free in Hire Rocco. |
| `docs/NEW-CAMPAIGNS.md` / `lib/launch.ts` | New campaigns Rocco builds: winners → exact + product-targeting campaigns (`lib/create-campaign.ts`), Launch ads for products with no ads (Products page). Formats dry-run checked Dec 6; not yet run live. |
| `docs/AD-DEPTH.md` | Placement Boost, budget pacer, day-of-week / day-and-hour schedule (budget rules), branded vs non-branded card, negatives' 2× line: data used, DataDoe actions to switch on, limits. |
| `docs/RESELLER.md` | Rocco Reseller features: Buy Box check + one-tap price match (min/max, undo), aged stock (price drop / removal order), sourcing ROI check at /w/<token>/sourcing, morning line; DataDoe actions to switch on; costs. |
| `docs/PRO-TACTICS.md` | Pro PPC tactics: what Rocco does vs 8 gaps; gaps 1–6 built Dec 8 (codes A/O/Q/V/E/Y). SQP tactics need SQP switched on in DataDoe. |
| `lib/rules/pro.ts` / `lib/pro-tactics.ts` / `lib/pro-apply.ts` | Pro tactics: pure rules, weekly run per account (`ws.amazon.pro`, from datadoe-sync), brand defense campaign + child ad swap; dashboard card `components/dash/ProChecks.tsx`. |
| `lib/jobs.ts` / `lib/promos.ts` / `lib/negative-lookup.ts` | Today's work (Dec 8): fixed sections `CATS` (stock, blocks, bids, budgets, new campaigns, coupons & promotions, listings), `ACTION` text per job, ACoS per job (no $/mo ranking); coupons by marketplace moment + Brand Tailored Promotions (steps only, no API); negative undo looks IDs up in the targets export. Live writes report per row (`itemOutcomes` in lib/apply.ts). |
| `lib/invoices.ts` / `lib/invoice-pack.ts` | Invoice vault: Claude reads invoices (`lib/prompts/invoice.ts`), `matchLine`, `coverage` (30-day sold vs 365-day invoiced), `invoiceProblems`, private bucket `invoices`; pack = cover page + originals (pdf-lib). Routes `app/api/w/invoices/{,file,pack}`. |
| `lib/mcp/amazonTools.ts` / `lib/today.ts` / `lib/make-approved.ts` | Connector Amazon tools (Dec 9): `todays_jobs`, `prepare_changes` (`ws.mcpConfirm`, 15 min, one use), `make_changes`, `undo_change`. `todaysWork` = the one jobs pipeline (dashboard + connector); `makeApproved` = the one apply path (dashboard approve route + connector). Approver in the log: "the team in Claude (Rocco connector)". |
| `lib/rules/rank.ts` / `lib/rank-data.ts` | Searches to rank for (Dec 13): `rankSearches` (R, Brand Analytics, strict title match), `untestedKeywords` (K, Amazon suggested), `filterBa` (filters the big BA export while parsing), `createRankCampaign` in lib/pro-apply.ts. Kind `rank`, job in New campaigns. |
| `lib/competitor-targets.ts` | Competitors to target: candidates (own ad data + pasted), `shopperPrice`, `compare` (price, ≥5% = beat), `bidFor`, `createCompetitorCampaign`; records in `ws.amazon.competitorCampaigns`. Not to be confused with `lib/competitors.ts` (/compare page data). |
| `lib/trends.ts` | Analytics trends from daily numbers (buckets per range). |
| `content/answers/*.md` / `lib/answers-md.ts` | Answer pages (/answers): Markdown with front matter; live only when every "Must be true" check passes (`mustBeTrue`). Hub grouped by buyer type. |
| `lib/home-personas.ts` / `components/home/ForYou.tsx` | Home page "Who's reading?" tabs (brand, agency, reseller, vendor) + "Still not sure?" wall. Claims must be true today; links must be live (test). |
| `lib/founder.ts` / `components/home/Veen.tsx` | Veen founder section + photo (public/veen.jpg): "manages Amazon ad accounts every day and automated the job". No single-account case study (dropped Dec 8; docs/CASE-STUDY.md is reference only). |
| `docs/OBJECTIONS.md` | Every objection by buyer type + the answer pages that answer them, each with its "Must be true" (Praveen, Dec 7). Pages live in content/answers (`must_be_true`, `waiting_for`). |
| `docs/build-plan.md` | Dec 7 build plan (Agent Policy gateway, controls, modes, agency, brand/reseller/vendor, trust, billing, answers); section 12 = what wasn't built and why. |
| `docs/LEAD-ENGINE.md` / `lib/outbound/engine.ts` / `scripts/leads/` | Outbound lead engine (Dec 16): signals, scores, offers, copy (prices tested against lib/pricing, tier, makeover), suppression, daily run, costs, compliance. Lead data in `data/leads/` (gitignored). Smartlead drafts only. |
| `docs/PROGRESS.md` | Running history log. **Append an entry at the end of every session.** |
| `docs/DECISIONS.md` | Decisions with dates and reasons. Add one whenever a choice is made. |

## Product rules (Amazon policy and safety)
The hackathon eligibility rules were removed on Dec 21, 2026 (Praveen; the contest ended Dec 16).
1. No scraping Amazon. Inputs are user uploads or official Amazon APIs; reading the public listing page is allowed only as a fallback when official data is incomplete (decided Dec 6). Any account change needs explicit user approval, is logged, and is reversible. Follow Amazon's Agent Policy.
2. Don't put Amazon trademarks (Amazon, Rufus, FBA, Sponsored Prompts) in the brand or domain.
3. Don't use the Shopify connector for this project (it's tied to an unrelated store).
4. Payments stay on Dodo Payments (TrustMRR verifies revenue for the sale listing).

## Tech conventions (once code exists)
- Next.js App Router + TypeScript, deployed on Vercel. Server-render all tool/SEO pages.
- Supabase for auth/DB/storage. Uploaded files auto-delete after 24h.
- Rules engine lives in `lib/rules/` as pure, unit-tested functions (negatives, harvest, bid formula with ±20% cap, budget shift, restock formula).
- Report parsers live in `lib/parsers/` with report-type detection by header row. Add a fixture CSV for every report type in `fixtures/`.
- Claude prompts live in `lib/prompts/` as versioned templates; never inline long prompts in components.
- Every tool = `app/tools/<slug>/page.tsx` (SEO page + tool UI) + a JSON-LD block + an FAQ section. Register it in `lib/tools.ts` so the sitemap and llms.txt pick it up.
- Secrets in env vars only. Never commit keys. Encrypt Amazon API tokens at rest.

## How to work
- Before building, check the PRD build plan (section 10) for what's due now.
- Ship the smallest working version, test with a fixture, then polish.
- Praveen's standing instruction: update the repo docs after **every** discussion, not just at session end, and push to `main`.
- At the end of each session: update `docs/PROGRESS.md` (what shipped, what's next, blockers, numbers) and commit.
- Ask Praveen before: spending money, sending any email to leads, changing pricing, or anything touching a live Amazon account.
