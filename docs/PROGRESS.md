# Progress log

Newest entries at the top. Each session adds: date, what happened, decisions, next steps, blockers, numbers (revenue, costs, sends, replies).

---

## Dec 25, 2026: library checkout + 24 more tactics (merged to main)
- Praveen approved the checkout at $29/mo or $290/yr. Built: buy buttons on /tactics and locked tactics, /tactics/welcome, billing, sign-in back to the library, health check, tests. Dodo products created, ids in Vercel.
- 52 tactics now, 13 free: vendor 10, brand 23, reseller 10, agency 9. All researched online; reseller went from 3 to 10.
- Checked in a browser with a faked Dodo answer: buy, pay, library opens on the site and in the connector, other browsers stay locked. Not checked: a real card, and Dodo's own checkout page (blocked from the build machine).
- Business model question (agencies losing work, sellers afraid to break things): idea and a small test in docs/TACTICS.md. Not decided.
- Next: one real purchase + refund, first posts with their links in posts.json, first live session.

## Dec 24, 2026: Amazon tactics library (new direction; on the branch, not on main)
- Praveen: sellers already have Claude connected, so another connector is worth little without knowledge in it. Build one place with proven tactics for every user type, priced, found through "Paste the link you came from".
- Built: 28 tactics researched online (17 brand, 3 reseller, 4 agency, 4 vendor), 8 free, in `content/tactics`; pages `/tactics` and `/tactics/<slug>`; unlock by post link; connector tool `amazon_tactics`. Plan, funnel and price proposal: `docs/TACTICS.md`.
- Checked: all tests, typecheck and build pass; the unlock flow was run in a browser with a test post; locked steps never reach the page or the connector.
- Not done: no price is live, no Dodo product, no post is linked yet (the paste box stays hidden until one is), no menu link. None of the tactics has been run on an account by us.
- The cloud environment's network allowlist gained 20 research sites (approved by Praveen).
- Next: Praveen decides the price, then checkout + access; first posts with their links; more reseller tactics; our own before/after tests.


## Dec 23, 2026: Whop free listing
- Praveen set up a free Whop product, "Rocco: free Amazon seller checks" (whop.com/rocco-a30a/rocco-free-amazon-seller-checks). It's only for reach: checkout redirect goes to rocco.works/free with `utm_source=whop`. Paid plans stay on Dodo (product rule 4). Whop affiliate rate off (Rocco's own partner program is 20% recurring).
- Whop's auto-written description claimed "seller verification", "compliance violations" and "account health risks". That's not true, so Claude wrote a replacement (headline, description, FAQs, settings) using only claims from lib/facts.ts.

## Dec 23, 2026 (later): slideshow 1 designed (Instinct)
- `content/slideshows/01-instinct/`: 10 slides (1080x1350 at 2x), PDF for LinkedIn, overview. Source: `marketing/carousels/01-instinct/build.mjs` (robots, rope and tick drawing kit; brand fonts, colours and Rocco poses). Look: nightclub door, one velvet rope that runs on across every swipe.
- Copy changed from the script: nothing implies photos don't matter to the AI (how it picks isn't known).
- Waiting on Praveen: OK on the look, then the other 11. Accounts not connected; nothing scheduled or posted. Re-read the Instinct news the day before posting.

## Dec 23, 2026: slideshow scripts for the Rocco accounts (review first)
- Praveen: teaching slideshows on the tactics top Amazon agencies, brand managers and DSP buyers use, with news in between, for LinkedIn, X, Instagram and YouTube; scripts first.
- `content/slideshows/SCRIPTS.md`: 12 scripts (slides, picture notes, long caption, X opener, YouTube title, sources). 3 news, 9 tactics, 3 a week for 4 weeks. Worked examples are labelled; source pages were read as search summaries only, so the re-check list at the end must be done before design.
- Waiting on Praveen: approve or edit scripts, then connect Rocco's accounts. Today Zernio has only Shaadi Movie (IG, FB); Buffer has getinkstreak (IG, X) and @veenonx, and its plan holds 3 channels and 10 scheduled posts, too few for this month. Nothing designed, scheduled or posted.

## Dec 22, 2026: LinkedIn plan and posts removed
- Praveen: "posts are bad, remove the plan." Deleted `docs/LINKEDIN-CONTENT.md` and all of `content/linkedin/` (the first 10 posts and the feature-series posts added since), and the CLAUDE.md row. Nothing was ever scheduled, posted, replied to or DMed. Zernio untouched.
- The LinkedIn intent routine in docs/LEAD-ENGINE.md §5c stays (it's lead finding, not posts).

## Dec 22, 2026 (night): feature marketing pack (content only, no code)
- **docs/FEATURES.md:** one inventory of 38 customer-facing features: what the seller sees, plan (lib/tier.ts), status (lib/status.ts), where it lives, the one-line proof a demo can show, recording rules.
- **docs/demo-scripts/** (18 + README): 30-60 s word-for-word scripts, shot lists, hook and a "must be true" line per feature. Dry-run / built features stop before the write and say "checked with Amazon, not yet run on a customer account"; each has a "later shot" for after its live test.
- **content/linkedin/:** 18 feature posts (Jan 19 - Feb 11, 2027) in the existing format; 4-week order + 2 new keywords (AISHOP -> /tools/ai-shopping-check, LAUNCH -> /launch) in docs/LINKEDIN-CONTENT.md. The Jan 6 A+ post got an honest status line and "my product" instead of "my journal".
- **docs/X-FEATURES.md:** 10 thread drafts + Reddit topic briefs (briefs only; Praveen writes Reddit posts).
- Not filmed anywhere: **/demo/brand-ads** (built on Habit Nest photos). Dashboard shots need a made-up workspace with fixture data; there's no seed script yet (ask the build session).
- **Record first (live / works today):** today's jobs (bids + negatives, on /demo), free tools, AI shopping check (free), free first look, Rocco Logs, the /launch 90-day plan, image making + Download all.
- **Waiting on a live test:** connector (first change from a chat), listing calendar + rewrite + details fill (listing writes), A+ / slot images (publish), new campaigns + budgets/placements (sp_other), brand ads (first SB ad; video off), Buy Box / aged (prices), restock (first plan), texts (one real text + YES).
- Nothing posted, sent or scheduled. No account, DataDoe, Supabase, Vercel or payment touched.

## Dec 23, 2026: home page v3, Rocco pitched as the connector (letlena.com as the model)
- Praveen: the site wasn't telling a story, views weren't turning into leads, Boardy-era design; pitch the Rocco MCP as the product, every product as a prompt you paste into Claude.
- Studied letlena.com (Meta-ads MCP): one prompt to copy in the hero, a setup.md the AI reads, time saved per task (by hand vs with Lena), chat demos, a table against Meta's own MCP, free tier, FAQ, the same prompt again at the end.
- New `/` (app/page.tsx, app/home3.css, content in `lib/home-mcp.ts`): hero "Run your Amazon account from Claude." + copy-prompt box (`SETUP_PROMPT` → `/setup.md`) + connector URL; Veen's line; **14 product prompt cards** with by-hand time (Veen's estimate, labelled) vs one message, each marked honestly: works in Claude today (11), Claude finds it/you change it (restock, Buy Box), dashboard only (brand video ads); 4 chat demos on the made-up Oakline Kitchen account with the real tool names in a log strip; Rocco vs Amazon's Selling Partner plugin (only rows backed by lib/compare.ts); safety + log; **email capture "prompt pack"** (LeadCapture, magnet `prompt-pack`, hands over the Claude skill + every prompt); pricing (Free / Listings / Hire Rocco / Agency, from lib/pricing); FAQ + JSON-LD; closing copy-prompt.
- `/setup.md` (app/setup.md/route.ts): steps for the AI assistant (add connector in Claude / Claude Code / ChatGPT, Google sign-in, `todays_jobs` gives the dashboard link to connect Amazon, rules: prepare → yes → make).
- Header: logo left, links "What Rocco does · Demo · Pricing · Compare · Help" (was Boardy's centred logo).
- Test `lib/home-mcp.test.ts`: every "works in Claude" card and chat log names only registered connector tools.
- Old persona home (ForYou, LiveHero, NewTools) no longer on `/`; components kept.
- Next: brand ads via fal (no fal path today: lib/higgsfield.ts only), connector tools for Buy Box price match and brand ads, then move those cards to "works in Claude".

## Dec 22, 2026 (late night 3): vulnerability disclosure policy
- New /vdp (how to report, promises: reply within 3 business days, high-severity fix target 30 days, credit on /changelog, no paid bounty; in/out of scope; testing rules incl. own workspace only and never an Amazon account you don't own; safe harbour) and /.well-known/security.txt (RFC 9116: Contact human@rocco.works, Expires +1 year, Policy, Canonical). One source `lib/vdp.ts` (test `lib/vdp.test.ts`). Linked from /security and the footer; in the sitemap.
- Praveen: the 3-day reply and 30-day fix promises are commitments; change `VDP.ackDays` / `VDP.fixDays` if they don't fit. A security@ alias can replace `SITE.contactEmail` later.

## Dec 22, 2026 (late night 2): made-up demo workspace + brand ads demo rebuilt
- `./scripts/demo.sh` → `http://localhost:3100/api/dev/demo`: made-up **Oakline Kitchen** workspace (paid, reports mode, target ACoS 30%) built from the six fixtures through `runAnalysis` (`lib/demo-seed.ts`, `app/api/dev/demo/route.ts`). Guard `demoAllowed`: ROCCO_DEMO=1 + not production + in-memory store (tested); the script blanks Supabase/DataDoe/Dodo/LoopMessage/PostHog and sets ROCCO_WRITES_OFF=1. Dev badge hidden in demo mode. Checked: Today (12 jobs, ACoS 30%, TACoS 6.3%), Products, Change log, Analytics, AI shopping all render.
- `/demo/brand-ads` now uses Oakline Kitchen's bamboo board ($29.99, ceiling $0.54) with three drawn SVG images; the four Habit Nest photos are removed from public/.
- Answer to the PostHog digest (675 browser exceptions): skipped for now on Praveen's call.

## Dec 22, 2026 (late night): free checks run in Claude + AI search work
- Praveen: sellers don't upload spreadsheets any more; keep the free tools, lead with Claude prompts/skills; make the site AI-search ready.
- /tools/ad-roast ("Amazon PPC Audit in Claude") and /tools/account-check ("Amazon Account Check in Claude") now lead with set-up + copy-paste prompts (`lib/claude-prompts.ts`, `components/ClaudePrompts.tsx`, `ClaudeSetup.tsx`); the upload widget stays in a closed "Prefer a file?" box. URLs unchanged (kept rankings). Prompts only name real tools (`todays_jobs`, `rocco_brief`, `keyword_watch`; shared `/mcp` → `analyze_report`), tested in `lib/claude-prompts.test.ts`.
- New skill `skills/rocco-amazon-check` (zip `public/skills/rocco-amazon-check.zip`), linked from both pages and /connector.
- Research: docs/AEO-RESEARCH-2026-12.md (ranked actions; schema/llms.txt = folklore, indexing + G2/Capterra + listicles + connector directories = strong).
- Built from it: every key page checked server-rendered for AI crawlers (all OK); AI measurement: `lib/ai-traffic.ts` (`aiEngine`, `aiBot`), funnel groups AI referrals as `ai:<engine>`, proxy.ts counts AI crawler page fetches as PostHog `ai_bot_visit` (bot name + path only); two compare pages: /compare/amazon-seller-assistant, /compare/amazon-selling-partner-claude (facts from third-party coverage, checked Dec 22).
- Open: PostHog weekly digest shows 675 browser exceptions (+88%), 90.7% crash-free sessions; PostHog connector not loaded in this session, so the error list isn't read yet. Praveen's AEO items: Bing Webmaster + IndexNow, Claude/ChatGPT directory submissions, G2/Capterra, listicle outreach, YouTube.

## Dec 22, 2026 (night): DataDoe catalog table switched on
- Praveen switched on "Product Catalog by ASIN (Raw JSON)" (`amazon_products_raw`). Checked: enabled, load 100%, columns `child_asin`, `product_type`, `attributes` match `CATALOG_PULL`. The product details check on /w/<token>/ai-shopping can now run; not yet run on a real product.

## Dec 22, 2026 (night): "connect Rocco with Instinct": not possible, what to do instead
- Confirmed (CNBC, Bloomberg, aboutamazon.com, Dec 21): Instinct (personal AI assistant, iMessage/RCS) shows Amazon products from Alexa for Shopping through Amazon's Shopping MCP. No checkout in Instinct; ads shown; terms undisclosed.
- Instinct has no public developer API or seller program; its integrations are deals with Amazon, Google, Zocdoc. Amazon's Shopping MCP is partner-only and not for sellers. So a seller tool can't plug into Instinct.
- What reaches Instinct shoppers: the catalog Alexa for Shopping reads (Rocco's AI shopping page: questions check + empty product details, needs the DataDoe catalog table on) and Sponsored ads (Amazon Ads says existing sponsored campaigns are automatically eligible in Alexa for Shopping; whether those ads show inside Instinct isn't confirmed).
- Options put to Praveen: (1) name Alexa for Shopping / Instinct on the AI shopping pages, worded only as confirmed; (2) Praveen emails Instinct about a seller-side partnership (his call).

## Dec 22, 2026 (night): pre-flight before Praveen's first live connector change
- Checked: production = ec66417 READY; /api/health all set (Supabase tables, Dodo live, DataDoe set, writes on); MCP `/mcp/login` answers 401 with the OAuth challenge, protected-resource + auth-server metadata OK, dynamic client registration 201, authorize page 200.
- DataDoe: all 33 action types Rocco calls are switched on (ads, A+, listings incl. *_VERIFY, pricing, FBA inbound/removal). Still off: export table "Product Catalog by ASIN (Raw JSON)" (AI shopping details check only).
- Custom connector URL for Claude: https://rocco.works/mcp/login. After the test, flip the connector line in lib/status.ts / changelog.

## Dec 22, 2026 (later): fix plan for what AI assistants, customers and buyers read
- Executed Praveen's audit (P0 all, P1 /faq, P2 9/10/12/13/14/15/16/17). Report + what's left: docs/FIX-PLAN-2026-12-22.md.
- One source: `lib/status.ts` (per-feature live / dry-run / built) + `lib/facts.ts` (facts + all plan prices from checkout constants) → llms.txt, llms-full.txt, help, /press, /faq, /security, /changelog, product pages. `lib/facts.test.ts` guards it.
- Corrections to the plan itself: A+ image pages ARE built (help was stale, not /aplus-skill); A+ and listing-image writes have no record of Amazon's check on a real account, so they're "built, not yet run live", not "dry-run"; the connector has never made a live change from a chat (now said).
- New pages: /faq, /security, /changelog (footer + sitemap + llms). Logs/Listings yearly price shows the exact charge. Result timing = 7 days (blocked search) / 14 days (bids, budgets, campaigns) everywhere.
- 954 tests pass; build OK; 6 pages screenshotted desktop + phone, no overflow.
- Praveen: live tests (then flip lib/status.ts), founder name for buyers, partner commission scope, TrustMRR text (P3), Dilip answers.

## Dec 22, 2026: AI shopping page + product details AI reads
- New dashboard page **AI shopping** (`/w/<token>/ai-shopping`, menu for Hire Rocco / Agency / Rocco Listings): 1. product details AI reads (new), 2. the questions check (moved from Products; Products links there). Free tool page /tools/ai-shopping-check explains the details part + FAQ.
- Details check: Amazon's field list for the product type (PTD) + the catalog record (DataDoe "Product Catalog by ASIN (Raw JSON)") → empty fields shoppers ask AI about; Claude suggests a value only when the listing says it (quote proved in code); fill empty fields only, after the yes, each with Undo (DELETE of exactly what was sent). docs/AI-SHOPPING-CHECK.md.
- Checked on Habit Nest read-only (no writes): PLANNER definition read (122 fields); the Bodyweight journal's listing read shows the account's own contribution only (empty bullets), so the check uses the catalog table, not the listing.
- **Praveen: switch on DataDoe → Settings → Data → "Product Catalog by ASIN (Raw JSON)"**; until then the page says how.
- 950 tests pass; build compiles; desktop + iPhone screenshots checked (no overflow).
- Next: the fix plan Praveen sent (rocco-claude-code-fix-plan-2026-12-22.md).

## Dec 21, 2026 (night, 6e): what AI shopping agents mean for Rocco
- Praveen shared a LinkedIn post: Amazon partnered with Instinct (an AI shopping agent; Alexa picks, ads can show, checkout stays on Amazon). A web search found no source for the deal itself; Amazon's own pages do confirm the direction (Alexa for Shopping researches and compares for shoppers; Amazon Ads has an "agentic shopping advertising" page).
- Read: no risk to Rocco (seller side, official APIs, not a shopping agent). Upside: listing data is now read by AI first. Proposed next build: a check for the item attributes AI reads (missing/empty fields per listing from the Listings API + product type definition), filled after the seller's yes with Undo; reposition the free AI shopping check around it. Waiting on Praveen.

## Dec 21, 2026 (night, 6d): Brand ads page, Habit Nest ad scripts, demo
- Home "Brand ads" card went to /start (a bare connect screen); now `/brand-ads`: public page (how it works, bid calculator from `sbCeiling`, FAQ, video lines only when `videoAdsOn()`), in sitemap; the brand-tab answer links there too.
- `docs/ads/HABIT-NEST-BRAND-ADS.md`: 3 Sponsored Brands video scripts for the Bodyweight Transformation Journal (first-frame + motion prompts for fal: Nano Banana Pro edit → Seedance 2.5 image-to-video, Kling O3 backup), headlines, Amazon rules, cost warning (Seedance 2.5 1080p on fal ~$10–21 per 15 s, more than the $10 extra-video price; Rocco itself uses Higgsfield Kling at ~$3.23).
- `/demo/brand-ads` (noindex, not linked): auto-playing in-Rocco flow on the Habit Nest journal (real photos in public/demo/brand-ads), ends "Push it live" → live → "Every extra video ad: $10". Drop fal renders at public/demo/brand-ads/ad-1.mp4 to play them. `?at=N` jumps to a step.
- Studio button renamed "Push it live · $X/day" (video + product image ad).
- fal key: the secure save failed (session too long); Praveen adds it in the environment settings. fal.ai pages are blocked by this session's network, so model params/prices weren't checked here.
- Open: Habit Nest in a demo vs the earlier "don't showcase Habit Nest" rule (demo kept unlisted until Praveen decides).

## Dec 21, 2026 (night, 6c): site says what Brand ads do
- Removed the old "no Sponsored Brands" claims (agency, help, llms, Ask Rocco scope); added Brand ads to /pricing card + table, /agency card + FAQ, help, llms-full from one copy module (`lib/brand-ads-copy.ts`); video wording appears only once HIGGSFIELD_KEY is set. Build ok, 939 tests.

## Dec 21, 2026 (night, 6b): extra brand videos $10
- **Praveen:** Brand ads only in Hire Rocco + Agency; $10 per extra video (add-ons keep about 60%).
- Built: Dodo product "Rocco · Extra brand video" (`pdt_0NuagcL9p6Dq4ESAaq9a1`, $10, PPP off), env `DODO_PRODUCT_ID_EXTRA_VIDEO` in Vercel; webhook adds 1 video per payment (`ws.brandVideos.paid`); studio shows "Buy one more video · $10" when the month's 2 are used; failed renders no longer use a video. 939 tests pass, tsc clean.
- Still open: `HIGGSFIELD_KEY` not in Vercel (video ads off until set); background cron for Amazon's video check.

## Dec 21, 2026 (night, 6): Brand ads (Sponsored Brands video + product image ads)
- **Praveen:** killer Sponsored Brands campaigns end to end with Higgsfield videos and ads with the product image.
- **Shipped:** `/w/<token>/brand-ads`. Video ad = product photo → 16:9 first frame (real product, no text) → Higgsfield Kling 4.5 image-to-video, 15 s 1080p → seller watches → DataDoe AD_ASSETS file → Amazon's asset check → SB campaign + ad group + video ad + keywords. Product image ad = SB product collection (3–10 ASINs, headline ≤ 32, no claims). Bids worked back: price × 6% (or own) conversion × 30% ACoS ($38 → $0.68). Keywords: own selling searches first, then Amazon's suggestions; ASINs and rival names skipped. Pause = Undo. Formats VALIDATED by DataDoe dry runs (campaign, video ad, collection ad). 2 videos per account per month (~$3.23 each to make).
- **Not done:** never run live; background cron for Amazon's video check; price for extra videos (Praveen). docs/BRAND-ADS.md.
- **Checks:** tsc clean, 936/936 tests, `next build` ok.

## Dec 21, 2026 (night, 5): Listings extras, strategic launch plan, Habit Nest review, waiting states
- **Praveen:** 73% is fine; what if someone needs more than 3 listings; /listings doesn't say how many and the button is weak; launch kit plan mixes weeks and days and needs real strategy; bids worked back from conversion (never above $1 for a $35–40 product); is the Habit Nest calendar plan any good; loading messages on every wait.
- **Shipped:** 1 makeover a month back in Listings ($49, ~73%). Extra listings $2/listing/month (Dodo `pdt_0NuZM2FKpeij7MOv7TnvI`, `DODO_PRODUCT_ID_EXTRA_LISTING` set in Vercel; Listings monthly/yearly descriptions updated in Dodo). /listings + /pricing + plan card: "3 listings, more at $2", listings stepper, clear button ("See my listing plan free"). Calendar page: "Add more listings" box. Launch kit: Day-N plan in 4 phases, bid ceiling ($38 → $0.93), progress + ticks after the plan starts, "What happens next" on /launch; Products launch capped by the same ceiling. Calendar: junk-word filter, 5-day lead, New Year resolutions moment, claim-rule flags. Shared `Waiting` component (timed steps, timer, bar, late note) on ~30 slow buttons.
- **Habit Nest (read-only review):** the saved December plan would have done little: Christmas was 4 days out (too late; stale after the 25th), hidden terms added junk ("seller", "stuff", another program's name), and "workout" (59k searches, 0% share) is a head term a listing edit won't move. Worth keeping: "habitnest" term, the deduped search terms, replacing bullet 5. Press "Plan again" for the fixed plan (likely New Year resolutions). Brand Analytics wasn't read (ba false) though it's on in DataDoe: check.
- **Checks:** tsc clean, 931/931 tests, `next build` ok, /launch and /listings at 390px on iPhone 13.

## Dec 21, 2026 (night, 4): dashboard on phones + a calmer Today
- **Praveen (16 + 7 iPhone screenshots):** Images and Products don't work on mobile, the preview link opens a blank page, Today has taglines between job sections, More opens weirdly, dashboards with many options make people run away.
- **Fixed (root causes found):** (1) **Products/Images zoomed out on phones:** the AI shopping check card's product `<select>` sized itself to the longest Amazon title and made the page 834px wide on a 390px phone (reproduced with real-length titles). `.ar-card` children get `min-width: 0`; every `<select>` site-wide now has `max-width: 100%`. Products, Images, Listing calendar, Launch kit, Actions all measure 390px now. (2) **Blank review link:** the review page's root class `rv` collided with the site's scroll-reveal class `.rv` (opacity 0 until scrolled into view), so the whole page stayed invisible. Renamed to `rvb` (and `<main>` inside `<main>` → `<div>`). (3) **More sheet:** 14 tall rows ran off the top of the screen with no scroll; now a scrollable 3-column tile grid, Help + Sign out in a footer, Esc closes, page doesn't scroll behind it. Change log got its own icon (was the same 🧾 as Invoices).
- **Today, calmer (Praveen: frictionless, makes people come back):** removed the "Real work without the fluff…" tagline that sat between job sections (and the "every change judged…" suffix); "I held back N fixes" folded into one "N changes I held back" drawer; mode card + COGS hint, strategy (once set), earned-for-you, numbers, search terms, keyword watch, pro checks, listing calendar, branded split, schedule, season, tidy link and the office all moved into one closed **More from Rocco** drawer. Today now = headline → jobs → Results (what worked + coming up) → Ask Rocco + Settings. Strategy card still shows before jobs until a strategy is set.
- **Actions page:** the catalog of 103 actions starts closed (opens when you search); "Ask →" no longer wraps; long area names no longer drop the icon onto its own line.
- **Checks:** tsc clean, 924/924 tests, `next build` ok. Local made-up workspace only (fixture reports + real-length titles); no account touched.
- **Waiting on Praveen:** whether Rocco Listings includes listing makeovers (full listing from a pasted link: copy + every image except the main one + A+). Pricing change, so not done.

## Dec 21, 2026 (night, 3): glitch pass for the launch videos
- **Praveen:** "Make the product so good, glitch free, that the launch videos look amazing!" Checked every page likely to be filmed on desktop (1360px) and iPhone 13, public pages on production and local, dashboard pages on a local made-up workspace (memory store, no real account).
- **Fixed:** (1) home hero: Rocco's speech bubble covered his ears (bubble now sits on top of his head at any size, `bottom: calc(100% + 4px)`; Rocco 84px in the hero); all 6 bubble lines checked inside the stage. (2) /launch 90-day form: Category box ran into the Brand Registry tick; now 4 columns, ticks + button on row 2, 2 columns on phones. (3) /launch and /tools/ai-shopping-check had 88px extra above the headline. (4) gap before the footer on /listings, /logs, dashboard calendar. (5) footer links Rocco Listings, Rocco Logs, Launch kit. (6) listing calendar: a flat search showed "▲ 0%" (now "same"); the bullet-order note named the most-searched phrase, not the bullet that moved (now "Puts \"THREE SIZES\" first: it matches more of this month's top searches…"); shorter dashboard intro; searches table becomes cards on phones (no cut-off columns). (7) change log: an entry with no old value showed "– → negative exact" (now "→ negative exact"). (8) dashboard launch kit: space under the intro.
- **Checked, fine:** /listings, /logs, /launch, /tools/ai-shopping-check, dashboard Today, Listing calendar, Change log, Launch kit. Production audit of 16 pages: all 200, no sideways scroll, no broken images; only console error is the hackathon tracker host this sandbox blocks.
- **Checks:** tsc clean, 924/924 tests (new: bullet-order note), `next build` ok.
- **Next:** Praveen clicks the new checkout buttons (stop before paying); record the videos.

## Dec 21, 2026 (night, 2): listing calendar follows your tools, US holidays and your own events
- **Praveen:** "if they have tools connected rocco can use those … if not Brand Analytics and sqp … lead the changes + calendar based on Amazon's prime days and other events + us specific events or product specific event they can add for any month."
- **Built (true today):** (1) `listing_month_prepare` takes `outside_searches` + `outside_tool`: Claude passes a connected rank tracker's or keyword tool's searches; they join the plan as `source: "tool"`, labelled "(from <tool>)". Without them SQP + Brand Analytics lead. (2) US holidays on amazon.com (`usHolidays`: St. Patrick's, Memorial Day, 4th of July, Labor Day, Thanksgiving), listing calendar only (no ad budget changes), words used only with search evidence. (3) Your own events: name, month + day (yearly), one product or all, words; page panel (`components/dash/OwnEvents.tsx`), API ops `event_add` / `event_remove`, connector `listing_event_add`; they lead the plan when they come first and make a re-plan due 3 weeks before.
- **Copy:** /listings hero, new "What each month's plan stands on" section, FAQ (rank tracker, which dates), rank line in "What it doesn't do"; dashboard lede; home NewTools; /connector; MCP server instructions; docs/LISTING-CALENDAR.md.
- **Checks:** tsc clean, 923/923 tests, screenshots of /listings and the calendar.
- **Dodo:** the live Dodo key was already a network secret on this environment. Created the 5 live products (Listings $49/$490, Logs $39/$390 per account, Launch kit $49) and set their ids in Vercel; ids in docs/DODO-SETUP.md.
- **Logs price:** stays $39 per account (Praveen, "keep 39"). $29 was possible only with one-month DataDoe retention on the log feeds; declined.

## Dec 21, 2026 (late night): prices for the new products, Logs gaps closed
- **Prices (Praveen: yes if 80%+ margin):** Rocco Listings $49/mo or $490/yr, Rocco Logs $39 per account/mo or $390/yr (min 5), Launch kit $49 once. The proposed $29 / $9–19 didn't clear 80%; maths in docs/PRICING-MODEL.md, checked by `lib/small-plans.test.ts`.
- Built: tiers `listings` / `logs` (lib/tier.ts `can()`: Listings = listing work + log, Logs = log only, no daily jobs for either: `jobsIncluded` in lib/plan-gate.ts, enforced in approve + `makeApproved`); Dodo products + checkout (lib/payments.ts, Logs via Checkout Session with quantity), billing (tier, Logs seats, kit = one makeover credit), account limit = Logs seats, dashboard menus, Today redirects to /listings or /log, free first look from those pages keeps the plan (`audit.tier`).
- Pages: **/listings** and **/logs** (price card with yearly/monthly and accounts), "smaller plans" strip on /pricing, kit price on /launch, kit buy button on the dashboard launch kit and images pages (image studio opens for a kit buyer without a plan; Amazon writes stay plan-only), "keep the log running" on the log page, sitemap, /api/health.
- **Logs gaps (Q3):** merged the Logs agent's phase 2: SD + SB/SP settings changes from history snapshots ("seen between"), coupons/promotions from promotion versions, weekly A+ read Action, listing change notices when switched on. 915 tests pass, tsc clean, build OK.
- Decisions: autopilot after the first customer; AI check re-runs only when the customer asks.
- **Praveen to do:** create the 5 Dodo products and set their ids in Vercel (docs/DODO-SETUP.md); switch on `amazon_notifications_branded_item_content_change` in DataDoe Settings → Data (image changes + exact listing times, Brand Registry only).

## Dec 21, 2026 (night): four products built + theme v2
- Praveen: "Build all. Very correctly." Built in parallel and merged:
  - **Rocco Logs** (docs/LOGS.md): one log for every change from every tool. Amazon's ads change history daily (first pull a year), daily listing snapshot diff, `log_change` / `account_log` / `account_log_summary` connector tools, Claude Code hook (`public/logs/`, `/api/log/ingest`), new `/w/<token>/log` timeline (filters, sorts, groups, search, agency rollup, alerts, CSV/JSON/MD), Put it back (= a normal approval), client report, `/logs/setup`. Migration `011_log_entries` **applied** to Supabase.
  - **Listing calendar** (docs/LISTING-CALENDAR.md): `/w/<token>/listings`, monthly plan per best seller from SQP + Brand Analytics + season, locked title core, bullets + search terms rewritten, approve / some / skip, Undo, before/after result with Undo suggestion, own cron `/api/cron/listing-calendar` (15:10 UTC), tools `listing_calendar` → `listing_month_prepare` → `listing_month_publish`. Autopilot not built (waits for Praveen).
  - **AI shopping check** (docs/AI-SHOPPING-CHECK.md): free `/tools/ai-shopping-check` (3/day per IP, 150/day site), Products page card, tool `ai_shopping_check`. Score only counts answers whose quote is literally in the listing. No rank claims.
  - **Launch kit** (docs/LAUNCH-KIT-PRODUCT.md): `/launch` (free 90-day plan + checklist), `/w/<token>/launch-kit`, put-it-live hand-off on Products, tool `launch_plan`. Uses today's makeover allowance; $49 price waits.
- **Theme v2 "control room"** (app/theme.css, globals tokens, fonts Familjen Grotesk / Figtree / JetBrains Mono): cool mist, navy ink, cobalt actions, green only for approved/worked, navy console for logs. Fixed a broken self-referencing token block. marketing/brand/tokens.ts follows.
- Home: new "New in Rocco" section (components/home/NewTools.tsx), claims true today.
- Fixed a date time-bomb in lib/workspace.test.ts. 875 tests pass, tsc clean, `next build` OK. Screenshots checked (home, pricing, demo, launch, AI check, log, listings, mobile).
- Not changed: prices, Dodo products. Pending Praveen: prices ($49 kit, $29/mo Listings), autopilot, Logs-only price.

## Dec 21, 2026 (later): plan for three listing products
- Praveen: plan (1) listing changes from the calendar + SQP, (2) launch kit for products not on Amazon yet, (3) ready for AI shopping, so they sell to every Amazon account.
- New `docs/PLAN-3-PRODUCTS.md`: one offer "Rocco Listings", the free first look for each (own SQP vs. own listing + 12-month calendar; photos in → full kit in 2 minutes; "your listing answers 7 of 20 shopper questions"), built vs. to build, safety (locked title core + main image, seasonal layer rotates, approval + Undo), landing test at /listings, build order.
- Added (same day): selling points per product (§7) and **product 4, Rocco Logs** (§8): one log of every change from every tool (Amazon's ads change history + daily snapshot diff + `log_change` self-report from Claude projects / a Claude Code hook), filters, sorts, agency rollup, alerts, client report, AI-readable (connector tools, CSV/JSON/MD).
- Nothing built, no prices changed. Waiting on Praveen: prices ($49 kit, $29/mo Listings proposed), autopilot yes/no, landing test, build order.

## Dec 26, 2026: last Smart Prospect credits spent on investors / VCs
- Praveen: Smartlead ends today; use what's left, save it in Smartlead, he downloads and unsubscribes.
- Search: sub-industry Venture Capital & Private Equity, titles General/Managing/Founding/Venture Partner, Partner, Principal, Managing Director, Investment Director (assistants, talent, legal, accounting excluded), firm keywords e-commerce / SaaS / consumer / marketplace / DTC / retail / software. 11,648 matches worldwide.
- Revealed in 6 rounds as refunds came back (filters 18329403, 18329442, 18329495, 18329540, 18329558, 18329614). Copied valid + catch-all emails into **lead list 132332 "Rocco - Investors / VCs (ecom, SaaS, consumer) - Smart Prospect Dec 26": 2,704 contacts** with name, title, firm, email, LinkedIn, location. Not in any campaign; nothing sent.
- Credits: 29,987 of 30,000 used, 13 left. $0 new money.
- Also in Smartlead to download before unsubscribing: list 130847 (24,404 sellers) and campaign 4886458's replies.

## Dec 22, 2026: campaign 4886458 switched to the Amazon x Instinct news email
- Praveen: nobody asks for a free listing at Christmas, so email 1 for the leads not yet emailed is now a news email: Amazon x Instinct (Dec 21: first outside AI assistant allowed to recommend products from Amazon's store; Alexa for Shopping feeds the picks; checkout on Amazon; sponsored ads can show; US, iMessage/RCS; terms not disclosed). It then introduces Rocco's AI shopping check + listing calendar ("Amazon management for the AI age"); the offer is a free AI shopping check for a product link. 3 subject splits (A "Amazon just let an outside AI recommend its products", B "Amazon x Instinct: what it means for {{company_name}}", C "the Amazon AI news this week"); D deleted. Email 2 now ends with the free check instead of the free listing. No claim that Rocco gets anyone recommended.
- Inboxes: all had been capped at 5/day overnight (not by Claude); the 6 broken inboxes were replaced by 6 on silveora.co / solavero.co. Set the 18 original inboxes to 40/day and the 6 new ones to 25/day (about 870/day), and attached the new 6.
- Inbox limits (Dec 22, Praveen, final): all 24 at **15/day** (~360/day, the vendor's limit), no daily ramp. Earlier the same day: 40, then 30. The warm-inbox vendor says their safe limit is 15/day and had cut them to 5; Praveen chose 40 anyway, so watch bounces and spam complaints, and re-check limits each morning in case the vendor caps them again.
- Day 1 (Dec 21): ~490+ sent, 11 bounces, 3 auto-replies (spam-filter challenge, address change, out of office).

## Dec 21, 2026: inbox run-out campaign launched (Smartlead 4886458)
- Warm inboxes (bought pre-warmed; vendor set them up in Smartlead) renew in 7 days and won't be renewed, so Praveen launched one campaign to use them up: **4886458 "Rocco - Amazon sellers $1M+ - free listing - Dec 22 (inbox run-out)"**, all 24,404 verified leads from list 130847, all 24 inboxes attached (18 can send; 6 on upscaleconversionlab.co / upscalebrands.co fail SMTP until Praveen fixes them). The inboxes are shared with 7 other active campaigns.
- Copy: written as the inbox owner (`%sender-firstname%`) about Praveen ("$5M+ in Amazon ad spend managed, accounts at 7-15% TACoS"). Email 1 has 3 even splits (A "your listing, rewritten by tomorrow", B "{{company_name}}'s best seller, redone", C "90 seconds, no call" = video ask), offering a free listing + images + A+ page for a product link. Email 2 (day 3, same thread): the stacked offer, $279/mo, 14-day guarantee, /demo link (utm_campaign=blast_dec22), Gmail fallback for late replies. Forward line: "Not for you? Please pass this to someone who sells on Amazon. They get a free listing too." Small grey footer with address + opt-out. No open/click tracking.
- A TACoS guarantee was not used (it's a results promise with no written terms); it went in as a track record instead.
- Settings as launched by Praveen: every day 04:00-17:00 New York time, mailbox limits cap the volume (about 660/day across healthy inboxes), follow-up to 20%, auto-pause at 200 bounces, stop on reply. Global block list: Amazon, competitors, rocco.works, habitnest.com, brandarenas.com.
- Replies: Smartlead master inbox (no Reply-To available through the API). After expiry, late replies need vendor forwarding or the domains' MX pointed at a forwarder.
- Owed to every lead who replies with a link: the free listing within 24 hours (image studio link mode → Write it for me → Get a review link).
- Hackathon hard rules removed from CLAUDE.md (contest over); product rules kept.
- Cost: $0 new. Next: check bounces/replies daily; stop the campaign when the inboxes expire so the ~19K unsent leads can move to the next mailboxes.

## Dec 19, 2026: Smartlead credits used up, 24,404 verified seller emails
- Praveen: use up the Smart Prospect credits ($159 plan, 30k, expiring) on Amazon sellers at $1M+ with LinkedIn. StoreRadar dropped (too few proven Amazon sellers).
- Claude ran 11 searches through the API (US/CA, revenue $1M–$500M, decision makers, agencies / prep / 3PL / software excluded) and revealed 28,277 credits' worth; only valid emails were copied into **Smartlead lead list 130847: 24,404 contacts** with LinkedIn. Catch-all list 130848 left empty. Details and filter ids in docs/LEAD-ENGINE.md 5e.
- 1,723 credits left on purpose: the rest of the matches are poor fits.
- Marketing cost: $0 new (prepaid). Nothing sent; no campaign started.
- Next: export the CSV → filter with `rank()` + suppression → load a first slice into the v2 drafts once the Rocco mailboxes are confirmed (hard rule 1).

## Dec 17, 2026 (later): cold email copy v2, lead with a free listing
- Praveen: the emails sent so far got (almost) no replies; mail-tester says they land in the inbox, so the copy was the problem. Checked: the Nov 28 Rocco campaign ("your ads pay for searches that never sold", upload a report) went to 188 people, 7 replies, 2 bounces.
- **v2 (all three drafts: HIRE 4859104, APLUS 4859105, AGENCY 4859106):** 4 emails. #1 offers a free listing made by Rocco (3 titles, 5 bullets + backend terms, listing images + A+ page from their own photos, on a shareable review page; nothing touches their account), reply with a product link, **no link in the email**. #2 explains the daily work + the click-through demo (/demo). #3 per offer: price vs a $4–6K hire, guarantee, free read-only look (hire) / A+ skill in Claude, $19 (A+) / agency pricing + 20% partners. #4 a short close. Footer uses the business address from the Nov 28 campaign (postal-address blocker closed).
- Engine: `sequence(offer, campaign, sender)` rewritten, `pageLink()`, `FACTS.makeoverIncluded` (tested against lib/makeover.ts); tests updated, 18 pass, tsc clean.
- docs/LEAD-ENGINE.md section 3: the v2 table and the 24-hour reply routine (link mode → Write it for me → images → Get a review link → reply).
- Still needed before START: which Smartlead mailboxes are Rocco's (hard rule 1), schedule. Nothing sent.

## Dec 17, 2026 (night): LinkedIn content engine, first 10 posts
- New `docs/LINKEDIN-CONTENT.md`: positioning (claims checked against lib/pricing, tier, makeover, home-personas), 5 pillars, post types (comment-to-get, teardown, build-in-public, myth vs fact, carousel), lead-magnet map (17 magnets: link + UTM `utm_source=linkedin&utm_medium=social&utm_campaign=<post_slug>`, keyword, reply text, DM text), 4-week calendar (Dec 21 to Jan 15, weekdays, none on Dec 24/25/31/Jan 1, 8:30 AM ET = 7 PM IST), daily + weekly routine, Zernio rules.
- First 10 posts in `content/linkedin/` (Dec 21 to Jan 7), status `draft`, each with its source checks. No customer results or invented numbers; the roast teardown uses the labelled sample account; the break-even example is the answer page's own.
- Zernio: `accounts_list` (linkedin) returns **no LinkedIn account**, so nothing is scheduled. Nothing published, no replies, no DMs, no connection requests.
- Commenters on our posts go into `data/leads/linkedin-<date>.txt` (the same input as LEAD-ENGINE §5c) as `engaged` signals.
- Costs: $0.
- **Waiting on Praveen:** (1) the Grok `.md` file (to merge and fact-check), (2) Veen's LinkedIn and the Rocco page connected in Zernio, (3) OK on week 1 (Dec 21 to 23) posts and their reply/DM texts.

## Dec 17, 2026: lead engine uses the Smartlead credits; Traxy checked; LinkedIn content session
- **Emails now come from Smartlead Smart Prospect** (Praveen's $159 plan: 30,000 credits, 26,165 left, expiring soon). Free search by company domain found real decision makers for 6 of yesterday's companies; `sp_find_emails` gave 6 emails for **1 credit** (3 valid: Rhino Mats, Mommy's Bliss, Rugs USA; 3 catch-all: Bare Home, Commerce Ink, Zulay Kitchen). "signatureperformance.com" turned out to be a healthcare company: dropped.
- **Drafts now hold 9 leads:** HIRE 4859104 = 6 (Pro Coffee Gear, HydroJug, Global Merchandising Services, Rhino Mats, Mommy's Bliss, Zulay Kitchen), APLUS 4859105 = 2 (Rugs USA, Bare Home), AGENCY 4859106 = 1 (Commerce Ink). Still no mailboxes, no schedule, nothing sent.
- **Traxy.ai** ($79–149/mo): LinkedIn engagement + posting signals. **Sales Navigator** covers job changes and "posted in the last 30 days" but cannot search post text. Plan instead (docs/LEAD-ENGINE.md 5c): Praveen's saved LinkedIn post searches (free), he comments first, pastes the posters into `data/leads/linkedin-<date>.txt`, Claude scores them as `engaged` and finds emails with Smart Prospect. No Traxy, no Sales Navigator for now; Gojiberry still 401.
- **New session** "Rocco LinkedIn content: posts, comment-to-get lead magnets, scheduling" (session_01VUuWKRuxmKtTBK9F5ixysZ): docs/LINKEDIN-CONTENT.md, first 10 posts, Zernio scheduled drafts only after Praveen connects the Rocco LinkedIn account; waits for the Grok .md file.
- **Costs:** $0 new money (1 prepaid Smartlead credit).

## Dec 21, 2026: blue ocean brainstorm
- Praveen wants the landing page to lead with the MCP, a lower price, and a blue ocean. Brainstorm of 8 directions in `docs/BLUE-OCEAN.md` (safe hands for AI on Amazon, listing studio in Claude, agency white-label, agency watchdog, owner's brief, launch kit, reseller safety, ready for AI shopping). Nothing decided; pricing unchanged.

## Dec 19, 2026: Rocco listed for sale on TrustMRR
- Praveen is listing Rocco on TrustMRR's marketplace at **$30,000** (his call). Verified revenue $0; tested on accounts he manages. Every field and deal-sheet answer: `docs/TRUSTMRR-LISTING.md`.
- Lead file checked (Dec 19): 3,400+ leads after overlaps (1,011 agencies, 814 brands, X/Reddit/LinkedIn), reply board 490 posts / 236 drafted replies; all go to the buyer, plus every email found with Smartlead credits before the sale.
- Facts used (read-only Supabase, Dec 19): 14 workspaces, 2 with Amazon connected, 2,265 hiring-signal leads, 61 logged actions; 36 connector tools; 760 tests; demo film in public/demo.
- Open: Praveen's reason for selling, Rocco's LinkedIn/Threads links, Vercel/Supabase plan costs; clean the repo before handover; check the hackathon rules.

## Dec 17, 2026 (evening): Keyword watch visible for every connected account
- Praveen couldn't see Keyword watch: it was only built in the weekly pro run, so existing accounts would wait up to 7 days.
- New dashboard card "Keyword watch" (side column, every paid account with ads) with **"Check my keywords now"**: two read-only DataDoe exports for that one account (keyword targeting by day + SQP), saved in `ws.amazon.keywordWatch[acct]`, reused 30 min, counts against the daily `sync` limit (6/day). Route `/api/w/keywords`, `keywordWatchNow` in lib/datadoe-sync.ts, `keywordWatchOf` (newest of weekly and on-demand).
- `proDue` now also re-runs the weekly pro check when an account's last run has no keyword watch, so tonight's pull fills it for everyone (one extra pro run per account, once).
- Connector `keyword_watch` runs the same check on the spot when there's nothing saved yet.

## Dec 17, 2026 (later): built what official data allows from the DataDive list
- Praveen: "build at least what we can with available data". Organic rank (Rank Radar) needs search pages = scraping, so not built (Rule 6).
- **Listing copy for connected products (build #1):** Products page → "✨ Rewrite it with Rocco" writes 3 titles, 5 bullets and backend terms from the searches that already sell that product (top 15 by orders + clicked-but-unsold), in the marketplace language; seller picks/edits → saves in Amazon with Undo. Backend search terms now have their own save box. One write path for dashboard and connector: `lib/listing-write.ts`.
- **Keyword watch (builds #2 + #6, the honest Rank Radar):** `lib/rules/keyword-watch.ts` (pure, 5 tests). SQP: your share of impressions/clicks/buys per top search, latest week vs before, ▲/▼, one next step. Without SQP: your ads' impressions per keyword, last 14 vs prior 14 days. Shown on the Pro checks card; built in the weekly pro run (`ws.amazon.pro[account].keywords`).
- **Connector tools (`lib/mcp/listingTools.ts`, 4 tests):** `keyword_watch`, `listing_copy_draft` → `listing_copy_publish` (one-time 30-min confirm id, parts the seller said yes to), `listing_undo`, `rocco_usage` (build #9). Listed on /connector and in the server instructions.
- Already covered before: indexing check (#5) = `keywordPlan` in lib/listings.ts; blind spend (#3) mostly = negatives + harvest jobs.
- Not built: listing watch (#4), competitor keyword dive (#7), FC stock (#8). Tests 760 pass, tsc clean.
- Search Query Performance and Brand Analytics are on in DataDoe (Praveen, Dec 19): Keyword watch shows organic share.

## Dec 17, 2026: DataDive MCP researched
- Praveen asked what people love about DataDive's MCP and what Rocco can take. Write-up: `docs/COMPETITOR-DATADIVE-MCP.md` (57 tools, read-only apart from research, copy drafts only; loved: Rank Radar every morning, blind spend, listing change alerts, indexing alerts, copy from keyword research).
- Ranked build list there; top 3: put-live listing copy for connected products, SQP keyword funnel, Blind Spend job. Waiting on Praveen's pick.

## Dec 16, 2026 (night): download all + share for review
- Praveen: some downloads came back as "File wasn't available on site" (.txt), there's no way to get all the images at once, the search-terms text is too small, and teams need one link to review copy and images and send back changes.
- Download now links straight to the stored image with Supabase's `?download=` name, with no server hop that can time out. "Download all images" zips every image in the browser (`components/DownloadAll.tsx`, fflate).
- Share with your team (studio, under the images): "Get a review link" makes `/review/<ws>/<key>` (one per product, `lib/review.ts`, `ws.reviews`). It shows the title, bullets, search terms (with Copy), every image (Download + Download all), and a comment box on each part plus overall notes (`/api/review`). Comments show back in the studio. "Update the shared page" keeps the same link and its comments. Noindex; the key is the only access; nothing touches Amazon.
- Copy results text is bigger (15px).

## Dec 16, 2026: outbound lead engine (intent signals → Smartlead drafts)
- **Built:** `lib/outbound/engine.ts` (pure: dedupe, suppression, score, offer, first line, copy; 18 tests, prices checked against lib/pricing, tier, makeover, guarantee, partners), `scripts/leads/` (Monid client that refuses paid endpoints, `enrich.mjs`, `build.mjs`), `docs/LEAD-ENGINE.md` (sources, signals, scores, daily run, costs, compliance). Lead data in `data/leads/` (gitignored).
- **Sources found:** hiring signal = the existing Supabase `hiring_leads` job (2,011 reviewed posts; 55 US brands + 41 US agencies with recent Amazon-role posts), no new scraper. Shopify signal = StoreRadar (30 live stores with an Amazon MCF / Buy with Prime app, ~10 US, real domains, $0). People + emails = Monid free tools (key saved on this environment; $0; 30 searches + 30 emails a day). **Gojiberry MCP answers 401 to every call** (LinkedIn engagement + job-change signals blocked until it's reconnected). Explee not used (pay per email, sends from its own domains, no competitor-engagement signal).
- **Run 1 (27 companies):** 17 decision makers found, 6 emails, 3 pass every check (HydroJug, Global Merchandising Services, Pro Coffee Gear; all hiring an Amazon ads/marketplace role). Held by the engine: 2 emails at other companies (Bear Down Brands → pureenrichment.com, Zulay Kitchen → samuraiseller.com); 3 wrong-person matches removed by hand (iSpring, Mommy's Bliss, Rhino Mats). The free email finder hit its daily limit; the rest run tomorrow.
- **Smartlead:** 3 DRAFT campaigns, 2-step plain-text sequences each, no mailboxes, no schedule: HIRE 4859104 (3 leads loaded), APLUS 4859105 (0), AGENCY 4859106 (0). Nothing started, nothing sent, no LinkedIn actions.
- **Costs:** $0 (Monid free tier, StoreRadar, Supabase reads). Nothing to log in `marketing_costs`.
- **Blockers for Praveen:** (1) business postal address for the footer (copy says "[POSTAL ADDRESS NEEDED BEFORE LAUNCH]"); (2) which Smartlead mailboxes are Rocco's: the live ones are on `upscale…` / `myrvento.co` domains with sender names that aren't Veen, so confirm they aren't the agency's (hard rule 1) and pick a real From name; (3) Praveen's agency name/domain for the suppression list; (4) reconnect Gojiberry; (5) yes/no to paid email lookups (~$0.012–0.025 each, ~$0.50 for 25) to fill today's missing emails instead of waiting for tomorrow's free quota.
- **Next:** daily run per docs/LEAD-ENGINE.md section 5; tomorrow: emails for the 11 found people without one, then the next batch from `hiring_leads`.

## Dec 16, 2026 (evening): Rocco writes the title and bullets for a new product
- Praveen: "when a fresh listing person is coming they don't know" what to write, and he wants to send the lead a demo now.
- Image studio, link mode, typed-in form: 1) add photos, 2) "✨ Write it for me" (a few words, optional), and Rocco writes 3 titles (most searches / clearest / bold), 5 bullets, backend search terms, the searches it aimed at and up to 3 questions that would make it stronger. 3) Pick a title; the bullets fill in; Copy buttons. Then plan images as usual.
- No link needed for a product that isn't on Amazon yet (preview sku `link-NEW…`).
- `lib/listing-copy.ts` + `lib/prompts/listing-copy.ts` (Opus, low effort, reads the photos, writes in the marketplace's language). Every line passes the listing compliance check plus a health-claim filter (no cure / weight loss / anti-ageing). Route op `write_copy` (counts against the image-plan limit). Free for now; pricing it as a product is Praveen's call.

## Dec 16, 2026 (later): cleaner fallback when Amazon blocks a link
- Praveen tried an amazon.fr link (Yelsi collagen). Amazon didn't show the page to Rocco's server, so the typed-in form opened. He called it junky and asked why it wanted photos.
- Why: Amazon showed the server a robot check, so no title, bullets or photos came through. DataDoe has no catalog read for products outside the connected account, so there is no official source to fall back on.
- The form is redesigned: a clear yellow note saying Amazon didn't open the page and why; title and bullets with placeholders and a rounded textarea; photos added from a pill button (several at once), with thumbnails; no nested dashed box. "Plan" needs a title, plus at least one photo when the page was blocked.
- Next: let the page read try again a few ways (mobile page, English page), so links like this one load on their own. That change needs Praveen's OK first.

## Dec 16, 2026: images from any Amazon product link (preview only)
- Praveen: a new-brand lead is interested; he wants to demo listing + A+ images for their product before they connect their account.
- Image studio (/w/<token>/images) has a new product choice, "🔗 Any Amazon product link (preview only)". Paste a link or an ASIN; Rocco reads that one product page (title, bullets, brand, gallery photos; `lib/amazon-page.ts`) and plans + makes the images as usual.
- If Amazon doesn't show the page (a robot check), the studio asks for the title and bullets, plus uploaded photos. The brand page link in the note still works.
- Preview only: these images are saved as `link-<ASIN>`. "Put on my listing", "Put on my A+ page" and A+ undo refuse them on the server, and the buttons are hidden. Nothing reads or writes any Amazon account's data. Each product counts as one makeover, like any other.
- The studio now opens even before the account's products arrive, so a brand-new account can use link mode.
- Rule 6: the Dec 6 decision allows the public page as a fallback when official data is incomplete. Here there is none: the product isn't in the connected account. Decision logged.
- Checked: the page read works on a real product page from this container (8 bullets, gallery photos). Tests `lib/amazon-page.test.ts`; 725 pass, tsc clean. Not checked: from Vercel's servers (Amazon may show a robot check there; the typed-in fallback covers it). Not clicked through in a browser.

## Dec 14, 2026 (later): A+ skill in Claude, $19 per listing
- Praveen: "add it as a Rocco skill… they turn on Rocco, see the A+ changes in Claude itself, if approved Rocco does that change, and we collect per listing price."
- **Connector tools** (`lib/mcp/aplusTools.ts`): `aplus_plan` (listing + brand page link in the note → 10 images in 5 sections), `aplus_make_images` (renders from the product's own photos, shows the page inside Claude as an MCP App view + a preview link `/aplus-preview/<ws>/<key>`), `aplus_prepare_publish` (exact change + one-time 15-min confirm id, or the $19 link first), `aplus_publish` (after the seller's yes; Amazon reviews it), `aplus_undo`, `aplus_status`.
- **Money:** $19 per listing (the existing makeover product, `DODO_PRODUCT_ID_MAKEOVER`). Without a Rocco plan: one listing's images are free to preview, the $19 is asked when they approve putting it on Amazon, counted only when it goes up. Hire Rocco / Agency keep 10 included. Resellers pay per listing too. After paying, the Dodo page returns to `/aplus-skill?paid=1` ("go back to Claude and say paid").
- **Skill:** `skills/rocco-aplus/SKILL.md`, download `public/skills/rocco-aplus.zip`, landing page `/aplus-skill` (setup: add connector `rocco.works/mcp/login`, connect Amazon, upload the skill). `/connector` lists the new tools.
- One A+ path for both: `lib/aplus-flow.ts` (plan, render, publish, undo) is used by the dashboard route and the connector. `lib/aplus-page.ts` draws the page for Claude and the preview link. MCP route timeout 60 → 300 s (one call makes 10 images).
- Tests: `lib/mcp/aplusTools.test.ts` (free preview → $19 link → paid → yes → published once → undo; plan users; connect first). 722 pass, tsc clean.
- **Not checked live:** the in-Claude view (MCP Apps) has not been opened in Claude yet. If Claude doesn't show it, the preview link in the same answer still works. Also not tried: a real $19 payment returning to the chat, a real publish. Praveen: add the connector in a fresh Claude chat, upload the skill zip, run it on one listing, pay $19 with a test card.

## Dec 14, 2026: A+ plans a full page and follows the brand's own website
- Praveen: the A+ plan was "so basic… just 3 sections" and ignored his note ("make the A+ like https://habitnest.com/pages/weightlifting-challenge"). Cause: the note went to the planner as plain text (the page was never read), and the layout was fixed at 5 images in 3 modules.
- **Full page:** A+ is now 10 images in 5 Standard modules (Amazon's maximum for Basic A+): banner (header), 3 features, 4 steps (four-image module, 220×220), side image left, side image right. Preview, labels, "Put on my A+ page" and the A+ document (`STANDARD_FOUR_IMAGE_TEXT`, right-side `STANDARD_SINGLE_SIDE_IMAGE`) updated. The four-step row goes on only when all four are made.
- **Brand page:** a link pasted in "Anything Rocco should know?" is read (`lib/brand-site.ts`): the page's sections in order and its content photos (no logos, icons, stars, stock fillers). Opus sees the text and up to 6 photos, follows the page's story order, voice and look, and names colours and styling in every image brief. Facts still come from the Amazon listing: prices, offers, reviews, subscriptions and anything not true of the Amazon product are left out. Never reads Amazon or local addresses. If a photo can't be fetched, the plan runs on the page's words only. The studio says what it read ("Planned from your brand page too: N sections and N photos").
- Prompt `creative-v3`. Daily image cap 24 → 40 (one full A+ page is 10 images).
- Tests: `lib/brand-site.test.ts`, updated `lib/creative.test.ts`, `lib/aplus-images.test.ts`. tsc clean.
- Not checked live: the new plan on Habit Nest (no API key in this container). Praveen: Plan again with the same note and look at the 10 briefs before pressing Make all. The four-image module format is from Amazon's A+ API spec; Amazon's validate step runs before anything is published.

## Dec 13, 2026: searches to rank for (two new keyword jobs)
- New job "Searches to rank for" in the New campaigns section (kind `rank`, `lib/rules/rank.ts`), run with the weekly pro checks:
  - **R codes (Brand Analytics):** popular searches (search frequency rank ≤ 250,000, latest week) where every meaningful word is in one of your product titles, you're not the #1 clicked product, it isn't your brand name, and you don't bid on it yet. Up to 10, 5 per product, most searched first. Bid = your median exact CPC × 1.1 (or $0.75), capped $0.30–$2.50.
  - **K codes (Amazon suggested):** Amazon's suggested keywords (`AMAZON_ADS_SP_TARGET_RECOMMENDATIONS_FIND`) for your top 3 advertised products, minus every keyword you bid on and the R picks. Bid = Amazon's suggested exact bid, capped.
- Approve = one campaign "Rocco - Rank - date" ($5 a search, $10–50/day), one ad group per product, exact keywords (`createRankCampaign` in lib/pro-apply.ts, every step dry-run first). Undo pauses it. Same route as the other create jobs (dashboard `/api/w/create-campaign`, connector `make_changes`).
- Data: `lib/rank-data.ts`. Brand Analytics last 7 days, filtered while parsing to searches that could fit a product (Amazon's report covers every search in the marketplace). Costs per account per week: 2 DataDoe tokens (export) + 1 per suggested-keywords read (max 3).
- Ranking answer page (/answers/does-rocco-do-ranking-strategy): new step 2 "Find new searches to rank for", how picks are made, FAQ "How does Rocco find keywords to rank for?". Home Strategy card mentions it.
- Pro checks card says "Brand Analytics … switched on in DataDoe" when it's missing. Ranking answer page updated.
- Tests: `lib/rules/rank.test.ts`, `lib/pro-apply.rank.test.ts`. 714 pass, tsc clean.
- **Not run on a real account yet.** Blocked on Praveen: switch on Brand Analytics + Search Query Performance in DataDoe (Settings → Data tables). First run: check the Brand Analytics export size and that the picks make sense before approving any.

## Dec 13, 2026: no raw Markdown on any page
- Praveen saw "**" and " - " on the ranking answer page on his phone. Cause: answer pages rendered Markdown as plain text.
- Fix: answer pages now render `**bold**` and "- " bullet lists (`Rich`, `Details` in app/answers/[slug]/page.tsx); meta tags, JSON-LD, the answers hub and llms.txt use `plainText`. `mustBeTrue` refuses anything else (stray stars, links, backticks, headings), so a page with raw Markdown can't go live (`lib/answers-markdown.test.ts`).
- Ask Rocco answers and the AI morning brief go through `plainChat` (no stray ** or #, lists as •).
- Checked all 154 sitemap pages plus the main pages in a browser: no raw Markdown left.

## Dec 13, 2026: "Is it only automation, or strategy like ranking?" answered
- A prospect asked after the video: "is this only for specific actions / automation or does it include more info like applying strategies for ranking or anything else".
- **Home page:** new first card in "Still not sure?" (Strategy, full width; CSS leads with the first card when the count doesn't fill the last row of 3). Also in the home FAQ JSON-LD.
- **Answer page (live):** /answers/does-rocco-do-ranking-strategy: strategy per account (profit / balance / growth, launch phase), searches that sell → own exact campaigns → into the listing, brand defense, stock-aware ads, results measured; honest limits (no daily organic rank tracking, no rank manipulation, SQP tactics wait for SQP data in DataDoe).
- **docs/OBJECTIONS.md:** added under brand objections.
- **Reply to the prospect:** drafted in chat for Praveen to send in his own words.

## Dec 9, 2026: Rocco connector can make approved changes in Amazon
- **Built (Praveen: "yes yes yes" to upgrading the MCP):** the personal connector (`/mcp/<key>`, `/mcp/login`) now reads today's jobs and makes the ones the seller approves in the chat, through the same gateway as the dashboard.
  - `todays_jobs` (read only): the dashboard's own jobs and codes, in the same sections, each with "In Amazon:" (what changes), the ACoS of what it touches, plus 30-day sales, ad spend, ACoS vs target and TACoS. One pipeline for both: `lib/today.ts` (`todaysWork`), now used by the dashboard page too.
  - `prepare_changes` (changes nothing): exact list of what will change for the codes the seller chose, the question to ask word for word, and a one-time `confirm_id` (15 minutes, those codes only, saved as `ws.mcpConfirm`). Manual jobs and unknown codes are explained, not prepared.
  - `make_changes` (destructive, needs the id): clears the id first (works once), refuses if today's jobs refreshed (basisKey check), then makes the changes through `lib/make-approved.ts` (the dashboard approve route's own apply path, moved there): daily write cap, approval recorded, dry run then live, logged with "approved in Claude (Rocco connector)", per-row results with steps for anything not made. New exact / brand defense campaigns (H, E) go through the create-campaign builders.
  - `undo_change` (destructive): real undo in Amazon (`undoInAmazon`), marks the change undone. `revert_changes` now refuses changes Rocco made in Amazon and points to `undo_change` (marking them reverted would leave them live).
  - Same checks as the dashboard: paid plan (free first look stays read only), approver role (the connector key acts like the private link; "sign-in required" teams must approve on the dashboard), reseller plan gate, Rocco's kill switch and caps in the gateway.
  - Instructions no longer say "Rocco never changes anything itself"; they spell out pick → prepare → ask → yes → make. /connector page and docs/DIRECTORY-LISTINGS.md updated to match (two "Changes Amazon (after your yes)" tools).
- **Tests:** `lib/mcp/amazonTools.test.ts` (6, real MCP client, Amazon writes mocked). 698 pass, typecheck clean.
- **Not run live yet:** a make_changes call on a real account. First live use should be Praveen in Claude on his own workspace.
- **Next:** resubmit the directory listing text when submitting (it changed); consider a "made from Claude" tag on the dashboard change log.

## Dec 9, 2026: Competitors to target (price only)
- **Built (Praveen: "yes build with price only"):** Products page → "Competitors to target →" on every product with ads and an ASIN (Hire Rocco and Agency; not Reseller, it's an ads feature).
  - Candidates: competitor ASINs shoppers bought through this product's own ads (ASIN search terms tied to its ad groups), plus ASINs or Amazon links the seller pastes (e.g. the category's top sellers). Up to 20 per check.
  - Price check: one Amazon competitive summary read for the product and its competitors (`competitorChecks` limit 20/day). Shopper price = the featured offer with the biggest share, else the lowest offer.
  - Rule: pre-tick only pages where the product is at least 5% cheaper; "about the same" and "they're cheaper" stay unticked, with the reason on each row. Bid = what that page's clicks cost so far (≥3 clicks), else the product's average CPC, capped $0.30–$3.
  - One tap → product-targeting campaign "Rocco - Competitors - <product> - <date>" (dry run then live per step), logged in `ws.amazon.competitorCampaigns`, judged in 14 days; Pause = undo.
  - Code: `lib/competitor-targets.ts` (new; `lib/competitors.ts` is the unrelated /compare pricing data), ops `comp_check` / `comp_target` / `comp_pause` in `app/api/w/products/route.ts`, `CompPanel` in `components/dash/ProductsStudio.tsx`. 7 tests; 692 pass.
- **Live read check (read only, Habit Nest US):** the price read works on book ASINs. The two competitor pages Habit Nest's product ads target (0692726713, 1792339496) are both cheaper ($28.50 and $12.99 vs $39.90), so the card would not tick them.
- Rating and review count: waiting on DataDoe (ask in docs/DATADOE-APLUS-EMAIL.md). They slot into `compare()`.
- **MCP review (Praveen asked what it does):** answer in chat; the MCP is still the Nov version (analysis + change log; never writes to Amazon; no DataDoe data). Upgrade is waiting for his pick.

## Dec 8, 2026 (late night, later): 9 negatives removed; Undo fixed; competitor targeting plan
- **Praveen approved removing the 9 live negatives on Habit Nest US.** Found them live with AMAZON_ADS_TARGETS_FIND (all 9, created 19:32 UTC by Rocco), dry run OK, then AMAZON_ADS_TARGETS_REMOVE: 9 of 9 archived, 0 errors (DataDoe action 8c88a2b4). The 9 action rows are marked reverted with the note "undone by Praveen". Nothing else changed.
- **Bug found and fixed: Undo of a negative could never find it.** The targets export comes back with DataDoe column names (ad_group_id…) but the matcher read short names (gid…), so every lookup missed. Now: a live read of the ad group's negatives first (works minutes after the change), the daily table second (`lib/negative-lookup.ts`: `liveRows`, `renameCols`). The "negatives made today can't be undone" line is gone from the change log. 2 new tests; 683 pass.
- **Competitor targeting (Praveen's post: target only competitors you beat on price, rating or reviews).** Checked the data: competitor prices are available (competitive summary); star rating and review count are in no DataDoe action or table. Amazon's Ads API has them (product metadata), so the ask is added to the DataDoe email draft. Plan and the Helium 10 question are in the reply to Praveen; nothing built yet, waiting for his pick.

## Dec 8, 2026 (late night): Invoice vault for Rocco Reseller
- **Why:** an online-arbitrage seller (TonyGainzzz on X) described the pain: when Amazon asks for invoices on an ASIN, you dig through retailer order history and emails, piece together receipts, and hope they cover what you sold. Nothing in Rocco did this. Praveen said yes to building it, uploads first.
- **Built** (`/w/<token>/invoices`, nav "Invoices": main for resellers, under More for brands; every paid plan):
  - Upload PDF/JPG/PNG (≤10 MB, many at once). Files go to a **private** Supabase bucket `invoices` (created on first use) and are only served back to the uploading workspace (`/api/w/invoices/file`).
  - Claude reads each one (`lib/prompts/invoice.ts` invoice-v1, Opus low effort, PDF as a document block): supplier + address, buyer + address, date, order no, lines (title, qty, unit price, UPC), total. Not-an-invoice and unreadable files are flagged.
  - Lines match to the seller's ASINs by title (`matchLine`: refuses weak or tied matches); the seller can rematch any line by hand.
  - Per-ASIN coverage: units sold in the last 30 days vs units on invoices dated in the last 365 days → No invoice / Short by N / Covered.
  - Per-invoice checks of what Amazon looks for (supplier name+address, buyer name+address, date within 365 days, matched lines).
  - **Download pack** per ASIN (`lib/invoice-pack.ts`, pdf-lib 1.17.1): cover page (ASIN, invoices, units per invoice) + every original unedited. Seller Central steps + Amazon's invoice rules on the page. The seller uploads it; Rocco doesn't touch Seller Central.
- **Not built yet:** forwarding email address (needs an inbound email service); retailer logins are out by decision.
- **Limits:** 60 invoice reads/day per team (`invoiceReads`), 400 kept per account.
- **Not run live:** Claude reading a real invoice (needs a real upload on the deployed site). Tests: 7 new (matching, coverage, checks, cleaning, pack build with PDF + PNG + a broken file, plans/nav); 681 pass.

## Dec 8, 2026 (night): image studio fixes; A+ images can go in directly
- **A+ rebuilt as a real A+ page (Praveen: "this is not A+, this is listing").** Plan is now exactly five images in Amazon's Standard modules: banner (16:9 → 970×600 header image + text), three features (1:1 → 300×300 three-image-text), side image (1:1 → single side image). Images carry no text; Rocco writes the headline/text into A+ fields (editable on each card). A preview shows the page as shoppers see it. Switching Listing ↔ A+ now clears the plan (that's how a listing-style image got made under A+).
- **"Put on my A+ page"** (`lib/aplus-images.ts`, op `aplus_publish`): reads each image's size, centre-crops to the module, imports it to DataDoe as an APLUS_IMAGES file (`sourceUrl`), then VALIDATE → ADD with the ASIN → PUBLISH. Praveen decided: the tap after seeing the images is the approval and it replaces the live A+; the previous document key is saved and **Undo** links the ASIN back to it and publishes it (`aplus_undo`). Not yet run live; first live run will confirm the sourceUrl import and replace behaviour (open questions in docs/DATADOE-APLUS-EMAIL.md).
- Praveen tried the studio: slow planning, had to scroll to find the image, Download opened a tab, no "apply", wanted one full run. Fixed: images land in their own concept card; "Make all N" (3 at a time); "Put all on my listing" (each slot checked by Amazon); Download via `/api/w/creative/file` (attachment); planning reads in parallel, Opus at low effort, live progress steps.
- A+: DataDoe's action schema (`/api/v1/spec/action-scheme`) takes `fileId` (an APLUS_IMAGES file, from POST /files then PUT to `uploadUrl`, or a `sourceUrl` import) in every A+ image component; DataDoe moves it into Amazon's media library. So "Put on my A+ page" is buildable (VALIDATE → ADD → PUBLISH). Open questions for DataDoe in `docs/DATADOE-APLUS-EMAIL.md` (sizes/crop, existing A+ replace vs UPDATE).
- Account use tonight on Habit Nest US: reads (actions list, targets export), dry runs, one empty DataDoe file record (probe, expires in 12h). No Amazon change except Praveen's approved jobs.

## Dec 9, 2026 (later): outreach drafts for AI-cited lists
- docs/OUTREACH-AEO.md: base + agency + news + follow-up emails, per-site openers for the 9 neutral lists Claude cited (The Retail Exec first, cited in 6 of 12 answers), competitor lists skipped, tracker. Contacts not looked up (those sites are outside this session's network); Praveen sends from his own mailbox. Praveen doing G2 + Capterra (+3 Gartner sites) now.

## Dec 9, 2026 (later): AEO audit (OpenAEO method)
- Claude + web search, 12 discovery questions: Rocco named 0/12, cited 0/12 (not yet in the running). Named instead: Teikametrics, Scale Insights, Perpetua, Helium 10, Ad Badger. Most-cited sources: adbadger.com, G2, Capterra, SellerApp, revenuegeeks. All crawler/site checks pass. Full report + ranked fix list + paste-pack: docs/AEO-AUDIT.md; raw answers docs/aeo/2026-12-09/; rerun docs/aeo/run-claude.sh.
- IndexNow key live; submit from Praveen's laptop (`node scripts/indexnow.mjs`): this session's proxy blocks api.indexnow.org.

## Dec 9, 2026: Search Console indexing fixes
- Praveen's Search Console (last update Dec 4): 65 indexed, 87 "Discovered, not indexed", 1 crawled-not-indexed, 1 noindex (a /p/ partner page, intended). Audit of all 186 sitemap URLs: all 200, canonical correct, no stray noindex, unique titles. Causes: sitemap lastmod = build time on every page; 47 pages with 1 internal link; 57 pages under 250 words (mostly help).
- Fixed: real lastmod (`PAGES_UPDATED` in app/sitemap.ts, bump on content changes), `lib/related.ts` ring links (test: every answer ≥4 inbound), help articles noindex,follow + out of sitemap, /press in sitemap, footer links, IndexNow (`node scripts/indexnow.mjs` after content deploys).
- Praveen to do in Search Console: resubmit sitemap; URL inspection → Request indexing for the top ~10 pages a day (home, /pricing, /agency, /reseller, /compare, /answers, /free, best answers); also add the site to Bing Webmaster Tools (import from Search Console).

## Dec 8, 2026 (later): one-account case study dropped
- Praveen: the one-account story isn't good. Founder section now says Veen manages Amazon ad accounts daily and automated the job; Proof answers (brand tab, "Where are the case studies?") say Rocco is new and the proof is the reader's own account (free first look + 14-day refund). `CASE` / `caseProblems` removed; docs/CASE-STUDY.md kept for reference only.
## Dec 8, 2026 (evening): first live approvals on Habit Nest, what broke, and the jobs redesign
**What happened.** Praveen approved real jobs on Habit Nest US. One "Block" job sent 11 negatives: 9 went live, 2 were rejected by Amazon as duplicates, but all 11 showed as made. The "new exact campaign" job failed with an empty error and told him to make it in the Ads console. He also saw blocks on broad terms he needs on.
**Fixed and shipped:**
- Campaign create: Amazon rejected the "·" in the name (the dry run doesn't check names). All campaign/ad group/budget-rule/portfolio names now go through `adName()` in `lib/datadoe.ts` ("Rocco - Exact winners - date"); Amazon's own error text is shown (`amazonError`). Tap "Try again" on the card.
- Per-row results like a bulk sheet: after every live write Rocco waits for DataDoe's result and reads "Item N" errors (`itemOutcomes` in `lib/apply.ts`). The card shows "9 live · 2 not made" with each row's reason. Same-change duplicates in one batch are sent once.
- Blocking is stricter (`lib/rules/negatives.ts`): rows are merged per ad group first; a search is blocked only on a statistical no-sale or obvious junk, never on economics alone; head terms are protected (anything you bid on as a keyword, and short searches sharing a word with a search that sells). ISBN-style ASINs are recognised.
- Undo for negatives: DataDoe returns no IDs for new negatives, so Undo looks them up in the daily targets export (`lib/negative-lookup.ts`, ~2 DataDoe tokens). Today's 9 aren't in that export until tomorrow.
- Migration 010 (Agent Policy: stop switch + write log) was missing in production: applied. Two stray action rows (N9, N10, the rejected duplicates) removed.
- **Jobs redesign (Praveen: "still fragmented"):** fixed sections, in order: Stock · Searches to block · Bids (every bid change) · Budgets · New campaigns · Coupons & promotions · Listings & offers (`CATS`/`CAT_OF` in `lib/jobs.ts`). "Approve all" is per section; the global approve-everything button is gone. Every card has a "What happens in Amazon" box (`ACTION`), e.g. Block = negative exact in that one ad group, your keywords stay on.
- **Judged on ACoS and TACoS, not dollars:** hero reads "N jobs today. ACoS X% vs your Y% target, TACoS Z%"; each card shows the ACoS of what it touches (last 30 days) instead of "~$/mo". Per-product targets stay in Strategy.
- **Coupons & promotions (`lib/promos.ts`):** a coupon job for the next gifting/sale date in that account's marketplace (e.g. US Christmas: run Dec 20 → Dec 25), and Brand Tailored Promotions (cart abandoners, recent engagers, repeat/high-spend, followers) when traffic is there. Steps only: DataDoe has no coupon/promotion action ("Invalid action type").
- Harvest undo now pauses the new winners campaign.
**The 9 live negatives (Habit Nest US):** fitness journal, workout journal, budget planner, guided journal, home organizer, 5 minute journal (all in New_SP_Multi-Products_Best_Perf_Last60days_KWs_Broad); weightlifting transformation journal for women (NEW_SP_ALL_SQP_June+July23…Broad); ASINs 0692726713 and 1792339496 (these two were sent as keywords, so they block nothing).
**Next:** Praveen decides whether to remove the 9 now; re-run pro tactics with SQP on; re-test campaign create.
**Costs:** ~2 DataDoe tokens (targets export). No marketing spend.

## Dec 8, 2026 (later): photo, anonymous case study, change log summary fix
- Veen's photo added (public/veen.jpg, 400×400). Case study is anonymous ("an Amazon brand Veen manages as a day job"); brand name scrubbed from code, fixtures and case docs (stand-in "Acme Home"). Historical logs still mention it internally.
- Praveen's change log screenshot (62 changes: 6 worked, 4 no effect, 3 worse, 49 being checked) exposed a labelling bug: summary said "Inconclusive 41 / Reversed 3". Fixed (`verdictOf`: not_enough_data → being checked; labels match the filters). Screenshot not published: retake after deploy, with no brand/ASIN/product names.
- Prompt for finding the 3-4 case-study numbers saved in docs/CASE-STUDY.md.

## Dec 8, 2026 (later): DataDoe's answers → honest trust claims, real disconnect
- DataDoe answered the six questions. What changed: our self-ID headers never reach Amazon (Amazon sees DataDoe's app); no pause API (urgent stop = email contact@datadoe.com, no time promise); DELETE /util/sellers-and-vendors/{id} disconnects (rows/files purged after 30 days, audit logs 12 months, AMC first, Amazon authorization stays); no training confirmed in writing (ToS, Privacy, DPA, Dec 3); vendor chargebacks have no reason code or dispute status.
- Fixed live copy: home Trust card, /agent, docs/data-policy.md (/data-policy), suspension answer; rewrote the compliance draft (still waiting on a lawyer + Praveen's call). Data-policy draft now waits only on Rocco's own DPA.
- Disconnect and "delete my Rocco" now call DataDoe's DELETE (`deleteDoeAccount`, guarded by `doeAccountShared`); ROUTINE/LIGHTS-ON hand-delete step now only for logged failures. 636 tests pass.
- Can't be met through DataDoe today (told Praveen): Amazon-visible self-identification as Rocco, and a one-minute stop of DataDoe's own fetching.

## Dec 8, 2026 (evening): pro tactics 1–6 + dashboard redesign
- **Pro tactics built** (docs/PRO-TACTICS.md "Built Dec 8"): auto targeting groups, organic cannibalization, SQP keyword choice, brand defense campaign, Sponsored Brands bids + SB/SD findings, best child ASIN swap. New jobs in Today's work; weekly run per account (~10 DataDoe tokens/week). Formats dry-run checked on Habit Nest; nothing live.
- **Blocker for Praveen:** SQP is disabled for the DataDoe org, so tactics 1 and 2 don't run yet. Switch on Search Query Performance (and per-ASIN SQP) in DataDoe Settings → Data tables.
- **Production bug fixed:** the new home page's `.tw` class (3-column grid) collided with the dashboard's "Today's work" `.tw`, breaking job cards on rocco.works/w/*. Home classes renamed `.hw`/`.hw-k`/`.hw-more`.
- **Dashboard redesign** (`app/w/[token]/page.tsx`): hero → jobs first (were ~3,500px down, now ~1,000px; page 6,950 → 5,100px). Strategy is a one-line prompt above the jobs until set (was a huge open form), then a side card. Side: strategy, Ask Rocco, new Pro checks card, what worked, coming up, settings. Below the jobs: ROI, numbers, branded split, schedule, season, office. Office room starts closed (strip stays). Amazon connection panel opens by itself only when the seller has something to do, not while loading.
- ~16 DataDoe tokens spent on read-only sample exports for the tactics.
- Tests pass (vitest), tsc clean.
- Note for Praveen: the gated Habit Nest case study (other chat) conflicts with "don't use Habit Nest as a showcase". Decide before filling it.

## Dec 8, 2026 (later): founder + case study slot on the home page
- Founder section and hero byline with Veen's round photo slot. x.com and instagram.com are blocked from this session, so the photo couldn't be fetched: Praveen to add public/veen.jpg (square, 400px+).
- Case study from the Habit Nest account: built, hidden until numbers + screenshots + owner's permission (docs/CASE-STUDY.md lists the 11 stats that work and the best 4 for the page).
- Not built: cal.com strategy-call link in the FAQ. Hard rule 2 bans call-booking flows; adding it could disqualify the entry. Revisit after Dec 16.
- Dashboard redesign per buyer type is happening in another chat; nothing touched here.

## Dec 8, 2026: speed, real analytics, change log filters, fairer result checks
- **Images page fixed:** it still checked only the old Higgsfield key, so it said "switching on soon" with Gemini on. Now uses `imageEngine()`.
- **Slow tabs:** server functions ran in Washington (iad1) while Supabase is in Tokyo, so every DB round trip crossed the Pacific. `vercel.json` now pins functions to `hnd1` (Tokyo). Layout + page share one workspace read (`lib/workspace-page.ts`, React cache). New `app/w/[token]/loading.tsx` skeleton shows instantly on every tab tap.
- **Analytics rebuilt on daily data** (`lib/trends.ts`): it plotted one rolling-30-day point per check, so every line was flat. Now sales/ad sales/profit, listing conversion rate, sessions, ACoS+TACoS vs target, organic share, CPC, CTR per day (30d) / week (90d, 180d) / 2 weeks (1 year); KPIs vs the previous period; last 2 days left out while orders ship.
- **Change log:** filter by result (with counts) and type, search keyword/ASIN/campaign, sort newest/oldest/biggest/best result.
- **Result checks:** were judged as soon as one day of data existed (and auto-undo could fire on that). Now: blocked searches 7 days; bids, budgets, new campaigns 14 days; schedules 21 days; plus minimum clicks (bid 20, new keyword 15, budget 30); last 2 days left out for attribution lag; give up at 45 days with "too little traffic". Copy updated site-wide from "a week later" to two weeks.
- **Pro tactics audit:** docs/PRO-TACTICS.md (what Rocco does, 8 gaps ranked, build order for Praveen to pick).
- Tests 538 pass.
## Dec 8, 2026 (later): live for every Amazon account
- Praveen: don't position only for $3,000+, every Amazon account. Removed the spend floor from the home page, the small-budget answer, compare pages' NotForYou, plan cards, /pricing description and the old /preview/home kicker. Prices unchanged.
- The honest test everywhere is now: connect free, see the dollar value of every fix, buy only if it beats the price.
- Merged main (Listing makeover docs) and pushed the branch to main so Vercel deploys it. After deploy: check rocco.works and the hackathon tracker's 'Check installation'.

## Dec 8, 2026 (later): home page rebuilt for all four buyers
- Praveen asked for the whole page to speak to brands, agencies, resellers and vendors, cut the clutter and make it great. Order now: hero (all four) → safety strip → Who's reading? tabs → How it works → What I handle (8 jobs tagged by buyer) → Text me → Still not sure? → three plans → 6 FAQs → final CTA.
- Cut: 3rd hero button (Try it here), hero step list + tick list, 'I learn how you work' with the made-up $1,284/13x card, 'Nothing happens in the dark' (merged into How it works), the data-tools vs Rocco table, Dr. PPC price bars, countdown, value calculator, 3 FAQs already answered above.
- Fixed: persona Connect buttons now carry their plan (agency_annual x10 seats, reseller_annual, annual) so checkout opens on the right product.
- Checked desktop + phone screenshots. 626 tests, build OK. Marketing cost $0.

## Dec 8, 2026: home page talks to each buyer and answers their objections
- "Who's reading?" tabs (brand / agency / reseller / vendor) right after the hero: their day in their words, their first objections answered, the plan that fits, and who should pick something else. Hero chips deep-link each tab.
- "Still not sure?" wall: trust, control, proof (no case studies yet, said plainly), price vs VA/agency/$49 tools, free AI, what if Rocco shuts down.
- Only true-today claims: vendor tab says early access (no live vendor test); no 'who built Rocco', compliance confirmation or client-report-email claims (their answers are still drafts). A test fails if any link points at a draft.
- Kept the hero headline and brand-owner kicker (Dec 3 positioning); changing it is Praveen's call.
- Checked on desktop and phone (Playwright screenshots). 626 tests pass; build OK. Marketing cost: $0.

## Dec 7, 2026: versus pages (objections doc, last table)
- New /compare pages: amazon-ads-agent, datadoe-claude, amazon-ppc-autopilot, amazon-ppc-va, pacvue. Each states who should pick the other option, with a sourced price (checked Dec 7 via web search: Ads Agent is a closed beta with no published price; Pacvue quote-only, ~$500/mo or ~3% of spend estimates; m19 Autopilot EUR 49/mo, Daniks.AI Lite $49/mo; PPC VA $1,000-1,700/mo).
- Already existed and kept at their URLs: dr-ppc, claude, chatgpt, helium-10-ads, teikametrics, perpetua, amazon-ppc-agency. The doc's /compare/rocco-vs-<slug> paths 301 to them; /answers/chatgpt-for-amazon-ppc 301s to /compare/chatgpt.
- Left out on purpose: "Veen on call" on the agency page (Ask Veen is held, hard rule 2); "autopilots hide decisions" reworded so we don't claim what a competitor lacks.
- Answers now link their versus page (`versus:` front matter, 11 answers). 623 tests pass; build OK.
- Next: flip draft answers as their conditions come true; re-check competitor prices before quoting them in outreach.
- Marketing cost this session: $0.

## Dec 7, 2026: objection answer pages (from Praveen's objections doc)
- Saved the doc as docs/OBJECTIONS.md. Wrote all 42 Part 2 answer pages in content/answers/. Each page carries its "Must be true"; a page is live only if that holds in the code today.
- Live (25): can-ai-tools-get-amazon-account-suspended, does-rocco-need-approval, undo-rocco-changes, rocco-results, rocco-free-trial, what-if-rocco-shuts-down, white-label-amazon-ppc-ai, manage-multiple-amazon-ad-accounts, amazon-ppc-approval-workflow, rocco-kill-switch, custom-ppc-strategy-per-client, approval-fatigue, rocco-vs-agency-tools, connect-client-amazon-account, is-my-amazon-ppc-profitable, amazon-ppc-autopilot-wasted-money, amazon-ppc-small-budget, pause-amazon-ads-out-of-stock, amazon-brand-defense, rocco-for-amazon-resellers, why-did-i-lose-the-buy-box, amazon-aged-inventory-what-to-liquidate, rocco-and-repricers, should-wholesale-sellers-run-amazon-ads, rocco-reseller-pricing.
- Drafts (17), and what each waits for: who-built-rocco (company name, address, Veen's photo and LinkedIn); is-rocco-amazon-compliant (DataDoe confirming self-ID reaches Amazon; lawyer review); rocco-data-policy (a DPA to offer); rocco-pricing (INR, GBP and CAD prices); is-rocco-ai (Ask Veen (held, hard rule 2)); rocco-agency-channel-protection (written channel-protection policy); rocco-liability (ToS liability wording + lawyer); amazon-ppc-client-report (RESEND_API_KEY + EMAIL_FROM); rocco-billing-options (INR/UPI and wire billing); rocco-coverage (public dated roadmap); amazon-ppc-hands-off (WhatsApp/iMessage alerts live (LoopMessage keys)); amazon-ppc-launch-seasonal (per-product phases); amazon-listing-suppressed-fix (full suppressed-listing fix flow); start-selling-on-amazon-dtc-brand (launch playbook + Ask Veen); rocco-marketplaces (each marketplace tested + local prices); amazon-account-health-alerts (Seller Performance on in DataDoe + live test); rocco-vendor-central (test on a live Vendor Central account).
- Merged two older pages into the doc's URLs (301 redirects). /answers now has an "Every buyer" group. 70 answer pages build; 621 tests pass.
- Next: versus pages (Dr. PPC, Ads Agent, DataDoe + Claude, $49 autopilots, VA, agency; /compare/chatgpt, /claude, /dr-ppc already exist), then flip drafts as their conditions come true (change `published: false` to `true`; the gate checks the rest).
- Marketing cost this session: $0.

## Dec 7, 2026: Agent Policy, controls, modes, agency, brand/reseller/vendor, trust, billing, answer pages (built)
- Shipped all 8 phases of docs/build-plan.md on branch `claude/compassionate-babbage-rmf5ud` (6 commits). Every Amazon write now goes through one gateway (stop, own-account check, approval, pause, listing compliance, price min/max, daily cap, logged with old/new values and a 7-day check).
- New pages: /w/<token>/queue (all clients), /health (account health + brand defense), /vendor, client portal /c/…, client invite /i/…; change log export (CSV/PDF); "Reply 1 to approve"; answer pages now Markdown in content/answers with a "Must be true" publish gate.
- Tests: 621 pass (was 593 before Phase 5). `next build` passes.
- Not built / needs Praveen: see docs/build-plan.md section 12 (DataDoe self-ID + sync pause, Ask Veen, pricing decisions incl. starter plan / GBP / CAD / UPI / wire, Seller Performance switch in DataDoe, RESEND_API_KEY + EMAIL_FROM, objections doc).
- DataDoe Agent Policy email drafted in Gmail (not sent).
- Marketing cost this session: $0.

## Dec 7, 2026: build plan for Agent Policy, controls, modes and buyer-type features (plan only)
- Read the repo and wrote `docs/build-plan.md`: what exists, what each of the 9 builds needs, order, and 11 open decisions (D1–D11). No feature code yet; waiting for Praveen's OK.
- Found: Amazon writes go through 15 separate `runAction` call sites (no single gateway); the change log is keyed by account *name*; the kill switch is an env var (needs a redeploy); no per-account pause; no self-identification on DataDoe calls.
- Pricing bug found: 10 accounts on Hire Rocco + extras = $62/account/mo vs $179 on Agency monthly; and 24 agency accounts cost more in total than 25. Options in the plan (section 8).
- Blockers for Praveen: DataDoe agent-identification + schedule pause (D1, D2), Ask Veen vs hard rule 2 (D3), pricing (D4), UPI/wire/GST (D5, D6), objections doc link (D7), PDF + email libraries (D8), DataDoe vendor/account-health data (D9, D10), scope before Dec 16 (D11).
- Marketing cost this session: $0.

## Dec 7, 2026: connect-first onboarding + image studio on Gemini
- **Every CTA is now "Connect your Amazon · free"** (home hero/bottom/sticky/stage, /pricing chooser, /reseller, /agency, answers, preview, partner pages). Each starts the free first look with the plan the visitor picked (annual/monthly/reseller/agency + seats) remembered on `ws.audit.plan`; `hireUrl()` uses it, so the paywall at the first approval opens the right checkout. A DataDoe line sits under each CTA ("Secure connection through DataDoe, an Amazon-approved data partner"). Home shows "1 Connect · 2 See everything · 3 Pay when you approve the first change".
- **The first look loads everything:** change history import (was paid only), Rocco's plan/brief (refreshManager now runs for audit), Products & profit, analytics charts, the client report, the log's history. All writes still answer 402 and open checkout (Products studio writes included; read ops listing/missing/launch_plan allowed).
- **Live checklist after connect** (chatseo-style, real states from /api/w/amazon/status): Connected through DataDoe ✓ → reading 30 days of ads/search terms/stock/sales (N reports in) → reading change history → writing your plan → opens the dashboard (or 2 minutes after data if the plan is slow).
- Signed-in team with no plan: the connect card is primary; "Rather pick a plan now?" folds the plan picker under it.
- **Image studio on Gemini (Nano Banana Pro)** with Higgsfield as fallback: lib/gemini.ts, lib/image-store.ts (Supabase public bucket `creatives`, created on first use), lib/makeover.ts (10 makeovers included in Hire Rocco/Agency, one per SKU; $19 more via Dodo). No live image made yet.
- Tests 534 pass. chatseo.app couldn't be opened from the build container (DNS blocked), so the flow follows Praveen's description.
- **Dec 8: Claude created the $19 one-time Dodo product "Rocco · Listing makeover" via the API** (`pdt_0NtedGM9jgR1BFdJGqoOq`, USD, SaaS tax, localized pricing on, no license keys) and set `DODO_PRODUCT_ID_MAKEOVER` in Vercel (Production + Preview); live from the next deploy. Optional `GEMINI_IMAGE_MODEL` (default `gemini-3-pro-image`). Not yet tested: a real $19 purchase adding one makeover credit.
- Cost note: each first look now costs the history read (4 DataDoe tokens) + one Claude plan call per brand. AI/API costs aren't deducted from contest profit.

## Dec 6, 2026: new campaigns: ASIN winners + Launch ads
- Built (1): competitor ASINs that sell now get their own product-targeting campaign inside the "New campaigns" job (searches still go to exact), each blocked as negative product in its old ad group. Wasted ASINs (negative product) are now one tap too.
- Built (2): "Launch ads" on the Products page for products with no ads: Amazon's suggested keywords + bids for the ASIN, seller unticks / sets budget, one tap makes an auto campaign + a keyword campaign (exact + top 5 broad). Pause = undo; 14-day check date saved.
- Formats checked with DataDoe dry runs on Habit Nest + one live read of keyword suggestions (no changes made). Not yet run live. Details: docs/NEW-CAMPAIGNS.md. Tests 523 pass.
- Gemini key: Praveen adds `GEMINI_API_KEY` in Vercel (Production) himself; the studio code switch is next.

## Dec 6, 2026: listing studio decisions + first A+ makeover test (Habit Nest Weightlifting, private)
- Decisions (Praveen): listing makeover = **$19 per listing**, **10 free makeovers included in Hire Rocco**. Image model = **Nano Banana Pro through Google's own Gemini API** (~$0.134 per 1K/2K image, ~$0.24 at 4K, half price in batch). Higgsfield is out for the product: it has Nano Banana Pro at ~2 credits but no public API (MCP/CLI only), so Rocco's server can't call it. Rule 6 relaxed: official Amazon data first; the public listing page may be read only as a fallback when official data is missing fields.
- Test (private, not a case study; nothing published): A+ only, Weightlifting journal only (ASIN 0998656186), per Praveen. Found in the live A+: carousel card 1 says "bodyweight home workouts" (wrong product), alt text is keyword-stuffed and ends in "card deck", the Workout 21 spread repeats, no gym imagery, no "needs a full gym" message (refunds ~5.5%).
- Draft made: new hero (real cover cutout on a generated gym scene), 4 rebuilt carousel cards from real Weightlifting spreads only (habitnest.com's Workout 10/30/65 images are bodyweight circuits and were rejected), an in-gym module, and a "built for a full gym / training at home?" module; plain alt text. Rocco draws all text; models make text-free scenes. Kling spend on the test: 19 credits (~$0.20). Files kept in the session scratchpad, not in the repo.
- Next: Praveen reviews the draft → if approved, publish through DataDoe A+ actions (needs his explicit OK). Then build the studio in Rocco: Gemini key via the secure form (host generativelanguage.googleapis.com), replace the Higgsfield path in lib/creative.ts, $19 checkout + 10 free credits for Hire Rocco.

## Dec 6, 2026: first live approval on Habit Nest + review fixes
- Praveen approved "Lower 53 bids". DataDoe made 50 of them in Amazon in 1 s (action 2680a72d, 50/50 success, all 50 = the "lower" bids of the 10%-target run), but Rocco logged each change in its own write, ran past the 60 s limit and showed "Couldn't reach Rocco". The 50 were not in the change log (no Undo, no 7-day check). Also the route cut approvals at 50 codes.
- Fixed: one log write per approval; 300 codes; 300 s limit; a clear message if the connection drops ("some changes may already be made, check the change log").
- Fixed: codes restart every run (B13 can be another keyword tomorrow). The page now sends what each code meant; approve refuses (409, nothing changed) if the run moved on. Rocco's AI notes are tied to the exact keywords (basisKey) and hidden if written before a strategy change: that's where "against a 30% target", "room to win more sales" on a lower-bids card and "Both keywords" on a 14-bid card came from.
- Budget pacer now says what it checked on the schedule card (it found no winner running out of budget, so it had no job to show).
- To do: Praveen re-approves the bid job once so the 50 are logged with Undo (re-sending the same bids changes nothing in Amazon).

## Dec 5, 2026: DataDoe switch-on list
- docs/LIGHTS-ON.md step 4 now lists every DataDoe Action Rocco calls, grouped by product (ads, reseller, restock, listings/A+); step 5 adds `amazon_ads_placement_by_campaign_by_date` (10 tables) and the optional Marketing Stream (AMS Traffic + Conversion) for hourly data.

## 2026-12-05 · Kling model cost test (listing studio)
- Praveen's Kling price: $6.99 for 660 credits = ~1.06 cents/credit. Same "what's in the box" prompt on three cheaper models: Nano Banana 2 = 15 cr ($0.16), every label and size right; Kling 4.0 = 4 cr ($0.04), good photo but wrong labels (9/2", 15/16") and all wrenches the same size; Kling 3.0 = 1 cr ($0.01), garbled text and 10 wrenches. Nano Banana Pro (first test) = 20 cr ($0.21).
- Proposed design: Rocco draws all on-image text itself (exact sizes/claims, brand font); the model makes text-free scenes and product shots (Kling 4.0 for scenes, Nano Banana 2 where product detail must be exact). Seller's own white main photo kept; scenes made once and reused; re-renders only on the seller's request.
- Cost per full listing (6 images + ~7 A+ images): ~$0.55 to ~$2.10 in Kling app credits plus a few cents of Claude. Kling API pricing still to confirm. Pricing of the separate product: Praveen to decide.

## 2026-12-05 · Listing + A+ studio test with Kling (private, WORKPRO B0B6YVS93C)
- Praveen allowed a one-off read of one Amazon listing for a private test (hard rule 6 unchanged unless the test convinces him). Read the listing page + workprotools.com, rewrote title/bullets/search terms, and made 3 images with Kling (model: Nano Banana Pro via Kling, 2K): lifestyle hero, feature infographic, A+ header (970x600). 60 Kling credits (340 → ~280). Outputs in the session scratchpad only; not published, not a case study.
- Learned: Kling's model takes public image URLs directly (no upload needed); about 30s a render; text on images comes out clean; small product-detail slips need a review step (infographic size row shows two open-end-up wrenches). Environment now allows workprotools.com, www.amazon.com, kling.ai, s15-kling.klingai.com.
- For Rocco: needs a Kling developer API key (access + secret) and a decision on rule 6 (paste-a-link reading of Amazon pages) vs official-only (seller's own listing via DataDoe + brand site).

## 2026-12-05 · Ad depth: placements, budget pacer, schedule job, branded split, negative line (docs/AD-DEPTH.md)
- After the Dr. PPC check, Praveen asked for five ad features. All on Hire Rocco / Agency only (`AD_KINDS` adds `pacing`, `daypart`; cards behind `can(ws, "ads")`), all through approve → dry run → live (idempotency key) → log → undo.
- **Placement Boost** (`lib/rules/placement.ts`): Top of search / Product pages vs target, rest of search as baseline; ±20 points a step, 0–900%; one change per campaign per day. Daily pull now exports `amazon_ads_placement_by_campaign_by_date` and the current %s from `amazon_ads_campaigns_raw`, so it's one tap (`AMAZON_ADS_CAMPAIGNS_UPDATE` with the full list; undo restores it). Uploaded reports: change in points, manual.
- **Budget pacer** (`lib/rules/budget-pacer.ts`, C codes): profitable campaigns that hit their budget on ≥ 3 days and ≥ 25% of days, under 90% average use (no overlap with the G budget job), +30% max inside the monthly limit. From daily totals, and the reason says so; names the run-out hour only with Marketing Stream hourly data.
- **Branded vs non-branded** (`lib/rules/brand-split.ts`): stored on each search term snapshot; dashboard card with both ACoS figures and the non-branded share.
- **Negatives:** each reason now states the real line, which is **2× clicks-per-order** (expected orders ≥ 2, floor 10 clicks), not 3×. Rule unchanged.
- **Schedule job** (`lib/rules/daypart.ts`, D codes): "Day-of-week schedule" from daily totals; "Day-and-hour schedule" only with ≥ 14 days of hourly data. Amazon SP budget rule +20% on the best days for 8 weeks (`lib/budget-rules.ts`: ADD → ASSOCIATE, undo REMOVE). Weekday/hour ACoS card on the dashboard.
- Fixed on the way: `hostOf` (lib/track-server.ts) crashed the dashboard in `next dev` (Next's dev headers object says it has `.headers`); it now checks for `.get` first.
- **Praveen to do:** DataDoe Settings → Actions: switch on `AMAZON_ADS_SP_BUDGET_RULES_ADD`, `…_ASSOCIATE`, `…_REMOVE` (CAMPAIGNS_UPDATE is already needed). Optional: Amazon Marketing Stream (AMS Traffic + Conversion) per account for hourly data. Then run one placement change and one schedule rule on Habit Nest: neither write shape has been run live yet.
- Cost: up to +6 DataDoe tokens a day per account group (placement, campaigns raw, hourly). Marketing cost this session: $0.

## 2026-12-05 · Recurring partner payouts recorded; pricing + preview live
- Merged the partner PR (copy: 20% of every payment while the seller stays) and closed its gap: billing now writes one `partner_referrals` row per payment (keyed by Dodo payment id, replays ignored). First payment is due after the 14-day guarantee; renewals are due as soon as they're paid. Migration 009 applied on Supabase (table was empty). /admin/partners lists each payment as its own payout.
- /pricing one-chooser (Reseller · Hire Rocco · Agency, one Yearly/Monthly switch, comparison table) is live on rocco.works; /api/health shows reseller + agency products set.
- /preview/home (proposed 60-second homepage, noindex) is deployed for review; live homepage unchanged until Praveen approves (docs/STORY-REVAMP.md).
- 489 tests pass, build ok.

## 2026-12-03 · Partner commission copy: 20% recurring
- Praveen confirmed the partner offer is **20% of every payment for as long as the referred seller stays a paying customer**, not 20% of the first payment only. Copy updated in `lib/partners.ts` (offer line, FAQ, meta/OG, which also feeds llms.txt and the WebPage JSON-LD), `components/partners/Parts.tsx`, `/admin/partners`, `docs/PARTNERSHIPS.md`, `docs/PARTNER-PAGES-PROMPT.md`, `CLAUDE.md`. The worked examples in PARTNERSHIPS.md that said $837 / $84 were the old 30% math; they now match 20% ($558 a year, about $56 a month).
- **Flag, not built:** `lib/billing.ts` / `recordReferral` still write one `partner_referrals` row per team and ignore renewals (`workspace_id` is unique). Later payments are not listed for payout, and no renewal payout date was invented. Cookie window (60 days), first-partner-wins, and "due after the guarantee" are unchanged. `docs/PARTNERSHIPS.md` still says "Paid by Praveen after day 8", which does not match the 14-day guarantee the code uses; left as written.
- Marketing cost this session: $0.
## 2026-12-03 · /pricing: one plan chooser for all three plans
- **Problem (Praveen):** /pricing showed Hire Rocco first; Reseller and an Agency card only further down. Now one chooser at the top (`components/PlanChooser.tsx`, `#plans`): Rocco Reseller · Hire Rocco ("For brand owners" badge) · Rocco Agency, side by side on desktop (all three CTAs above the fold at 1280×800), stacked on phones with Hire Rocco first. One Yearly / Monthly switch for all three (default Yearly). Each card: who it's for, price for the period, the plan's existing checkout path, free audit (Hire; Reseller with `tier=reseller`), 5 features. Agency card has a compact −/+ seats input (same `useSeats`/`SeatStepper` as /agency) and a link to /agency for the price table.
- **No price, plan, guarantee or checkout change.** Card data from `lib/plan-cards.ts` (PRICE, RESELLER_PRICE, AGENCY, agencyPrice). The Reseller and Agency start buttons were extracted from `ResellerPlans` / `AgencyPlans` (`ResellerStart`, `AgencyStart`) and reused, so /reseller, /agency and /pricing share one code path. Hire Rocco keeps the hire sheet (HireButton) and local PPP prices.
- **Comparison table** (`#compare`, `lib/plan-compare.ts`): feature rows read `can()` (ads, listing copy/A+/images, Tidy + Actions studio, Buy Box, aged stock, restock, sourcing, profit), accounts (3 + $49/mo on Hire and Reseller; seats on Agency), autopilot (ad jobs only, so Reseller = approve every change), teammates (MAX_MEMBERS 25 on every plan), report (agency name on Agency), guarantee. Mobile uses the `.cmp-t td[data-label]` caption pattern.
- Removed from /pricing: the old Reseller and Agency sections, the "Everything that's included" groups (now the table) and the ValueCalc block (Hire-only; keep short). Kept: steps (made plan-neutral), Dr. PPC SpendCompare + links, FAQ (deduped: "Which plan is right for me?", accounts/billing/guarantee answers now cover all three). Product JSON-LD now lists Reseller offers and an Agency AggregateOffer. `components/PricingPlans.tsx` deleted (unused). New title/description name all three plans. /reseller and /agency link "Compare all plans →" to /pricing#plans.
- Tests 488 passing (+8 in `lib/plan-cards.test.ts`: card prices both periods, agency bands, local price, table cells vs `can()`). tsc + next build clean; lint-copy only the known channel-research.md failure. Checked desktop 1280 + iPhone 13 (yearly and monthly) with test product IDs: no horizontal scroll, no page errors, all 19 buttons/links clickable; Hire opens the hire sheet; Reseller → `/api/auth/google?intent=hire&plan=reseller_annual|monthly`, Agency → `…plan=agency_annual&seats=10` (+ updates seats), audits → `intent=audit` (+ `&tier=reseller`), same as before.
## 2026-12-03 · Proposed "story in 60 seconds" homepage at /preview/home (not live)
- Praveen: someone landing on rocco.works should understand everything in a minute and go straight to pay. Built a preview, not a change: `/preview/home` (noindex/nofollow, not in sitemap or llms.txt, no links to it). Live homepage untouched.
- Seven one-screen sections: hero (who, promise, price, Hire Rocco + free first look, routes to Reseller and Agency) → typical leaks (no stats) → how it works in 3 steps with sample visuals → first 14 days (day 0 / 1 / 7 / 14, early-access line) → three plans side by side with one yearly/monthly switch, each button on its existing checkout path → trust → footer CTA. Prices from lib/pricing.ts + lib/tier.ts; samples labelled.
- Files: app/preview/home/page.tsx, app/preview/home/story.css (route-only), components/preview/StoryPlans.tsx. Copy, reasons, what changes if approved and open questions: docs/STORY-REVAMP.md.
- Checked: next build + tsc clean; desktop 1280 and iPhone 13, no horizontal scroll, no page errors; toggle shows $99 / $279 / $179 monthly. Tracker on the page via the layout.
- **Praveen:** read docs/STORY-REVAMP.md, open /preview/home after deploy, answer the 6 open questions.

## 2026-12-03 · Rocco Agency live
- Merged the agency build (tier "agency", seats, /agency with seat calculator, add-on accounts, "Prepared by" on client reports). Six Dodo products created via API; IDs set in Vercel (Production).
- Agency checkout switched to Dodo Checkout Sessions (`/api/checkout/agency` → `POST /checkouts` with product_cart quantity = accounts), because Dodo's docs don't confirm `quantity` on static /buy links. API accepted a 12-account session. Still to see once: the hosted checkout total = accounts × price.
- 480 tests, build clean.

## 2026-12-03 · Approved Dec 3 drafts published: Reseller findability, brand-owner hero, honest numbers, repricer copy, Sourcing for Hire Rocco, free sourcing tool hidden
- **Reseller findable (§16):** "Reseller" in the top menu after Pricing (desktop + phone Menu), "Rocco Reseller ($99/mo)" in the footer after Pricing, and a small line under the homepage buttons "Arbitrage or wholesale? Rocco Reseller, $99/mo →" (all from `RESELLER_PRICE`).
- **Homepage hero (§22):** kicker "For brand owners spending $3,000+ a month on Sponsored Products", H1 "Your Amazon ads, managed every morning. You just tap approve.", sub with `PRICE` + `GUARANTEE_DAYS`, same buttons (Hire Rocco, demo, try, "See my account free first"), plus the "not for" line (free tools / Rocco Reseller). The animated HeroFlow steps were the old sub and are no longer on the homepage (component kept). Homepage now has its own title + description matching the new positioning.
- **Honest numbers (§23):** "Early access: Rocco is new. We'll show real, dated results here as soon as the first accounts have them." under the sample savings card. Sample labels added where they were missing: /demo window chrome ("sample account · made-up numbers", visible during the guided tour too), the pre-connect dashboard sample (HeroDashboard), and results from "Try a sample" on every free tool (MagnetTool) and /tools/ad-roast. Homepage hero visual aria-label says sample; its office line no longer shows "N1". LeakEstimator said "Rocco ($2790, once)": now "$2,790 a year". No testimonials or customer results found on public pages. DRAFTS-DEC3 §23: first case study = a customer account shared with permission, never Praveen's own/client accounts.
- **Repricer copy:** FAQ "What if I already use a repricer?" on /reseller (in the FAQPage JSON-LD via `Faq`) + the one-line note under "Buy Box lost: match in one tap". docs/RESELLER.md section moved to "Published Dec 3".
- **Hire Rocco includes Reseller jobs (Q3):** /pricing Hire Rocco card: "Includes everything in Rocco Reseller: Buy Box price match, aged stock, sourcing check"; lib/help.ts rocco-reseller answer says the same. Dashboard menu (`lib/dash-nav.ts`, tested): full tier gets Sourcing under More, reseller keeps it in the main bar. /w/<token>/sourcing already works for full tier (`can()`); checked a full-tier team's page renders with Sourcing in the menu.
- **Free sourcing tool hidden:** `lib/public-sourcing.ts` (`publicSourcingOn`). `ROCCO_PUBLIC_SOURCING_ACCOUNT` stays unset (no own/client account powers public tools): /free card, sitemap and llms.txt entries hidden, the page is a noindex "coming soon" with links to /reseller and other free tools; the in-app sourcing page hides its link to it. Set + redeploy = everything shows as before (both states built and checked).
- Tests 466 passing (+4: `lib/dash-nav.test.ts`, `lib/public-sourcing.test.ts`), tsc + next build clean, lint-copy only the known channel-research.md failure. Checked desktop + iPhone 13: home (hero, menu, footer, early-access line), /pricing, /reseller, /demo, /free, /free/sourcing-roi-check (off and on), /tools/ad-roast; no horizontal scroll, no page errors.
- **Not touched:** agency plan (other helper). **Praveen:** nothing to set; keep `ROCCO_PUBLIC_SOURCING_ACCOUNT` unset until a dedicated account exists.
## 2026-12-03 · Rocco Agency (third product): per account, 10+ / 25+ / 50+
- **Price (Praveen approved):** per Amazon account per month billed yearly: 10+ $149, 25+ $119, 50+ $99 (yearly $1,788 / $1,428 / $1,188 per account); monthly $179 / $143 / $119. Minimum 10. Everything in Hire Rocco per account incl. Reseller jobs, one login, named approvals, client report per account with the agency's name. Self-serve.
- **Dodo (done by Claude via the API, live):** six products created and read back (names, prices, intervals, SaaS tax, PPP on, no trial, guarantee + "not affiliated" in descriptions). IDs in docs/DODO-SETUP.md. **Praveen/parent: set the six `DODO_PRODUCT_ID_AGENCY_*` env vars in Vercel and redeploy**; until then /agency says "Opening very soon".
- **Not verified:** whether a static Dodo link honours `quantity` > 1 on a subscription (docs and checkout host blocked here; the API accepted a checkout session with quantity 12). First real test: /agency → 12 accounts → Monthly → checkout must show $2,148/month.
- **Code:** tier "agency" (`lib/tier.ts`: `AGENCY`, `agencyPrice`, `can()` = everything), checkout with `quantity` + band product (`lib/payments.ts`), billing sets `ws.tier = "agency"`, `ws.seats` from the paid quantity, `ws.agencySubs` per subscription (`lib/billing.ts`), account limit = seats (`lib/accounts.ts`; connect route answers 402 with an "add accounts" link), Account page "N of M accounts used" + Add 5/10/25 + agency name (shown as "Prepared by" on /w/<token>/report), PostHog `purchase_completed` plan=agency + seats, `checkout_started` tier=agency + seats, morning Buy Box check for agency accounts too.
- **Pages:** `/agency` (seats selector 10–200, band + totals, price table, for / not for, FAQ, Product + FAQ JSON-LD, sitemap, llms.txt), third card on /pricing (add-only), line on /partners/agencies, footer "For agencies", help `/help/rocco-agency`.
- **Adding accounts later** = a second agency subscription for the added accounts only (priced at the new total's band), so existing seats are never charged twice. Its refund removes only its seats.
- Tests: 475 passing (+13 in `lib/agency.test.ts`, fixture `fixtures/dodo-payment-agency.json`). tsc + next build clean; lint-copy only the known channel-research.md failure. Checked desktop + iPhone 13 on a local build with a seeded agency team: /agency (30 accounts monthly → $143, $4,290/month; yearly $42,840), /pricing card, /partners/agencies link, Account page (12 of 12 used, add links), report "Prepared by"; no horizontal scroll.

## 2026-12-03 · Praveen's review, items 7–15, 25, 26 (fixes + checks)
- **7 idempotencyKey 400:** every DataDoe call with a key goes through `runAction` → `idemKey` (checked all 20 callers; `action-agent` dry runs send no key). Found and fixed a second bug: keys over 120 characters were cut, not hashed, so a long SKU's `…:verify` and live write could share one key, and several routes pre-cut keys (`.slice(0, 80/100/120)`) so two different approvals could collide. `idemKey` now hashes anything over 120; the pre-cuts are gone. Tests: products-save keys with spaces, slash, `+`, unicode and a 160-char SKU (valid characters, ≤ 120, stable, unique, verify ≠ live).
- **8–10 analytics noise:** verified the filter and rebuilt it as tested functions (`isNoise`, `isLinkScanner`, `isChunkError`). ChunkLoadError reload now also catches unhandled promise rejections (how Next loads chunks). Link-scanner visits register `$bot_suspected` / `is_bot: true`. EmptyRanges: nothing in our code or node_modules references it (only Safari / in-app WebView scripts), so it stays filtered, not marked as a bot.
- **11 homepage counters:** server HTML now has the real numbers ($1,284, $5,988 / $3,348 / $2,790 per year). The "$-206" came from requestAnimationFrame's timestamp being earlier than the start time (negative progress → negative ease); frames are clamped in `lib/countup.ts` (also used by components/CountUp and the dashboard RoiCard). Counters on screen at load keep the final number; below the fold they count up from 0 when scrolled in. Reduced motion: no animation.
- **12 demo:** morning line is date-aware (`lib/demo-season.ts` on lib/season.ts; neutral line today). "Block 6 searches" lists all 6 (top 3 + Show all). Approving no longer adds to "Saved so far, measured"; it shows "+~$390/mo approved today · pending measurement". No internal codes in the office lines or change log (the real dashboard's "Taking N1 to Amazon…" now says the job title). Price card uses PRICE and drops "every marketplace".
- **13 /tools/ad-roast:** "$2,790/year" from PRICE; break-even ACoS explained under the settings and in the FAQ; new "Your margin before ads (%)" input (break-even = margin, blank = 1.5× target). License-key box removed (Dodo products issue no keys); devices that saved an old key stay unlocked and /api/unlock still validates old keys.
- **14 /pricing H1:** "Hire Rocco. Or Rocco Reseller for arbitrage and wholesale." Also fixed "Nothing changes on its own" (autopilot exists) and "Restock… alerts with the exact steps" (restock is one tap).
- **15 help:** removed the duplicate "undo" entry; rewrote what-rocco-does-not-do, listing-changes and what-approve-does to match the code (search terms / title / bullets / text A+ / images into slots 2–8 with approval; never main image, A+ image modules, prices on Hire Rocco, coupons, SB/SD); said plainly that listing, A+, price and removal writes have only passed dry runs. Marketplaces on /pricing, homepage FAQ and /help/currency-and-marketplaces: "every marketplace DataDoe connects; changes verified live in the US so far, other marketplaces in early access". Reseller help footer asks for the seller or store name.
- **25 events:** host on every browser event (super property) and on server events where there's a request; plan = hire | reseller. New `reseller_page_viewed`, `first_job_shown` (once per team, `ws.firstJobShownAt`). `job_approved` is now server-side per job (approve, create-campaign, restock), the client copy is gone so counts don't double. `purchase_completed`: plan = hire | reseller, monthly/annual moved to `billing`. /admin sends nothing; /w page views carry `app: true`. "Internal" filter steps in docs/ANALYTICS.md.
- **26 email links:** the app sends no email today. Added `lib/utm.ts` (`emailLink`, `tagEmailLinks`, tested) for every future email; documented in docs/ANALYTICS.md.
- **Not touched (other helper's area), flag for them:** app/reseller says "Every change is logged and can be undone" but removal orders can't be undone. Also "every marketplace" still appears on /compare/dr-ppc, lib/compare.ts, components/compare/AiCompare.tsx and lib/answers-more.ts (not in this item's list).
- Tests 431 passing (78 files), tsc and next build clean, lint-copy only the known channel-research.md failure. Checked desktop + iPhone 13: homepage counters (no $0 at load, no negative in 40 ms samples, reduced motion shows finals), /pricing, /demo, /tools/ad-roast (margin 38 → break-even 38%), help pages; no horizontal scroll.

## 2026-12-03 · Reseller review items 17–20: repricer awareness, scale, free sourcing check, Reseller audit (docs/RESELLER.md §5–8)
- **17 Repricer awareness** (`lib/repricer.ts`): no official "repricer on" signal (no SP-API Automate Pricing endpoint, nothing in DataDoe's Actions or export catalog; checked live). Detection by evidence: per-SKU price history (≤ 14 points, live Buy Box checks + Rocco's own writes incl. Undo); suspected at ≥ 2 changes in 48 h without Rocco or a Rocco price moved within 24 h; plus an "I use a repricer" toggle. Read-only Buy Box rows: no Match, why it's losing (above featured by $X / at min floor / no featured offer or not among offers / FBM vs FBA / inactive listing / price isn't why). Server refuses a match on read-only SKUs (409). Proposed FAQ + feature line are in RESELLER.md "Draft copy (not published)".
- **18 Scale** (`lib/reseller-bulk.ts`): "Match all N within your min/max" (`/api/w/reseller/price/bulk`: per-SKU check, dry run → live with idempotency, one log entry + Undo each, skipped list with reasons, daily write limit); min/max by rule (cost + Amazon fees + X% ROI, max = min × Y or price × Y, preview via one fee read); CSV import (template + common headers, matched by SKU/ASIN, preview, merge; optional send costs to DataDoe COGS).
- **19 Free sourcing check** at `/free/sourcing-roi-check` (no login, ≤ 10 ASINs, US, 5/day per IP, 200/day total, bot checks), on /free, sitemap, llms.txt. **Praveen: set `ROCCO_PUBLIC_SOURCING_ACCOUNT` in Vercel** (Habit Nest US id for now; uses that account's quota). Unset = "temporarily unavailable".
- **20 Reseller audit:** /reseller's free audit carries `tier=reseller` (`ws.audit.tier`); Today shows reseller jobs (Buy Box lost, aged units + fees, stranded, out of stock) read-only, no ad jobs, every approve opens "Start Rocco Reseller · $99/mo". ≤ 3 reads per audit.
- **Checked live on Habit Nest (reads + dry runs only, no live write):** free-tool path (3 ASINs: 2 Buy, 1 Thin, ~5 s); stock (25 rows) + Buy Box on 20 SKUs (18 won, 2 no featured offer → reason "no featured offer"); fee quotes for the rule (e.g. $39.90 SKU, cost $15.96, 20% ROI → min $29.60, max $44.40); 3 pricing-update **dry runs** for a bulk plan → VALIDATED; listings snapshot: 46 SKUs, 13 inactive, 2 out of stock, statuses "Inactive"/"Incomplete". Only in tests: live bulk write, repricer detection over real days, rate limits across servers.
- Tests: 437 passing (+31: `lib/repricer.test.ts`, `lib/reseller-bulk.test.ts`, `lib/reseller-routes.test.ts`; fixtures `reseller-price-history.json`, `reseller-import-repricer-export.csv`). tsc + build clean. Screens checked desktop + iPhone 13 (seeded memory store): Buy Box card with match all + a read-only SKU, min/max panel (toggle, rule, CSV preview), Reseller audit Today + hire sheet, free tool with a live result; no horizontal scroll.

## 2026-12-03 · Rocco Reseller ($99/mo, $990/yr): approved, in progress
- Praveen chose the price and name. Shared contract on main: `lib/tier.ts` (`ws.tier` full | reseller, `can()`).
- Two helpers building in parallel: (1) plan plumbing: Dodo products, billing sets tier, gating, /reseller page, pricing card, docs; (2) features: Buy Box lost + one-tap price match inside min/max (with undo), aged stock before storage fees (price drop / removal order), sourcing ROI checker (/w/<token>/sourcing), one-line daily summary.
- Praveen will need: two new Dodo products + env vars DODO_PRODUCT_RESELLER_MONTHLY / _ANNUAL; DataDoe Actions on for LISTINGS_PRICING_UPDATE and FBA_REMOVAL_ORDERS_ADD.

## 2026-12-03 · Praveen approved everything; no Habit Nest in public
- PostHog: asked the analytics session (it manages project 760057's filters, shared with Arenas and App Broom) to add the Rocco internal filter (Veen's 6 workspace ids, is_bot, /admin) scoped to rocco.works, and to build the two funnels. Done: filter on by default, Rocco dashboard https://us.posthog.com/project/760057/dashboard/2445866 with hire + free-audit funnels (docs/ANALYTICS.md).
- Two helpers: (1) publish approved copy (Reseller line/menu/footer, brand-owner hero, early-access line, repricer FAQ, Hire Rocco includes Reseller jobs + Sourcing in its menu, hide free sourcing tool until a non-client account powers it); (2) build Rocco Agency (tier, seats, /agency, 6 Dodo products).

## 2026-12-03 · Praveen's full review: answers, fixes in progress, drafts
- **Merged and pushed:** fixes 7–15 + 25–26 (431 tests) and Reseller 17–20 (462 tests, build clean). Marketplace claims everywhere now say changes are verified live in the US only. /reseller no longer says removal orders can be undone.
- **Needs Praveen:** decide which account powers the free sourcing tool (`ROCCO_PUBLIC_SOURCING_ACCOUNT`; it uses that account's Amazon quota); review drafts in docs/DRAFTS-DEC3.md + repricer copy in docs/RESELLER.md; save the PostHog internal filter (docs/ANALYTICS.md); insights broken down by `plan` on purchase_completed must switch to `billing`.
- Answers to Q1–6 given in chat (facts from code + Supabase): only live change on record = Nov 25 ad pause (58 ads, Habit Nest US, approved by Praveen) + Nov 17 negative test. No live price change, removal order, shipment plan, listing or A+ write yet.
- Two helpers: (A) bugs 7–15, marketplace/listing claims, analytics 25–26; (B) Reseller 17–20 (repricer read-only mode, bulk approve, min/max rules + CSV, free sourcing tool, Reseller-intent free audit).
- Drafts (16, 22, 23, 24) and recommendations (21) in docs/DRAFTS-DEC3.md: not published.

## 2026-12-03 · STATUS SNAPSHOT (read this first)
**Live on rocco.works:** Hire Rocco $2,790/yr or $279/mo, flat (no price ladder), 14-day money-back guarantee; free read-only audit before paying (one Amazon account, one pull, instant first look in ~15 s, 14 days); partner program at 20% of every payment for as long as the referred seller stays a paying customer (billing still records the first payment only); dashboard reworked per Praveen's fix list (measured value first, ROI at the real plan price, net-profit estimates, brand keywords protected, 7-day cooldown, live job counts, honest growth %, strategy first); exact search-to-product links; one-tap pause of out-of-stock ads with undo; Account page with delete; PostHog identity, internal switch and full funnel events.

**Already set in Vercel (checked Dec 3, names only):** Dodo API key, webhook secret, annual + monthly + extra-account products; DataDoe, Anthropic, Google sign-in, Supabase, PostHog, LoopMessage, cron secret. Missing: HIGGSFIELD_KEY, reseller products.

**Done by Claude on Dec 3:** Supabase migrations (007 + 008 security lock + partner share default), checked all DataDoe actions Rocco needs with dry runs (all 5 valid; reads proven live), checked Vercel env names.

**Dec 3, later:** Claude created both Rocco Reseller products in Dodo through the API (yearly pdt_0NtHcC9aLDNaqPKNUo6P0, monthly pdt_0NtHcCEecndeQDIHF9oDD) and set their IDs in Vercel. Reseller checkout goes live with this deploy.

**Waiting on Praveen**
1. ~~Supabase migrations~~ done by Claude via the Supabase connection (Dec 3): 007 applied, 008 locks three database functions to the server key (security advisor warning), partner share default 20%. Live /api/health: all tables ok.
2. Dodo product descriptions: say 14-day guarantee.
3. DataDoe → Settings → Actions: switch on AMAZON_ADS_ADS_UPDATE (out-of-stock pause), plus LISTINGS_PRICING_UPDATE, FBA_REMOVAL_ORDERS_ADD etc. if wanted.
4. Real tests: free audit with a second Google account (connect → read-only jobs → pay → changes work); one partner purchase via /p/CODE, then refund; open rocco.works/?internal=1 on each device.
5. HIGGSFIELD_KEY in Vercel for the image studio.
6. Weekly: delete expired unpaid audit accounts in DataDoe (docs/ROUTINE.md).

**Open decisions**
- Smaller plan (listing images + A+ only): price + Dodo product.
- Kling: does the plan include API keys? (app credits are usually separate from the developer API).
- Brand kit from the seller's website for A+ / image tone, and a swappable image engine tested on Habit Nest photos (Nano Banana 2 / GPT Image / FLUX.2 vs Higgsfield).
- Arbitrage mode (Buy Box lost + one-tap price match, aged stock, sourcing ROI check): target before Dec 16 or not?
- Real proof (fix 14): first measured Habit Nest results → first case study.

**Numbers:** not checked in this snapshot. Revenue: Dodo dashboard / TrustMRR; marketing costs: `marketing_costs` + entries below.

## 2026-12-03 · Rocco Reseller: plan plumbing + site ($99/mo, $990/yr)
- **Payments** (`lib/payments.ts`, `lib/paywall.ts`): plan ids `reseller_annual` / `reseller_monthly` → Dodo products `DODO_PRODUCT_ID_RESELLER_ANNUAL` / `DODO_PRODUCT_ID_RESELLER_MONTHLY`. Links keep metadata_ref / partner / plan and add `metadata_tier=reseller`. `hireUrl(ws)` defaults to the team's own product; `upgradeUrl(ws)` = Hire Rocco yearly. Products not set → `/reseller?soon=1`, which shows "Opening very soon, email human@rocco.works" (no broken link). `/api/health` lists both.
- **Billing** (`lib/billing.ts`): `ws.tier` from the product paid for (`planOfProduct`); `ws.plan` monthly/annual as before. Paying for Hire Rocco upgrades a reseller to "full"; a replayed or overlapping reseller payment never downgrades a running Hire Rocco period. Partner referral amount = what was paid. PostHog `paid`, `renewed`, `purchase_completed` and the browser's `checkout_started` carry `tier` (and the right amount).
- **Sign-up:** /reseller → Google (`intent=hire&plan=reseller_*`) → reseller checkout → /welcome → connect Seller Central. Without Google, `/api/hire {plan}` returns the reseller checkout link directly. The hire sheet and the plan step have a "Rocco Reseller, $99/mo →" link (no third button).
- **Gating** (`lib/plan-gate.ts`, on `can()` from `lib/tier.ts`): 402 `{error: "This is part of Hire Rocco. Upgrade to use it."}` from approve (ad proposals), text YES (ad proposals), create-campaign, goals, strategy, tidy, creative (images), actions, products (listing ops + A+; costs stay). Autopilot skips reseller teams. Today page drops ad proposals (negative/harvest/bid/budget/placement/structure; out-of-stock ad pause stays) before buildJobs, hides strategy/goals/Tidy/search terms with small "Included in Hire Rocco: Upgrade" notes. Images, Tidy, Actions pages and the Products "Listing →" panel show the note. Nav: resellers get Sourcing (🔎, /sourcing, built by the other helper) instead of Images and Tidy.
- **Site:** `/reseller` (server-rendered, Product + FAQ JSON-LD, who it's for / not for, free audit path), second smaller card + FAQ on /pricing, help article `rocco-reseller`, llms.txt, sitemap.
- Tests: `lib/tier-plans.test.ts` (10) + fixture `fixtures/dodo-payment-reseller.json`. Full suite 378 passing, tsc + build clean. Screens checked desktop + iPhone 13: /reseller, /pricing, a seeded reseller dashboard (Today, Products, Images, Tidy), a full dashboard for comparison; no horizontal scroll.
- **Praveen:** create the two Dodo products and add the env vars (docs/DODO-SETUP.md → "Rocco Reseller products").
- Known gap: the jobs header's "This week: N distinct fixes found" still counts ad fixes from past runs for reseller teams (lib/job-history.ts weekTotal); harmless but worth filtering later.
## 2026-12-03 · Reseller features: Buy Box job, aged stock, sourcing ROI, morning line (docs/RESELLER.md)
- For the Rocco Reseller plan, and full-plan teams get them too. Pure logic `lib/reseller.ts` (28 tests), DataDoe calls `lib/reseller-amazon.ts`, routes `app/api/w/reseller/*`, "Buy Box & stock" card on Today (`components/dash/ResellerJobs.tsx`, one line in the page), min/max table, `/w/<token>/sourcing`.
- **Buy Box:** one competitive summary for ≤ 20 in-stock SKUs (cached 6 h; morning check for reseller teams), lost / shared / won by page-view share; one-tap match inside the seller's min/max (min = theirs, else break-even from cost + Amazon's fee estimate; no min = no button). `AMAZON_LISTINGS_PRICING_UPDATE`, dry run first, logged, **Undo** sets the old price back.
- **Aged stock:** columns added to the daily inventory export (no extra tokens): units past 180/270/365 days + Amazon's surcharge and storage estimates; one-tap −10% (never below min, undoable) or a removal order (return / dispose / liquidate, confirm box, not undoable).
- **Sourcing:** paste/upload ≤ 50 ASIN + cost (+ prep, shipping) → Buy Box price + Amazon's fees → profit, margin, ROI, Buy / Thin / Skip, CSV. No sales rank (no official source for it), said in the UI.
- **Morning text:** one line when there's something ("3 Buy Boxes lost · 2 SKUs out in 5 days · 40 units aging into fees"), also for teams with no ad jobs.
- **Checked live on Habit Nest (reads + dry runs only):** 25 stock rows, 20 SKUs checked in ~3 s (18 won, 2 with no featured offer), 190 units past 180 days (~$64 fees coming), sourcing of 4 ASINs in ~5 s. Price update and removal (dispose + return) passed DataDoe dry runs. **No live write was sent:** first real price change + Undo to be tested with Praveen.
- **Praveen:** DataDoe → Settings → Actions: switch on `AMAZON_LISTINGS_COMPETITIVE_SUMMARY_FIND`, `AMAZON_LISTINGS_FEES_ESTIMATE`, `AMAZON_LISTINGS_PRICING_UPDATE`, `AMAZON_FBA_REMOVAL_ORDERS_ADD`. Costs: ~1 DataDoe token a day per reseller account + 3 per approved change (docs/COSTS.md).

## 2026-12-03 · Discussion: what Rocco does for arbitrage / wholesale sellers
- Today Rocco is built for brand owners who run ads. For arbitrage (OA/RA) and wholesale, the useful parts are: restock (one tap), out-of-stock and stranded stock (first look), Buy Box lost alerts (steps only), aged / overstock flags (>180 days), profit per SKU with costs, and the Actions page (removal orders, price changes, if switched on in DataDoe). Not useful for them: ad jobs (many don't run ads), listing copy, A+ and images (they don't own the brand).
- Gaps an "arbitrage mode" would fill, all from official APIs (no scraping): Buy Box lost today with the live winning price (AMAZON_LISTINGS_COMPETITIVE_SUMMARY_FIND) and one-tap price match inside the seller's min/max; aged stock before storage fee dates with one-tap price drop or removal; a sourcing check (upload ASINs + buy cost → fees via AMAZON_LISTINGS_FEES_ESTIMATE + current Buy Box price → profit and ROI per unit). Pricing: $279/mo is likely too high for most; fits the smaller-plan idea. Decision pending (Praveen).

## 2026-12-02 · PostHog tracking fixes (requests from the analytics session, Praveen: push to main)
- **Visits now join signups.** Server-side `$identify` at signup/sign-in/free-audit start (`identifyServer` in lib/track-server.ts) reads posthog-js's own cookie (`ph_<key>_posthog`) and joins that anonymous browser to the workspace id the server events use (signed_up, amazon_connected…). The browser also identifies on every team page now (it only did on the setup screen). Email signups (/api/hire) now send `signed_up` too.
- **Internal switch:** `?internal=1` → opt out of capture + no replays, saved in `localStorage.ph_internal`, re-applied every load; `?internal=0` → back on. Checked in a browser: no events while opted out (only PostHog's config/flags load).
- **New funnel events:** `hire_sheet_submitted` (Google or email, + whether it's an audit), `checkout_started` on any Dodo link with `plan` and `amount_usd` (checkout links now carry `metadata_plan`), server `purchase_completed` on the first successful payment with `plan` + `amount_usd`, same person as signed_up.
- **The 40 $exception events:** not the demo tour. 27 = Outlook/Bing link scanners ("Object Not Found Matching Id… MethodName:update"), 9 = an iOS Safari quirk ("Can't find variable: EmptyRanges"), both now dropped before sending; 3 = ChunkLoadError from tabs open across a deploy, now reload once automatically; 1 generic iOS "Type error". Demo tour + hire sheet driven on desktop and iPhone: no errors.

## 2026-11-26 · Discussion: Rocco for beginners and non-US sellers (no build)
- Not before Dec 16: both are lower-paying buyers, and the contest is scored on profit. Exception: let established sellers in other marketplaces in fully (UK, DE, CA, AU, JP), since DataDoe, currency display and local prices already work there.
- Found: `lib/region.ts` picks the version of Rocco by the visitor's IP country (non-US → report-email mode) at signup (`app/api/hire`, Google callback). It should go by the Amazon marketplace connected, not where the person is. No VAT handling anywhere: EU/UK sales include VAT, which inflates sales and makes ACoS and break-even look better than they are.
- Beginners later: a "launch" mode (listing readiness, first campaigns with a hard spend cap, plain-word daily explanations, reorder dates), approve-every-move only, a cheaper plan capped by ad spend that upgrades itself when spend grows (price is Praveen's call). Until then: free tools, guides, free audit.

## 2026-11-26 · Discussion: one-tap listings + A+ in the brand's own tone
- Today: backend search terms one tap (exact searches); title/bullets = seller edits with suggested words; A+ = Claude drafts text modules, seller edits, one tap submits (Amazon reviews up to 7 days); images = Higgsfield renders from the real product photo, one tap into listing slots 2–8.
- Gap 1: no brand kit yet (tone, colours, claims from the seller's own website). Proposed: seller pastes their site URL → Rocco reads their own pages (not Amazon, so no scraping rule issue) → brand kit used by every draft and image brief.
- Gap 2: A+ images can't go in by API: DataDoe has no A+ image upload (Amazon's A+ image modules need an Amazon upload ID). A+ images are made by Rocco, then added by hand in A+ Content Manager. Ask DataDoe whether they plan an upload action.
- Image engines (web check, Nov 26; vendor-written rankings): Google Nano Banana 2, OpenAI GPT Image 1.5/2, FLUX.2, Seedream lead for product shots; Kling's developer API is billed separately from the app plan. Plan: make the engine pluggable and test 2–3 on Habit Nest photos before choosing.

## 2026-11-25 · Instant first look while history loads
- Praveen asked for it after the free-audit test (history takes hours). New `lib/first-look.ts` (tested) + `POST /api/w/amazon/first-look` + `components/start/FirstLook.tsx` on the waiting screen.
- Two live reads: the **Listings** snapshot (`amazon_listings_with_cogs`, no date range, so it's there right after connecting) + Amazon's own issue check on the top 20 active SKUs. Findings with real counts and named products: out of stock at Amazon with nothing inbound, stranded stock, listing errors, inactive, no backend search terms, fewer than 3 bullets, no product cost.
- Live on Habit Nest (read-only): 13 seconds. 49 SKUs, 25 active: 2 out of stock with nothing on the way, 1 with Amazon errors, 16 inactive, 2 with no backend search terms, 1 with no cost.
- Cost: one DataDoe export (~2 tokens) + one read action per look; cached 6h per account; max 4 fresh looks an hour per team. Paid, trial and active free-audit teams.

## 2026-11-25 · Connect screen: real status instead of a fake checklist
- Praveen's free-audit test: Seller Central connected, Ads not, yet the waiting screen "ticked" search terms and campaigns. That list was a timed animation. Now it shows each report's real state from DataDoe (the same health check as the dashboard card, refreshed every 2 minutes): in / Amazon still sending / needs Amazon Ads.
- Copy fixed: "first fixes within a few minutes" said one thing, "first data loading (a few hours)" another. Truth: Amazon's first load takes a few hours (up to 48). Account label "CA · CA" now reads "Amazon CA".

## 2026-11-25 · Dashboard fix list, part 2
- #8 Day to day (`lib/job-history.ts`, tested): nothing changed in the last 7 days is suggested again (its result isn't in yet); each item is tagged "suggested before" or "follow-up: changed before, still off target"; the jobs header shows "This week: N distinct fixes found (~$X/mo, each counted once) · M approved · K on hold while I measure".
- #9 Strategy: when not set, the strategy form opens before the jobs, and the jobs header says which strategy they follow ("Balance · 30% target ACoS (my defaults: set your strategy above)").
- #10 Chart: stops at the last complete day (today and a newest zero-sales day after a selling week are left out).
- #11 Growth %: only compared when the period before has real data on most days; otherwise "not enough history before this to compare".
- #13 Profit: when costs are missing, a note names the products without a cost per unit and links to Products to add it.
- Checked with fixture reports on a local preview: no page errors.

## 2026-11-25 · Dashboard fix list (Praveen's doc), part 1
- Decisions (Praveen): free read-only audit before paying; 14-day money-back guarantee; price ladder removed; no smaller plan yet (being built by helpers in parallel).
- #4 Brand keywords: bids on brand keywords (account name minus marketplace, plus `brandTerms` in strategy) are never lowered and never negated unless `allowBrandCuts`. Every bid reason now states the keyword's own ACoS across all its searches, so it can't look like it contradicts one search's row.
- #3 Net value: bid value = p × (spend − sales × break-even) for cuts, p × (sales × break-even − spend) for raises (p = bid move). Cuts between target and break-even show $0 ("brings them back to your goal"); raises now carry value.
- #1/#2 ROI card: leads with value measured in the last 30 days vs the price of the plan the account is on (unknown plan = monthly $279, never flattering). Estimates shown smaller. Below 1×, it says why (ACoS already under target, small spend).
- #5 Season checklist: rows with no direct job link to the related one ("Budgets aren't the limit today; the bid raises on winners are ↓") instead of "Nothing needed today".
- #6 ACoS labelled by source: hero = Sponsored Products searches, last 30 days; numbers grid = all ads, chosen range.
- #12 Job counts live in the jobs header, add up, and change as jobs are approved ("2 one-tap · 1 step for you · 1 done ✓").
## 2026-11-25 · 14-day guarantee, no price ladder, honest compare pages, sample labels
- **Money-back guarantee 7 → 14 days** (Praveen). Prices unchanged ($2,790/yr or $279/mo). One constant `GUARANTEE_DAYS = 14` in new `lib/guarantee.ts`; `PLAN.guaranteeDays` (lib/pricing.ts) and partner payouts (`guaranteeEnds` → `guarantee_ends_at` = paid + 14 days, lib/partners.ts) read it. Why, said in /help/refund: Rocco measures each change about a week later, so 14 days covers at least one measured result. Changed every hard-coded mention too (site, texts/Slack/MCP replies, llms.txt, launch kit, marketing profiles and video specs, docs): 86 old lines. New copy-lint rule `guarantee-7` fails on "7-day money-back / guarantee / refund" and "try it for 7 days". No code enforces a refund window (refunds are manual in Dodo).
- **Price ladder removed.** Gone: the `PriceRise` line from the pricing page card, the help answer ("+$10 a month, +$100 a year"), `PRICE_RISE` / `priceRise` / `hiresLeftAtThisPrice` in marketing/config/offer.ts and the video end card + pricing card, the dead `nextPriceCents` field, `.ladder/.rung` CSS, ROUTINE's "price rise" check, ladder wording in comments/docs. Prices are constant in code (they already were).
- **Compare pages at typical ad spend.** /compare/dr-ppc has a new table at $2k / $5k / $10k a month in ads: Dr. PPC $339 / $399 / $499 a month ($4,068 / $4,788 / $5,988 a year); Dr. PPC on Full Circle Partner $40 / $100 / $200 ($480 / $1,200 / $2,400 a year, cheaper than Rocco at all three); Rocco $233/mo yearly ($2,790) or $279/mo ($3,348). Computed from `costAt()` in lib/competitors.ts (tested). The slider starts at $5k; the other /compare/<slug> pages show $2k / $5k / $10k. New "Who Rocco isn't worth it for yet" section on every compare page (under ~$2k/mo in ads, wanting a human agency, non-Amazon channels, brand-new accounts).
- **Proof:** no testimonials or results added. Sample/demo accounts now say "made-up numbers" on the home hero, change log, the "$1,284 saved" card, the chat thread, the demo page and the try-it panel.
- Checked desktop + iPhone 13: /compare/dr-ppc, /compare/teikametrics, /compare, /compare/claude, /pricing, /, /refunds, /partners, /help/refund. No horizontal scroll, no "7-day" guarantee text, no ladder text.
- **Left for the parent/other helper:** `components/start/PlanPicker.tsx` still renders `<PriceRise />` (checkout plan step) and `components/start/ValueCalc.tsx` still defines it; both are in the access/paywall helper's area, so only the guarantee string there was changed. Remove the import + `<PriceRise />` line and the `PriceRise` function (then `.vc-rise` CSS in app/globals.css) when merging.
- **Praveen:** change the Dodo product descriptions to "14-day guarantee" if they say 7 (docs/LIGHTS-ON.md, docs/PRICING-MODEL.md). Marketing costs this session: $0.
## 2026-11-25 · Free read-only audit before paying
- **New path (approved by Praveen):** "See my account free first" next to Hire Rocco (homepage hero, pricing card, and the plan step for signed-up unpaid teams). Google sign-in with `intent=audit`, or the no-Google `/api/hire` with `intent: "audit"`, or the plan-step button (`POST /api/w/audit`). Starts the team's one audit (`ws.audit`), max 3 audit starts per IP a day.
- **Access level `audit`** (`lib/access.ts`): `accessOf` → paid / trial / audit / none. `hasAccess` stays paid/trial only, so every write route and every Claude call keeps refusing audit teams with 402. Only a team that never paid can be on an audit (a lapsed payer is "none"). Logic in `lib/free-audit.ts`.
- **What an audit gets:** connect ONE Amazon account (same DataDoe flow), ONE data pull right after connecting, then the real Today page: every job, items, values, KPIs, data-health card, search terms. Banner: "Free audit: this is what I'd do in your account. Hire me to make these changes (14-day money-back guarantee)." Every approve / create campaign / approve-all opens the hire sheet (audit variant: hire → approve, nothing to reconnect). Restock form, strategy/autopilot, goals, settings, Ask Rocco, Office, ROI card are hidden for audit teams; Actions/Images/Products/Tidy tabs show their paywall (they use `hasAccess` now).
- **402 for audit teams:** approve, applied, create-campaign, restock, products, creative, actions, undo, tidy, strategy, goals, reminders, ask, history, upload. `applyChanges` also throws for audit teams (texts, MCP).
- **Pull limits:** first pull after connect only; "Check now"/"Check connection now" can retry only when the last pull failed, and never while the counted pull is still running; max 3 pulls; only inside the 14 days. No history import (no extra tokens, no Claude call), no manager (Claude) pass. Daily cron skips audit teams, checked in the dispatcher and again in each batch (`scheduledPullOk`).
- **After 14 days:** read-only view stays, no pulls, no new connections. **Paying:** same workspace (Dodo metadata.ref), so the connection and data stay; daily pulls start with the next cron.
- **Analytics:** PostHog server events `audit_started`, `audit_connected`, `audit_ready` (first jobs shown), client `audit_clicked`, `audit_hire_clicked`. First-party `audit_started` (data-track on the buttons) → new "Free audits" column on /admin/funnel. **Praveen: run `supabase/migrations/007_free_audit.sql`** (until then the column shows 0).
- Pricing FAQ "Is there a free plan?" now mentions the free audit (it said "No").
- Price ladder removed (Praveen approved): `PriceRise` ("prices go up every 5 hires") gone from the plan step and the pricing card, its CSS deleted; the Dodo sales count stays (test renamed). Value calculator now states "$35 an hour, 22 workdays a month".
- Tests 355 (11 new in `lib/free-audit.test.ts`: access levels, 14-day expiry, one pull + retry only after failure, cron skips audit, approve/applied/create/restock/undo/strategy/ask 402, pay keeps connection). Typecheck + build clean. Screenshots checked on desktop + iPhone 13 (home, pricing, plan step, audit connect, audit dashboard, hire sheet on approve, expired audit).
- Next: Praveen runs migration 007; deletes expired unpaid audit accounts in DataDoe weekly (rows cost; docs/ROUTINE.md). Marketing costs this session: $0.

## 2026-11-25 · Out-of-stock ads in one tap + calmer job rows
- **Out of stock → "Pause ads on 1 out-of-stock product" is one tap.** Rocco pauses that exact SKU's enabled Sponsored Products ads (product ads, not shared keywords; an FBM SKU of the same ASIN keeps running), dry-run first, ad IDs saved on the action so **Undo turns the same ads back on**. Request shape checked with a DataDoe dry run on Habit Nest (Budgeting Sidekick: 75 enabled SP ads). Module `lib/stock-ads.ts`. Low but not out: stays a step for you (pausing would lose sales). Autopilot (guardrails/auto) now does the out-of-stock pause by itself.
- Jobs don't pile up: each morning's pull replaces the list (latest run per report); unapproved jobs come back only if still true; skips are remembered.
- Job rows polish: only approve actions are solid blue (steps are outline), values in an aligned column, "Rocco's pick" only on the top job, tighter spacing.

## 2026-11-25 · Today tab: counts and wording
- Job cards are now compact rows: icon, title, one-line reason, value, main button, ▾ details, Skip on the right. Items (with checkboxes), guardrails, steps and the restock form live in the dropdown. Checked on desktop and iPhone width with fixture reports.
- "5 jobs today" vs "Approve all 2 jobs" looked like a conflict: the headline counts every job, the button only one-tap jobs. A line under the headline now splits them ("2 I make in one tap · 3 steps for you · the $ is an estimate"), and the button says "Approve the 2 one-tap jobs".
- Out-of-stock products: "out of stock", not "0 days of stock" / "before it runs out"; the ads job says pause its ads; the restock detail says the 30-day pace undercounts demand because it was out part of that time.
- Low-stock ads note no longer says "once your Amazon Ads data is in" (it is in): "easing one product's ads isn't one tap yet".
- ~$ value checked: it is only the "lower bids" job: per keyword, spend above target ACoS × (2 × bid cut, max 100%). Estimate, now labelled as one.

## 2026-11-25 · Exact search → product links (no best guesses)
- Amazon's search-term report has no product column. Rocco now keeps, for every selling search, its orders and sales **per ad group**, and reads which products each Sponsored Products ad group advertises (Ads (raw), cached ~20h per account in `ws.amazon.adGroups`). A search counts for a product only through ad groups that advertise **only that ASIN** (FBA and FBM SKUs of one ASIN are one product). Orders from multi-product ad groups are shown as "shared" and never used. Module: `lib/term-products.ts` (tested).
- Replaces the title-matching heuristic shipped earlier today. Used by: listing words (backend, title, bullets), the image planner's briefs, and Claude's `listing_gaps` tool (new `sku` input; without it the answer says the words are account-wide).
- Habit Nest, live read-only: 1,110 SP ad groups, 919 advertise a single ASIN, 191 several.
- Needs one fresh pull after deploy (old snapshots have no ad group data); until then the listing panel says it can't tie searches to the product yet, instead of guessing.
- Other product links checked: new exact campaigns already use the ad group's own products; low-stock ads are a manual step.
## 2026-11-25 · Partner program pages + referral tracking
- Pages (static, one data file `lib/partners.ts`, shared components in `components/partners/`): `/partners` (hub, offer, payouts, link rules, FAQ, apply form), `/partners/agencies` (daily account work, trial on one client with permission, Agency Audit as client reporting), `/partners/tools` (guide together, partner-page spots, referral share), `/partners/communities` (free money leak check + share). In sitemap, llms.txt and the footer. `/p/[code]`: "<name> recommends Rocco", noindex, canonical `/`, approved codes only, else redirect home.
- Offer from `PARTNER_SHARE` = 0.30 (**TODO Praveen: confirm**), shown as a percent with worked amounts computed from $2,790 / $279. Paid by hand (Wise/PayPal) after the 7-day guarantee, never on refunds.
- Tracking: `proxy.ts` sets `rocco_partner` (60 days, first wins, approved only) from `/p/<code>` or `?partner=`; the code goes on the team and into Dodo checkout as `metadata_partner` (yearly + monthly); `lib/billing.ts` writes one `partner_referrals` row per team on the first payment and voids it on refund. /admin/funnel source `partner:<code>`. PostHog: partner_landing_viewed, partner_applied, partner_checkout_started, partner_sale. (Log of that day's build. The offer is 20% recurring as of Dec 3; the one-row-per-team behavior is still what the code does.)
- `/admin/partners`: approve (creates the code) / pause, referrals, payouts due, Mark paid (amount + date), reminder to log each payout as a marketing cost.
- Migration `supabase/migrations/006_partners.sql` (partners, partner_referrals, rocco_funnel with partner source; also in setup.sql). **Praveen: run it in Supabase before the first partner.**
- Tests 341 (18 new, incl. a Dodo webhook fixture with `partner` in metadata). Copy lint clean. Partner pages ship about 1.8 KB gzip of JS more than the site-wide baseline (the apply form) and less than /pricing.
- Next: Praveen confirms 30%, runs migration 006, approves the first partners and sends their links. Marketing costs this session: $0.

## 2026-11-25 · Products tab: search-term fix error + wrong suggestions
- **"idempotencyKey: has an invalid format"**: DataDoe only takes letters, digits and `: _ . -` in that key; SKU "Gym Buddy Journal-Grey" has spaces. `idemKey()` in lib/datadoe.ts now cleans every key (with a short hash so keys stay unique), for all actions. Checked with a DataDoe dry run.
- **Title showed empty and "missing" words were already in it**: Amazon sends the title as `content.itemName`; Rocco only looked for title/name. Fixed (plus attribute fallbacks; brand read from attributes).
- **Suggestions came from the whole account**: the search-term report has no ASIN, so Gym Buddy was told to add "habit nest", "finally become fit", "stretching" (brand + sibling products). New `termsForListing()`: a search counts only if it fits this listing at least as well as any other product title; brand words are never suggested. For Gym Buddy the honest answer is now "nothing to add".
- Check connection: message now says wait a minute, then reload.
- Next (better): map search terms to products through ad groups' advertised ASINs (Ads (raw) table).

## 2026-11-25 · "Check connection now" did nothing
- Cause: the button only pulls once an hour, even when the last pull failed. After Praveen switched Search Term Performance (Ads) on, the click just re-read the old failed status (and the message was easy to miss).
- Fix: a failed pull can be retried after 2 minutes; a good pull is still reused for an hour (credits). The button now says what happened: "✓ Pulled N reports", "still failed", or "try again in N min". Checked live: the table is on, 100% loaded.

## 2026-11-25 · Account page + menu (sign out, settings, help, delete)
- New **Account** page (`/w/<token>/account`): who's signed in + Sign out, plan & billing (paid until, how to cancel), team & Amazon accounts (→ Settings), help links, and **Delete my Rocco** (owner only, type DELETE).
- Delete is blocked while a Dodo plan is active ("cancel it first"). Closing unlinks owner + teammates, releases Amazon accounts (kept in removedAccounts), stops texts, rotates the private link. Logic: `lib/account.ts` (tested). API: `POST /api/w/account`.
- Menu: Account added to the desktop tabs and the phone More sheet (Analytics, Change log, Tidy, Report, Account, Settings, Help, Sign out). The top-left Help link is gone on dashboard pages.
- Admin: when a Rocco is deleted, the server log lists its DataDoe accounts. Delete them in DataDoe and erase the data within 30 days (docs/ROUTINE.md).

## 2026-11-25 · Why Habit Nest had no ad recommendations
- Root cause (checked live against DataDoe, read-only): the **"Search Term Performance (Ads)" table is switched off** in DataDoe → Settings → Data tables. DataDoe refuses the search-term export ("Export source is disabled for this organization"); campaign data still comes in (8,843 rows). Every ads job (block waste, harvest to exact, bids) is built from search terms, so only stock jobs showed. **Praveen: switch it back on, then Check connection now on the Rocco page.**
- The connection card now says exactly this (which table, where to turn it on; customers are told it's on Rocco's side) instead of "The last pull failed".
- Removing PlugX: Rocco page → Settings → Amazon accounts → Remove (owner). DataDoe has no API to disconnect, so also delete it in DataDoe → Accounts so it stops costing.
- Checked all 10 DataDoe tables Rocco reads (read-only `/exports/sources`): only **Search Term Performance (Ads)** (`amazon_ads_search_terms_by_campaign_by_date`) is off. On: Ad Performance by Campaign & Date, Profit by SKU & Date, Profit by Date, FBA Inventory Health, Ad Entity History, Ad Campaigns (raw), Ads (raw), Ad Targets (raw), Ads Product Catalog. The "Access" button on a table is permissions, not on/off; leave it.
- Site "Menu" button hidden on dashboard pages (the dashboard has its own bottom bar on phones).

---

## 2026-11-25 · Fix: compare tables on phones
- Bug: on phones every comparison table showed the column captions "Dr. PPC" and "Rocco" (hard-coded CSS from the Dr. PPC page), so the /compare overview put "Dr. PPC" over every competitor's price and "Rocco" over their pricing model; every /compare/<slug> page, /compare/claude|chatgpt and /connector were mislabelled too. Fix: each cell carries its own column name (data-label → CSS attr()), and the overview highlights Rocco's own row instead of a blue "Rocco" column. Checked at iPhone size.

---

## 2026-11-25 · Dashboard menu
- One menu on every /w/<token> page (app/w/[token]/layout.tsx + components/dash/DashNav.tsx): desktop sticky tabs (Today, Actions, Products, Images, Analytics, Change log, Tidy campaigns, Report, Settings); phones get an app-style bottom bar (Today, Actions, Products, Images, More) with a More sheet (the rest + Help + Sign out). Settings opens and scrolls to the settings panel on Today. Removed the old link row and "← Today's work" links.

---

## 2026-11-25 · Asked: slideshow.sh
- What it is: Mac app for TikTok photo-carousel marketing (finds slideshows that work in a niche, remakes them for your app, schedules via TikTok; uses Claude Code/Codex etc. already on the Mac; local MCP with 58 tools). One-time price, reportedly $149 early (software: not deducted from contest profit).
- Verdict: not now. Built for consumer apps; TikTok's Amazon crowd skews aspiring/beginner sellers, not $2,790/yr buyers; overlaps Fastlane/Higgsfield. Revisit only for top-of-funnel carousels (Seller Wrapped, beginner guides) after free hand-posted carousels show traction. Ask before buying.

---

## 2026-11-25 · Asked: Fastlane (usefastlane.ai)
- What it is: AI short-form video + paid ads platform (learns a product from its URL; makes/schedules TikTok, Reels, Shorts; Fastlane 2.0 "Senna" agent builds and runs Meta ads). Australian startup; no public API found.
- Verdict: a marketing engine for Rocco (like Higgsfield), not a Rocco feature. Free to use for organic clips (software isn't deducted from contest profit). Senna-run Meta ads = ad spend (deducted): only with a cap Praveen sets, promoting a free tool (Seller Wrapped / Roast), with a stop rule. Log any spend. Seller-facing video later would go through Higgsfield video + Sponsored Brands video, not Fastlane.

---

## 2026-11-25 · Partner pages prompt
- `docs/PARTNER-PAGES-PROMPT.md`: prompt for the build chat. 4 indexable pages (/partners, /agencies, /tools, /communities) from one data file, noindex /p/[code] landing, `partner` metadata key (ref is taken by billing), partners + partner_referrals tables, /admin/partners with payouts due after 7 days, `PARTNER_SHARE` = 0.30 pending Praveen, partner links rel="sponsored", static pages with no new client libraries.
- Note: Rocco already renders listing images with Higgsfield (lib/creative.ts, lib/higgsfield.ts). That's the honest Higgsfield story to post and tag.

## 2026-11-25 · Actions (every DataDoe action) + listing/A+ image studio (Higgsfield)
- **Actions page** (/w/[token]/actions, lib/doe-actions*.ts, lib/action-agent.ts, app/api/w/actions): catalogue of all 103 DataDoe Action types (62 changes, 41 lookups, 31 marked high-risk) read from datadoe.com/actions + the API spec; field names confirmed with free dry runs. "Tell Rocco what to change": Claude Opus picks the Action, looks up IDs with read Actions, fixes details until DataDoe's dry run validates, then shows a preview. Seller approves → re-checked on the server → made live (idempotent) → logged under their name. High-risk types need an extra confirmation; plans expire after 30 min. Vendor-only types hidden for sellers.
- **Image studio** (/w/[token]/images, lib/creative.ts, lib/higgsfield.ts, app/api/w/creative): Opus plans 4–6 listing images (slots 2–7) or A+ images (banner + tiles) from the listing and selling searches, with Amazon's image rules built in (no badges, prices, reviews, unsupported claims). Higgsfield's Qwen Image 3 *edit* model renders each from the seller's real product photo (or an upload). "Put on my listing" writes other_product_image_locator_N through DataDoe with Amazon's check first. A+ images are downloaded and added in A+ Content Manager.
- **Needs from Praveen:** HIGGSFIELD_KEY (key id:secret from console.higgsfield.ai) in Vercel env; in DataDoe Settings → Actions switch on the types sellers should be able to use (at least LISTINGS_PRICING_UPDATE, ORDERS_SOLICITATION_FEEDBACK_SEND, FBA_REMOVAL_ORDERS_ADD, plus the Ads/listing ones already on). Not yet tested end to end: the Opus planner (no Anthropic key in this sandbox) and a real Higgsfield render (key request was interrupted).
- New limits: images 24/day, image plans 10/day, action plans 30/day. Tests 318.

---

## 2026-11-25 · Partnerships plan
- `docs/PARTNERSHIPS.md`: one offer (30% of the first payment, paid after the 7-day guarantee, logged as marketing cost), partner types in order (small US-seller PPC freelancers/agencies, warm network, non-competing seller tools incl. DataDoe, community owners, courses, Higgsfield content), how to find 30 targets, 10 personal messages a day, tracking with a code per partner. (Draft terms that day. Live offer since Dec 3: 20% of every payment for as long as the referred seller stays a paying customer.)
- Next: Praveen builds the target sheet and starts messaging today. Check that a Dodo discount code or ?ref= link shows up in Dodo and /admin/funnel before the first partner goes live.

## 2026-11-25 · Asked: a deal with Higgsfield
- Higgsfield is the hackathon's prize sponsor. Don't ask it for money or a paid deal before Dec 16: it isn't Rocco revenue, and money from the prize sponsor to an entrant looks worse than money from a competitor. Ask the organizers first if anything paid comes up.
- Clean version: make Rocco's ads and demo clips with Higgsfield (already the plan in docs/HIGGSFIELD.md), post them tagging @higgsfield_ai, and ask for a reshare. Higgsfield's affiliate program (up to 25% for 12 months) is side income, not contest revenue. A "make your listing video with Higgsfield" feature inside Rocco is a post-Dec 16 idea.

## 2026-11-25 · Asked: X sponsorship deal with Indexsy (another hackathon entrant)
- Advice: don't take money from another entrant. It isn't product revenue, prizes are checked by hand (the leading entry was already disqualified), and a payment between two entrants looks like collusion. The full rules page couldn't be read from here (robots blocked): Praveen to check its cheating section or ask the organizers first.
- If Praveen pays someone on X to post about Rocco instead: it's ad spend (comes off profit), must be disclosed as paid, and is only worth it if their followers include US Amazon sellers. Log any payment.

## 2026-11-25 · Reddit plan from Grok's agency brief
- `docs/REDDIT-PLAN.md`: Reddit can't carry $100k by Dec 16 (about 36 yearly plans in 3 weeks; organic takes 4 to 12 months per the agencies; ad and agency spend comes off contest profit). Plan: one honest appeal, a labelled brand account that stays out of subs that banned Praveen, comment-first, mod-approved AMA at 60 to 90 days, owned subreddit only if it has a job, monitoring, optional capped Reddit Ads test promoting a free tool (Praveen sets the cap; kill rule after the first $400).
- Agencies: none before Dec 16. Later: InterTeam or Stackmatix (paid test), REDD or Karmic (organic). Grey: Growth Marketing Pro (aged account fleet), Foundation persona account, Karmic seeded AMA questions, Soar.
- Answered: the personal account is banned only in r/AmazonSeller (not site-wide). It stays the main account everywhere else, with disclosure; a brand account is optional, for ads replies.

## 2026-11-25 · Reddit: ban, rate limit, rewrite as briefs
- Praveen was banned on r/AmazonSeller and rate-limited posting the Black Friday post. r/FulfillmentByAmazon rules (seen Nov 25): no AI-generated text (instant ban), no promotion without mod approval, no naming buyers/sellers.
- `marketing/copy/reddit-posts.md` rewritten: the 19 paste-ready posts are withdrawn. Now a posting playbook (appeal by modmail, no second account, 2-week comment-only warm-up, one post a week, 80/20, disclosure) + 17 topic briefs (facts with sources + questions only Praveen can answer). Praveen writes every post himself.
- Next: modmail r/AmazonSeller once; comment-only for 2 weeks; ask r/FulfillmentByAmazon mods how to share the free tools.

## 2026-11-25 · Beginner guides live: /sell-on-amazon + 8 marketplaces
- All 9 guides fact-checked against official pages (Amazon seller sites + fee PDFs, tax authorities, Marketplace Pulse) and published (SELL_PUBLISHED=true). In sitemap, llms.txt and the footer ("Start selling"). Details, URLs and what's still unverifiable: docs/BEGINNER-GUIDES.md.

---

## 2026-11-25 · Seller calendar on the dashboard + public calendars; beginner guides drafted (hidden)
- **lib/season.ts**: the seller's year per marketplace (US, UK, DE/EU, CA, IN, AU, JP, AE). Dates computed every year (Thanksgiving→BF/CM, Easter, Mother's/Father's Day per country, Diwali/Ramadan/Eid tables); Prime Day, Prime Big Deal Days, Great Indian Festival, White Friday, 11.11, Hatsuuri marked "expected" until Amazon announces. Phases per event (prepare −35d, ramp −14d, live, cool-down +7d; gifting: gift rush, last orders; Jan reset; Q4 storage; holiday returns) with concrete account actions.
- **Dashboard SeasonCard** (above today's jobs): today = "Black Friday & Cyber Monday in 2 days · Ramp up" with actions that jump to the matching job ("In today's jobs ↓"), say "Rocco does this" (midday budget alerts) or link to the page. Goes red "LIVE" on the day. Morning brief line now comes from the calendar (replaced hard-coded BFCM tips).
- **Public**: /amazon-seller-calendar/<market> (12 months, phases, actions, Event JSON-LD, FAQ) + subscribe feed /amazon-seller-calendar/feed/<market> (reminders 5 and 2 weeks before each event). Team calendar feed uses the same events. Footer: Seller calendar. Sitemap + llms.txt.
- **Beginner guides** (content/sell/*.json, 9 guides, ~5–7k words, 16–48 sources each) drafted by research agents; sources were blocked + search limit hit, so a fact-check pass against official pages is running (network now allows Amazon seller pages + tax authorities). Pages built (/sell-on-amazon) but hidden behind SELL_PUBLISHED=false until checked.
- Tests 311.

---

## 2026-11-25 · Reddit posts (organic, posted by hand)
- `marketing/copy/reddit-posts.md`: 19 ready-to-post threads (r01 to r19) for r/FulfillmentByAmazon, r/AmazonSeller, r/AmazonFBA, r/PPC, r/ecommerce. Ecosystem news (2027 fees, Sponsored Prompts, Alexa for Shopping, 75-character titles, Agent Policy, Seller Assistant in Claude, Ads MCP, Perplexity ruling, Shop Direct, $1M insurance rule), answers to questions sellers ask AI (negative keyword math, break-even ACoS, agency check, restock math, Buy Box), and year-end frameworks.
- Every post: no link or product mention, a "by stage" block (just starting / under 1k / 1k to 10k / 10k to 50k / 50k+ ad spend), sources listed under it for Praveen only. Facts checked Nov 25; re-check time-sensitive ones on the day.
- Suggested calendar: r01 (Black Friday, post Nov 25 or 26) first, then about one every 2 days. Tracking table at the bottom of the file.
- Next: Praveen posts r01; log results in the file; turn winners into LinkedIn/X posts.

## 2026-11-25 · Wrapped plays full screen, like an app
- Opens full screen when ready (edge to edge on phones, centred 9:16 with arrows on desktop); tap sides or swipe left/right; swipe down, ✕, Esc or the phone's Back button closes it.
- Email unlock lives inside the story (lock slide with the form + "Skip, show my card"); unlocking plays straight into the deeper cuts.
- Ends on a share screen: recap card + "Share my Wrapped" (phone share sheet with the story image attached; falls back to saving the image), Post on X, LinkedIn, Copy link, Replay.
- Page keeps "▶ Play my Wrapped", the recap and share buttons after closing. Tested on iPhone 13 and desktop sizes in a browser.

---

## 2026-11-25 · One free-tools page, sitemap, share-image crawl fix
- /tools merged into /free (lists the 10 tools + calculators + checklist); /tools 308-redirects to /free; footer has one "Free tools" link.
- robots.txt now allows /api/magnets/card (X/LinkedIn preview bots obey robots.txt; the Wrapped share image lives there).
- Sitemap: https://rocco.works/sitemap.xml (131 URLs, incl. all /free tools). Submit it once in Google Search Console and Bing Webmaster Tools.

---

## 2026-11-25 · Site QA (dead buttons, errors, layout) + Seller Wrapped v2
- **Dead buttons fixed:** demo Skip buttons had no handler (now skip + Undo); demo goal buttons (Profit/Balance/Growth) were static (now selectable). Click-tested every button in /demo and the homepage demo pop-up at phone and desktop: all respond.
- **Site-wide audit script** (Playwright, 47 pages × phone/desktop): dead buttons, covered controls, sideways overflow, console errors. Clean except the intended title card on /demo/film.
- **Fixed:** /welcome sign-in link was prefetched by Next (console errors) → plain link; footer had "Free tools" twice (/tools is now "Calculators"); floating Email pill covered the footer on phones (padding); sticky Hire bar now hides over the price section and can't be tabbed to while hidden; scroll animations trigger for tall blocks on phones; office speech bubble no longer spills outside the scene (checked every frame, 0/80 samples outside); tiny "Try a sample" tap target on Ad Roast.
- **Error states:** uploads now say what's wrong (empty file, picture/PDF, wrong report) and where to download the right one; "Where do I download these?" under every upload.
- **Seller Wrapped v2:** story with 13 possible slides, 10 personalities, email unlocks the deeper 8, short share links (numbers only), story + post images. 293 tests.

---

## 2026-11-25 · Free tools: trust line, #04 renamed, agency note
- Trust: green "Your reports are never uploaded" bar above every upload + lock line in each drop box; button reads "Reading on your device…".
- #04 renamed **Second Opinion on Your AI's Ad Advice** (/free/ai-ad-advice-second-opinion; old URL 308-redirects). No Claude/ChatGPT names in the tool.
- #03 and #09: "No offence, agencies…" note + "Is this anti-agency?" FAQ. GTM channel 8 note added.
- #03 now also accepts campaign reports (Amazon keeps ~95 days vs ~65 for search terms) for older periods; says what it can't see without search terms. FAQ points to Amazon's campaign History tab / change-history API. 288 tests.

---

## 2026-11-25 · 10 free tools (lead magnets) built as real products
- **rocco.works/free** + 10 working tools: Health Check, Roast (savage, Claude), Agency Audit (before/after), Claude vs Rocco (pasted AI advice checked against data), Seller Wrapped (shareable card, sales hidden by default), Am I Overpaying (labelled typical ranges), Money Leak Detector, What Actually Worked (two periods), Could I Fire My Agency, Rocco Watches (the texts he'd have sent).
- Reports read in the browser; first 3 findings free, the rest for an email (lead_magnet = tool slug); X/LinkedIn share; hire CTA with the hours/48h connect note.
- Engine lib/magnets.ts (+8 tests, 287 total), UI components/magnets/MagnetTool.tsx, AI route /api/magnets (rate-limited; rule fallback), share image /api/magnets/card, 'before' sample reports for the two-period tools. Footer: Free tools. Sitemap + llms.txt.
- All 10 run end to end in a browser on the sample account. Post copy + guardrails: docs/LEAD-MAGNETS.md.

---

## 2026-11-25 · Products & profit + listing edits + A+ drafts
- **Found and fixed:** DataDoe retired `amazon_sales_and_traffic_with_cogs` on Nov 22. Business pull now reads `amazon_profit_by_sku_and_date` (traffic columns de-duplicated per ASIN+date as DataDoe requires); daily numbers read `amazon_profit_by_date` (now incl. profit). **Praveen: switch both on in DataDoe → Settings → Data (premium tables).**
- **Products & profit** (/w/[token]/products, components/dash/ProductsStudio.tsx, lib/profit.ts): per product 30-day sales, units, fees, ads, product cost, profit, margin, break-even ACoS. Missing costs entered inline → DataDoe POST /cogs (effective 180 days back). Profit tile added to Your numbers.
- **Listing keyword fixes** (lib/listings.ts): words from searches that sold → backend search terms (keeps existing, never protected words, <250 bytes); title/bullets editable with suggestions; DataDoe dry run → Amazon VALIDATION_PREVIEW → write; old values saved, one-tap Undo.
- **Listing issue fixes:** Amazon's issues per listing with a value box per attribute → LISTINGS_DETAILS_UPDATE (verified first).
- **A+ drafts** (lib/aplus.ts, lib/prompts/aplus.ts): Claude drafts text-only Standard A+ from listing facts + selling searches, rules filter (no prices/guarantees/reviews/health claims), seller edits, VALIDATE → ADD → PUBLISH; never replaces existing A+; English stores only.
- Notes written like a senior manager, calm not scary. Also fixed: Try-it panel CSS (.td) clashed with Tidy page (.td) → renamed .trd.
- Tests 279. Not yet run against a live account (needs DataDoe Listings/A+ actions on, which Praveen enabled).

## 2026-11-25 · Listings / A+ question
- Praveen enabled DataDoe actions for listings, A+ content, restock (FBA inbound) and MCF.
- Rocco does NOT edit listings or A+ yet: listing jobs today are alerts + steps (suppressed listings, Buy Box) and listing keyword gaps as suggestions. DataDoe offers AMAZON_LISTINGS_UPDATE (title, bullets, search terms, images), AMAZON_LISTINGS_FIND, AMAZON_APLUS_CONTENT_ADD/UPDATE/VALIDATE/PUBLISH. Proposed build: one-tap backend search terms + bullets from converting searches (preview, Amazon validation, undo by saving the old values), then suppressed-listing fixes; A+ later (needs images/copy, Amazon moderation).
- Restock (FBA inbound) is now enabled: run the 1-SKU restock test.
- Health panel Connect button no longer full width.

## 2026-11-25 · 29 more answer pages + directory-ready connector
- lib/answers-more.ts: 29 answers to questions sellers ask ChatGPT/Claude (best AI tool for Amazon PPC with "Rocco is made by us" disclosure and a fair shortlist priced from lib/compare.ts, fire my agency, automate PPC, not profitable, how much to spend, ROAS, wasted spend, rising CPCs, bids, auto vs manual, structure, break-even, budget runs out, Q4, brand bidding, negatives, harvesting, sales drop, real profit, conversion, sessions, out of stock, stockouts...). Merged into ANSWERS (sitemap, llms.txt, /answers). 47 answers total.
- Check before quoting: dynamic bids up to +100% top of search, monthly budget cap = daily x days, vacation mode path, Manage Your Apps path, Brand Registry tools. Rules-of-thumb ranges are labelled as typical, not stats.
- Connector: review-safe instructions + hints, /connector docs, privacy section, docs/DIRECTORY-LISTINGS.md (Praveen submits).
- No hidden text or AI-targeted instructions anywhere (would get penalised and rejected).

## 2026-11-25 · Rocco vs Claude / ChatGPT, AI-question answers, video scripts, AI visibility plan
- Praveen shared research (via GPT) on what sellers say at home: money, control, "is my agency/AI doing a good job?", "bro just give Claude your Excel files". Positioning to test: "Claude gives advice. Rocco keeps the receipts." / independent watchdog.
- New: /compare/claude and /compare/chatgpt (components/compare/AiCompare.tsx; honest: Rocco runs on Claude; difference = daily unasked checks, memory, money guardrails, measured results, team). Added to /compare, sitemap, llms.txt (new Comparisons section).
- New answers: can-claude-manage-amazon-ppc, how-to-check-ai-amazon-ppc-advice, is-my-amazon-ppc-agency-doing-a-good-job (19 answers now).
- docs/VIDEO-SCRIPTS.md (6 scripts + hooks), docs/AI-VISIBILITY.md (what's in place, what moves AI answers, weekly check, and the open decision: list Rocco in Claude's connector directory + ChatGPT apps).
- Reddit claims from the research are NOT used as facts anywhere.

## 2026-11-24 · Google sign-ups listed in /admin/leads
- Sign-in emails were only stored on each team (workspaces.data.ownerEmail), never listed. /admin/leads now has a Sign-ups table: date, email (mailto), name, paid/not paid + plan, Amazon accounts connected. Not-paid sign-ups = warmest leads (reached checkout). Store.listOwnedWorkspaces added (Supabase + memory).

## 2026-11-24 · Phone menu, Sign in always visible, clickable Rocco (from session recordings)
- Praveen ran migrations 004_events + 005_leads (that's all they need). /admin/funnel and /admin/leads now record.
- Recordings: people tapping the Rocco logo/mascot and finding no way around. Cause (my miss): on phones the top links were hidden (<640px) with no menu, and "Sign in" only appeared after scripts loaded. Fixed: ☰ Menu on phones (Pricing, Demo, Compare, Answers, Help, Hire Rocco), Sign in rendered on the server, desktop nav adds Demo + Compare.
- Clicking Rocco in the hero opens the demo account; on the dashboard he answers what he's doing; tapping the status bar on a phone shows the log.
- PostHog, last 2 days: ~18 visitors. Real prospects ≈ 2 from X (West Palm Beach, Naples: one page, no click). Several are bots/link previews (Council Bluffs = Google datacenter, bursts of IN desktop hits within 1s), the rest Praveen + Instagram friends. Zero Hire clicks, zero leads (lead forms live only on /free pages). No sign of competitors.

## 2026-11-24 · Alive homepage ("wow, it's alive")
- Decided NOT to copy Dr. PPC's long page: same section count, more motion, one action (Hire). Their wow = the product moving; ours now too.
- **Live hero** (components/home/LiveHero.tsx): Rocco's office in a browser window on an example account (labelled) runs a morning on loop: pulls data → runs numbers → pins 3 jobs → a cursor taps Approve → "Done in Amazon ✓" → saved counter ticks +$310. Works on phones (compact stage). Reduced motion: finished state, still.
- **Try it right here** (components/home/TryDemo.tsx): the full clickable demo account in a panel, no sign-up, no page change.
- **Scroll motion** (components/home/Reveal.tsx): job cards stagger in, "saved" counts up, data-vs-decisions rows slide in, the texting thread plays bubble by bubble with a typing dot, price bars grow: Dr. PPC $5,988 vs Rocco $3,348 monthly / $2,790 yearly at $10k/mo ads (with the Full Circle Partner note).
- Removed the separate "How it happens" band (the hero shows it); "What I handle" now carries #how.
- Office events are scoped (hero / demo / dashboard) so two offices on one page don't drive each other. Speech bubble stays inside the room at edge stations.

## 2026-11-24 · Rocco's office (live dashboard, desktop)
- components/dash/Office.tsx + lib/office.ts: Rocco walks between 6 stations (Amazon dock, Number desk, Job board, Results lab, Your bell, Nap corner), replays the last 3 days of REAL events (pulls, analyses, jobs pinned, changes made, results measured) with a speech bubble and a timed log, then settles where he is now (bell if jobs wait; nap corner with next rounds time if caught up).
- Live: Approve / Undo / Check connection send events (lib/client/office.ts) so Rocco reacts on the spot. Time-of-day light (morning/day/dusk/night), Replay, Hide office (remembered). Phones get a one-line status bar. Reduced motion: no walking.
- Also on /demo (example events), so it's in the demo and the next film. Tests 269 passing.
- Next (optional): Seedance loops for walking/typing/celebrating; sound toggle; "saved this month" counter.

## 2026-11-24 · Fixes from Praveen's dashboard screenshots + date-range numbers
- **Root cause of "no ad data" for Habit Nest US:** DataDoe refuses a multi-account ads export when ANY account in it has no Amazon Ads ("requires an Amazon Ads connection on every seller"). The PlugX Method IN (no Ads) was in the same export. Fix (lib/datadoe-sync.ts): ad tables only for accounts with Ads; if the flag is stale and DataDoe refuses, export each account on its own. Test added.
- Health panel: never shows raw API errors; explains this case; names stay ink-coloured; no "Habit Nest US · US" repeat (acctLabel).
- Greeting used server UTC ("Good morning" at 2:31 PM IST) → now the viewer's local time.
- **Your numbers** (components/dash/Numbers.tsx): 7/14/30/90/180 days or custom dates; sales, units, sessions, conversion, ad spend, ad sales, ACoS vs target, TACoS, ROAS, CPC, each vs the period before; daily chart of sales vs ad spend. Data: lib/daily.ts, filled by 2 small extra daily exports (180-day backfill the first time, kept 400 days) into ws.amazon.daily. Replaces the KPI strip once 3+ days are stored.
- Risk: if the sales table has no `date` column, the daily sales export fails quietly (ads numbers still show). Check after the next pull.
- Tests 266 passing.

## 2026-11-24 · Demo film v2 plan
- Current demo has no voice. Wrote docs/DEMO-SCRIPT.md: 2:00 script in 8 scenes (hook → pain → 2-min setup + strategy → morning jobs + approve → measured + undo → texting → trust → price + 7-day refund), 30s and 12s cuts, recording guide, ffmpeg edit plan, where AI video (Seedance etc.) fits (mascot cold open only, never fake UI).
- Also advised against a call-booking popup (hard rule 2: no call-booking flows); offered a Questions-before-you-hire popup (text Rocco / email a human / demo) instead.

## 2026-11-24 · Say which AI runs Rocco
- Praveen: the site never said Rocco runs on Claude Opus 5.5 (Dr. PPC says "Powered by Opus 5.5"). Added: hero proof line, homepage FAQ "Which AI runs Rocco?", pricing included list, AI model row on /compare/dr-ppc (parity), compare pages, help article which-ai. Copy is exact: AI ranks, explains, answers and reads screenshots; money math runs on fixed tested rules; changes only on approval or the chosen autopilot level.
- Same session: /compare/dr-ppc fixed per Grok (monthly vs monthly, Full Circle Partner price, autonomy default stated, no US-only hint).

## 2026-11-24 · Compare pages for every competitor
- /compare (index) + /compare/<slug> for Helium 10 Ads, Teikametrics, Perpetua, Scale Insights, Ad Badger, BidX, Quartile, an Amazon PPC agency, and Amazon's free ad tools (data in lib/compare.ts; Dr. PPC keeps its own page). Each: angle H1, side-by-side with yearly cost at $5K/$10K/$30K ad spend (only where the public price says), honest "pick them if / pick Rocco if", FAQ JSON-LD, cross-links. In sitemap + footer.
- Prices web-checked Nov 24 (most vendors don't publish exact prices: each page names its source and says "estimate, check theirs"). Rule kept: never claim a competitor lacks a feature. Teikametrics and Scale Insights are cheaper than Rocco at small ad spend; the pages show that honestly.
- Dropped Merch Jar (no verifiable pricing found).

## 2026-11-24 · Strategy step at onboarding ("you set the strategy, I do the work")
- Praveen asked if onboarding has the strategy part Ken (Dr. PPC) shows in his launch film. It didn't (goals sat in Settings only). Couldn't watch the X video (x.com, its mirrors and drppc.ai are blocked by the session proxy); used their public site repo: "you set the strategy, goals and budget, and Dr. PPC does the work… day-one diagnosis".
- New `lib/strategy.ts` + `components/dash/StrategyCard.tsx` + `POST /api/w/strategy`: main goal (profit/balance/growth, presets target ACoS 20/30/40%), target ACoS, margin before ads (→ break-even, refuses a target above it), monthly ad budget limit, never-cut words (protected campaigns + terms), products with a different goal, autonomy, notes.
- Shown right after connecting (during the 48h first load), then as "Here's how I'll run it" (plain-English plan, Edit) at the top of the dashboard sidebar; dashboard shows a "Set my strategy" bar until it's set.
- It's real, not decoration: budget limit holds budget raises (lib/rules/budget.ts → a note instead); never-cut words block negatives; product goals move per-campaign targets; the plan + notes go into every AI answer (manager pass, Ask Rocco, texts).
- Copy: /pricing step 2 "Connect Amazon, set your strategy"; homepage FAQ "Who decides the strategy?"; help article set-your-strategy. Tests 256 passing.

## 2026-11-24 · Site now sells "text me like your Amazon manager" (iMessage / WhatsApp / Slack)
- Praveen: the site never said Rocco works in iMessage/WhatsApp/Slack like a real Amazon manager, with AI answering questions there. It only said "reminders".
- Homepage: the messaging section is now "Text me like your Amazon manager". It shows an example Q&A thread (why did sales drop → real numbers → YES G1 → done in Amazon), channel chips, and 4 capabilities (questions answered from the account, morning brief, midday budget alerts, team in Slack). Added a hero proof line, a new FAQ "Can I just text you questions?", and the plan list now says "Text me questions…".
- /pricing team group, /compare/dr-ppc new row "Ask your manager by text", new help article `ask-rocco-by-text` (also feeds /help and llms-full.txt).
- Hero: the approve step now switches app every 1.3s on its own clock (was once per 7.5s loop), with official logos (components/BrandLogo.tsx: iMessage and WhatsApp green tiles, four-colour Slack, from Simple Icons CC0). The same logos are used on the homepage chips.
- Claims match what's built: lib/text/handler + lib/prompts/text-reply (answers from account data, reads screenshots, YES <code> approvals), Slack mentions/DMs (lib/slack.ts). Live texting still needs Praveen's LoopMessage keys; Slack needs SLACK_CLIENT_ID/SECRET.

## 2026-11-24 · Dashboard: Data health panel, real KPI strip, search terms, settings folded
- Praveen, 48h after connecting Habit Nest US: still "ad jobs on the way", no way to check. New **Amazon connection** panel at the top (components/dash/DataHealth.tsx, lib/health.ts, /api/w/amazon/health): live DataDoe status per account (Seller Central / Amazon Ads: connected, first load + stage, reconnect, not connected) and per report (Sales & traffic, FBA stock, Ad search terms, Ad campaigns): in + when, or exactly why not + the fix. Opens by itself when something's wrong. **Check connection now** = live status + fresh pull (once an hour). Also corrects Rocco's "Ads connected?" flag from DataDoe (admin-attached accounts had none).
- KPI strip: total sales, sessions, conversion, ad spend, ad sales, ACoS vs target, TACoS, wasted/mo. Deltas only vs a check ≥20h older and ≥1% (no more "▲ 0%").
- Search terms table on the dashboard (12 biggest spenders + Rocco's action: Block / Harvest / Bid ↓ / On goal).
- Team, Goals & autonomy, Amazon accounts, Messages folded into one ⚙️ Settings section so today's work stays on top.
- Tests 250 passing.

---

## 2026-11-24 · Unblocked the deploy: merged marketing into main, $99 gone everywhere
- Why the live site still showed $99: the hourly pacing cron (needs Vercel Pro) made Vercel reject every deploy since the battle-mode push, so rocco.works kept serving the old $119 / $99-billed-yearly build. Pacing cron back to daily (18:20 UTC) until Pro.
- Merged the `marketing` branch (33 commits from the builder session: /start hub, profile links, funnel events + leads, OG images, Black Friday checklist, marketing kit) into main. Conflicts only in sitemap + docs (kept both). 245 tests pass, build OK.
- Old prices fixed in marketing copy (profiles, brief, offer.ts comments) and docs/LAUNCH-KIT.md; brand screenshots (home, pricing) re-shot at $279 / $233. OG images read the live price.
- Needs Praveen: run supabase/migrations/004_events.sql and 005_leads.sql (from the marketing branch) in Supabase SQL editor.

---

## 2026-11-24 · Parity+ with Dr. PPC: demo film, clickable demo, autonomy ladder, hourly pacing
- **/demo**: clickable demo account (Bamboo & Co., demo data): Today's jobs (approve → checked with Amazon → done), midday budget alert, restock plan, Search terms with Rocco's action per term, Change log with results + auto-undo, Autonomy & goals, iMessage thread. Guided tour (~2 min) with captions.
- **2-minute demo film**: public/demo/rocco-demo.mp4 (1.7 MB, 1280×720) + poster, recorded from /demo/film by scripts/record-demo.js (re-run after demo changes). Homepage + /demo: "▶ Watch the 2-minute demo" lightbox.
- **Autonomy ladder** (lib/autopilot.ts): approve every move (default) / inside guardrails (negatives, bid cuts, budget cuts made each morning) / fully autonomous (all one-tap changes). Max 25/day, ±20% bids, skip-learning respected, kill switch, logged as "made by Rocco automatically", morning message line. Set on the Goals card.
- **Budget pacing hourly**, every marketplace at 1 PM local (needs Vercel Pro: cron `20 * * * *`). ?force=1 for testing.
- Job cards show "✓ Checked with Amazon first · ⏱ Measured in 7 days · ↩ Undo armed".
- Help: autonomy, undo, goals per product, budget alerts. Compare page rows updated (we now match autonomy, pacing, per-product goals).
- Tests 222 passing.

---

## 2026-11-24 · Battle mode vs Dr. PPC: price up, compare page, 3 product gaps
- Price $279/mo or $2,790/yr (was $119 / $1,190). Dodo products must be updated (docs/PRICING-MODEL.md).
- /compare/dr-ppc, /answers/ai-amazon-ppc-manager-cost, ad-spend slider on /pricing, louder 7-day guarantee.
- Goals card (target ACoS + goal per product), Undo in Amazon (bids/budgets) + opt-in auto-undo, midday budget alert cron (US/CA/MX).
- DataDoe white label quote: $3,000 + $300/mo + data plan → deferred; draft reply asks for a milestone deal.
- Post copy in docs/X-DRPPC.md. Tests 219 passing.

---

## 2026-11-24 · Competitor launched: Dr. PPC (drppc.ai)
- Full Circle agency's "Opus 5.5 runs your Amazon PPC": $299/mo + 2% of ad spend, $1 first 30 days, autonomy ladder, rollback triggers, per-ASIN goals, 174 SEO pages. Analysis + ranked response: docs/COMPETITOR-DRPPC.md.
- Rocco's edges: flat $1,190/yr (5–13× cheaper for $10k–50k/mo spenders), Seller Central jobs + one-tap restock, every marketplace, team + iMessage/WhatsApp, self-serve.
- Waiting on Praveen: OK to publish a factual /compare/dr-ppc page and a %-of-spend cost calculator.

---

## 2026-11-23 · Local prices in line with Dodo PPP
- Visitors outside the US get a country-aware line ("In India? Checkout shows your price in your own currency…"); optional `LOCAL_PRICES` env var shows the exact local amounts on /pricing and the plan picker (list price underneath).
- Each payment is checked against `LOCAL_PRICES`; a mismatch logs and fires `price_mismatch` in PostHog. Details: docs/PRICING-MODEL.md → Local prices.
- Tests 213 passing.
## 2026-11-23 · Profiles kit, site capture script, 30s and 15s demo videos
- **Profiles** (`marketing/brand/profiles/`): one folder per account (X, Instagram, LinkedIn page, Praveen's LinkedIn, YouTube) with `copy.md` (exact text, character counts, generated and limit-checked) and images at each platform's size (avatars, X header, highlight covers, grid covers, LinkedIn cover and banner, YouTube banner and watermark). A cross-account table in its README. Nothing uploaded: Praveen sets them up by hand.
- **Short links**: `rocco.works/x`, `/ig`, `/yt`, `/linkedin` go to a new noindex hub `/start` with that account as the source. Buttons send a `link_click` event. The setup-call and latest-video buttons stay hidden until their URLs exist.
- **Site capture** (`npm run capture` in `marketing/video`): records ten clean clips of the public site in 9:16, 4:5 and 16:9 into `footage/site/`. Never signs in, adds a "Sample account" chip on sample data, blocks trackers so it doesn't count as traffic.
- **Demo videos**: `demo-30s` and `demo-15s` specs rendered in all three formats; 10 hook variants in `batches/demo-hooks.csv` with a batch renderer; captions per platform in `marketing/copy/demo-captions.md`.
- Found while recording: `main` has moved ahead of the `marketing` branch (production has changes this branch doesn't). The Ad Roast result on the live site still says "Rocco ($1190, once) pays for itself": old one-time wording.
- Tests 224 passing, build OK. No marketing cost.

---

## 2026-11-23 · One look everywhere: brand tokens, logo files, /brand
- `marketing/brand/tokens.ts`: the site's colours, type, radii and shadows in one file, plus type sizes and safe zones per format. Video studio and share images now read from it; a test fails if the site's CSS and the tokens disagree.
- Logo files in `public/brand/logos/` (wordmark, rocco.works, lockup, mark; light, dark, one colour; avatars) built from the site's raccoon file and header type by `marketing/brand/build-logos.mjs`. Recommended: raccoon on green for avatars, the lockup for banners.
- Signature elements as shared components (`marketing/brand/components/`): morning list, YES bubble, change log row, sample chip. The video studio uses the same ones.
- Contrast check (`marketing/scripts/contrast.mjs`): all 19 text pairs pass AA, with two limits (blue on the page background and white on green are large-text only).
- `/brand` (noindex): logos, colours with contrast, type, signature elements, do and don't, brand kit zip. Linked from `/press`, whose colour line was out of date (it said green and gold; the site is blue with green for approve).
- Open for Praveen: blue or green as the lead colour, and whether to swap the yellow profile picture (BRAND.md open questions 6 and 7).
- Tests 224 passing, build OK. No marketing cost.

---

## 2026-11-23 · Lead capture + Black Friday checklist lead magnet
- **Leads:** table `marketing_leads` (`supabase/migrations/005_leads.sql`, RLS on, no public access), `POST /api/leads` (email check, honeypot, shared rate limits, source from a first-touch cookie), `<LeadCapture>` form with the consent box unticked by default, `/unsubscribe?token=…` (signed link, no login), `/admin/leads` (by magnet and source). Privacy page has a new "Free downloads and email" paragraph. No email sending code.
- **Black Friday magnet:** 2-page PDF `public/downloads/bfcm-checklist-2026.pdf` (from the guide and the surge and coupon tools only), page `/free/black-friday-checklist` with instant download, a banner on `/tools` and the Black Friday guide that switches to December wording on Dec 1 without a deploy, and `marketing/copy/bfcm-posts.md` (5 posts, 3 video hooks). New `marketing/scripts/pdf.mjs`.
- **Praveen must do once:** run `supabase/migrations/005_leads.sql` in Supabase → SQL Editor. Until then the form still gives the download but the email is not saved.
- UTM into checkout: already covered by the funnel events (checkout_started carries the source, paid inherits it). No billing change.
- Tests 215 passing, build OK. No marketing cost.

---

## 2026-11-23 · Funnel tracking (first-party) and /admin/funnel
- The repo had no analytics besides the hackathon tracker script. Added a first-party events table in Supabase (`supabase/migrations/004_events.sql`, also appended to `setup.sql`): event, path, UTM fields, referrer host, a random browser id, created_at. No third-party script, no cookie, no IP or user agent stored; no id with Do Not Track.
- Events: page_view (landing pages only), lead_captured, tool_result, call_click, call_booked, hire_click, signup_started, checkout_started, paid. Browser helper `lib/track.ts`; `components/Analytics.tsx` (mounted in the root layout) sends most of them without changes to product components.
- **paid** is one read-only line in the Dodo webhook (`recordPaid`): it runs after billing has decided, changes nothing there, never throws, and counts a team once.
- **/admin/funnel**: last 7 and 30 days by source (visits, leads, call clicks, calls booked, checkouts, paid) and paid sellers vs the 100 goal (from the Dodo count). Sign in at `/admin/login?key=<CRON_SECRET>`; anyone else gets a 404.
- **Praveen must do once:** run `supabase/migrations/004_events.sql` in Supabase → SQL Editor. Until then events are dropped quietly and the funnel shows a "has the migration been run?" note.
- Tests 207 passing, build OK. No marketing cost.

---

## 2026-11-22 · Share images in code, per page; brand guide
- **Link cards** are now generated in code (`lib/og.tsx`, Next ImageResponse): homepage "Your AI Amazon manager.", /pricing (price from `marketing/config/offer.ts`), /tools and each tool ("Free, no login"), /guides and each guide (its title). Every other page inherits the homepage card. og:image:alt and the twitter image match. `public/og.png` and `og-v2.png` regenerated to the same image.
- Why it mattered: the previous card showed Bamboo & Co numbers with no "sample account" label. The new one has no account numbers.
- After deploy: run the homepage, /pricing, one tool and one guide through the LinkedIn Post Inspector (it refreshes LinkedIn's cache) and check X by composing a post with the link.
- **`marketing/brand/BRAND.md`**: positioning, one-liners (primary + 2 backups), origin line, the enemy (recommended: dashboards), contrarian takes backed by /guides, two voices, word lists, naming and handles. The copy lint now warns on the ban list.
- Reported, not rewritten: pages that still describe Rocco as a Claude/ChatGPT connector (/answers AI topics, the MCP guide, calendar feed, contact card, press description, server.json).
- No marketing cost.

---

## 2026-11-22 · Video studio (Remotion) on the marketing branch
- `marketing/video/`: Remotion project with its own package.json. One JSON spec per video, three formats from one source (9:16, 4:5, 16:9), nine scene templates (hook, UI piece, phone thread, change log, compare table, stat, own footage, captions, end card). Run: `npm run studio`, `npm run render -- --spec specs/demo.json --format all`. Output in `marketing/out/video/` (gitignored).
- Looks like the site because it uses the site: `app/globals.css` + `app/connect.css` are copied in at render time, the UI pieces are ports of the homepage components with the same markup and copy, fonts are the same Raleway and Inter files, the raccoon is `components/Rocco.tsx`.
- Guard rails in code: "Sample account" chip wherever Bamboo & Co shows (cannot be switched off), a stat without a source does not render, prices come from `marketing/config/offer.ts` through spec tokens.
- App side: `marketing/video` added to `exclude` in the root `tsconfig.json`; new `.vercelignore` (marketing/video, marketing/out). No product code changed.
- Remotion is free for individuals and companies of up to 3 people. No marketing cost.
- Next for Praveen: film the three shot types (A face, B screen, C desk) into `marketing/video/footage/`; pick royalty-free music if wanted.

---

## 2026-11-22 · Marketing branch set up (assets only, nothing published)
- New branch `marketing`. Folder `marketing/` (config, video, copy, emails, carousels, images, ops, scripts, out) + `public/downloads/`. `marketing/out/` is gitignored.
- `marketing/BRIEF.md`: standing brief (facts, rules, voice, filming limits, reusable components, repo vs brief).
- `marketing/config/offer.ts`: every asset reads price, guarantee, links, UTM and hackathon day from here; plan prices come from `lib/pricing.ts` (PLAN). `marketing/config/sample.ts`: the Bamboo & Co sample numbers and label.
- `marketing/scripts/lint-copy.mjs`: fails on em dashes, 30-day guarantee wording, free plan as a feature, "trusted by", testimonials outside the proof slot, old Claude positioning, unknown $ amounts, sample numbers without a "sample account" label. Run: `node marketing/scripts/lint-copy.mjs`.
- No app code changed. No marketing cost.
- Open for Praveen: setup calls vs the self-serve rule (CLAUDE.md rule 2), no booking link yet; exclude `marketing/video` from the root tsconfig before the Remotion studio lands.

---

## 2026-11-23 · One-tap restock (FBA shipment plan via DataDoe)
- Restock job now: editable quantities (~60 days of sales minus on-hand and inbound), ship-from address once, one tap → Rocco creates the FBA inbound plan in Amazon (AMAZON_FBA_INBOUND_PLANS_ADD, dry run first, idempotent), then "Finish in Send to Amazon" or "Cancel plan".
- Why not fully one-tap: Amazon's inbound flow needs carton sizes/weights/pickup and fee choices; Rocco hands off at the first physical step. Phase 2 (fees/carrier compare in Rocco) only if sellers ask.
- Daily pull now reads `inbound_quantity`; covered SKUs say "already on its way" instead of asking for more.
- Praveen to enable 6 FBA inbound Action types in DataDoe + test once on Habit Nest US: docs/RESTOCK.md.
- Tests 210 passing.

---

## 2026-11-23 · Fixes from the founder-test screenshots
- **Restock card had no SKUs / report heading didn't match its list:** findings were saved in row order and cut at 10, so dead-stock and overstock rows pushed out the "running out" ones. Now sorted most-urgent first, duplicates merged, top 12 kept (`sortFindings`). Fixes the restock items, the report's Restock section and the analytics.
- **Product names, not codes:** long Amazon titles shortened to the product's own name (`shortName`); Business Report findings say "The Morning Sidekick Journal gets traffic…" not "195004520X…"; low-stock ad items show the product, not "US - BSJ Vol 1 - AZBarcode".
- **Reminder preview** now shows today's real jobs and value (example only when there are none, labelled). "Approve by text" unlocks on the page that shows jobs (was still locked on first view).
- **Report page:** next actions start with a capital and read "Ease ads on SKU…"; the agency white-label tip is folded into a "For agencies" toggle.
- **Analytics:** "2 checks since Nov 22. One point per daily check: the lines fill in day by day." (was an ISO date and lone dots).
- **History read:** not stuck, just slow; the last loading step now says big accounts take a few minutes and it's safe to leave; a timeout shows a retry message.
- **KPI tiles** say "· 30 days".
- Takes effect on the next daily pull for existing data (or Check now). Tests 205 passing.

---

## 2026-11-23 · Founder test: first jobs had no approve buttons (ads data missing)
- What Praveen saw on Habit Nest US: "2 jobs today, worth ~$0/mo", both steps-only (restock, ease ads on low stock). Cause: only the Seller Central reports (sales/traffic, FBA inventory) had arrived; the two Amazon Ads tables (search terms, campaigns) hadn't, and every one-tap job (negatives, bids, budgets, exact campaigns) comes from those. The page didn't say so.
- Fixed: dashboard banner per account: "Your ad jobs are on the way… (N% loaded)" while Ads history loads, or "Amazon Ads isn't connected" + Connect button. Headline drops "~$0/mo" ("2 jobs today to protect your sales"). Manual jobs now say why they're yours (Amazon doesn't let apps create FBA shipments, etc.).
- Bug fixed: with 2 accounts on one team, the daily pull's status overwrote itself (last account won). Now stored per account (`amazon.syncs`), team-wide `lastSync` is the union.
- To check (Praveen): DataDoe → Habit Nest US → is Amazon Ads connected, and are the two ads tables (amazon_ads_search_terms_by_campaign_by_date, amazon_ads_performance_by_campaign_by_date) on and loading?
- Tests 202 passing.

---

## 2026-11-23 · Removed "Claude/ChatGPT add-on" positioning from public copy
- /answers: the 5 "AI & connectors" answers (topic renamed "AI & Amazon") still explain Amazon's Claude/ChatGPT connectors (real searches), but Rocco is now pitched as the alternative: connects to Amazon directly, no Claude setup or Ads API approval, makes approved changes. Dropped "Rocco is free to add next to it" and "an MCP connector built to sit next to Amazon's". Search term answer no longer says "give it to Rocco in Claude".
- Guides: MCP guide's two ways are now "do it yourself in Claude/ChatGPT" vs "hire an AI manager"; FAQ no longer says "report-based connector". Bulk guide's roast line is gone; /guides description updated.
- Calendar feed, contact card (title "Your AI Amazon manager", link → /me), /press meta, server.json, Wins share text: "teammate" → "manager", no Claude instructions.
- Texts: daily numbers, brief, approve/undo replies no longer tell customers to go to Claude/ChatGPT.
- Launch kit: the 5 MCP directories are dropped (G2 and Capterra added); docs/LAUNCH-KIT.md is regenerated from content/launch-kit.json (it was months stale). HN link → rocco.works.
- Left on purpose: the "Other ways to use Rocco" Claude option tucked inside the dashboard, the /mcp endpoint and OAuth pages for existing connector users, and legacy Claude-mode texts. /connect and /setup already redirect to /.
- Tests 202 passing.

---

## 2026-11-22 · PostHog dashboard "Rocco" built (via PostHog connector)
- Dashboard https://us.posthog.com/project/760057/dashboard/2397152 with 22 tiles: 4 headline numbers, revenue vs refunds, 4 funnels (main 8-step, hire→paid, paid→activated, weekly conversion trend), traffic (referrers, UTM, countries, top pages), jobs (approved vs skipped, by type, skip reasons), changes made vs failed, Amazon connections by marketplace/Ads, reminders, help signals (ask, email a human, rage clicks), paid-team weekly retention. Full table in docs/ANALYTICS.md.
- Two pinned replay playlists (Opened Hire; Rage clicks). Project: replays on, dead clicks + errors on, timezone Asia/Kolkata, Rocco = home dashboard.
- Code: `paid`/`renewed` now carry `currency` + approx `usd`; new `refunded` server event (refund/dispute). `usdFromCode` in lib/currency.ts.
- No events had arrived at build time (headless test visits are dropped as bots). Next: Praveen visits rocco.works in his own browser, then checks PostHog → Activity.
- Tests 202 passing.

---

## 2026-11-22 · Analytics: PostHog built in (off until key), hackathon tracker verified
- Hackathon tracker confirmed live on /, /pricing, /help.
- PostHog added (posthog-js): page views with private team links scrubbed, replays only on public pages with inputs masked, sent through rocco.works/ingest (ad-blocker proof), teams identified by workspace id. Funnel events client + server (hire sheet → signup → checkout → paid → Amazon connected → first data → approved → changes made, plus skips, reminders, team, ask, email-a-human). Off until `POSTHOG_KEY` is set (renamed from NEXT_PUBLIC_POSTHOG_KEY the same day: Vercel warns on NEXT_PUBLIC_ + Sensitive; the layout now passes the key to the browser). Setup + funnels to build: docs/ANALYTICS.md. Privacy page updated.
- Tests 202 passing, build OK.

---

## 2026-11-22 · human@rocco.works everywhere + "Email a human" on every page
- All contact addresses changed to **human@rocco.works** (forwards to Praveen): site, help, texts, AI files, MCP output, docs.
- "✉️ Email a human" pill on every page (bottom-right; icon-only on phones, above the sticky Hire button on the homepage); opens mail with a subject saying which page they were on.
- Footer line "Questions? Talk to a human: human@rocco.works · usually answered the same day" + Help link; hire sheet: "Questions first? Email a human".

---

## 2026-11-22 · App header, example mornings while waiting, new pricing page
- Inside the product (/w, /me, /welcome) the header shows only the logo and Help: no Pricing/Answers after paying.
- Connect + waiting screens show "here's what your mornings will look like": the animated example dashboard (labeled example), so the hours-long first load isn't a blank wait. Order: status card → example → ping setup → team.
- **Pricing page rebuilt** (top-SaaS pattern): headline + live countdown → Yearly/Monthly switch (yearly first, "2 months free") → one plan card ($99/mo billed yearly or $119/mo, CTA, guarantee under the button, quick ticks) → price-rise line → "Everything that's included" in 4 groups → "What happens after you pay" (3 steps) → value calculator → FAQ. Product + FAQ JSON-LD.
- Tests 201 passing.

---

## 2026-11-22 · Founder test passed connect (US + India); waiting screen + ping setup
- Praveen connected Habit Nest US and The PlugX Method IN (with Ads) through Rocco: the real customer path works.
- Waiting screen: one status line (the Check now answer replaces the waiting line instead of adding a second); "I'll message you" only when a phone or Slack is actually linked; accounts that skipped Amazon Ads show "Amazon Ads isn't connected… Connect Amazon Ads →" (reconnect link).
- **Ping setup on the waiting screen** ("Ping me when my first jobs are ready") and on the dashboard: where (iMessage / WhatsApp / Slack / none), how often (mornings with work / Mondays), and **what the message says**: a one-line nudge to the site (default, recommended), top 3 job headlines, or approve by text (locked until they've reviewed jobs on the site once). Live preview of the message. No work that day = no message.
- Morning message rewritten per style (lib/datadoe-sync.ts tellTeam).
- Help: "Do I need to connect Amazon Ads?" + updated reminders article.
- Slack: the Slack app itself is free (create from docs/slack-manifest.yml, add 3 env vars); the option stays hidden until those are set.
- Tests 201 passing.

---

## 2026-11-22 · New share image + press screenshots
- The X/LinkedIn link card still showed the old "Your AI Amazon teammate · plugs into Claude & ChatGPT" image (a fixed file, never redone). New `/og-v2.png` (1200×630): headline, the 4 steps, approve in iMessage/WhatsApp/Slack, $99/mo billed yearly + 7-day guarantee, and a jobs dashboard mock. Metadata points to it (new URL so X fetches it fresh); `/og.png` overwritten too.
- Press kit (/press) screenshots re-shot from the current site with a demo brand (Bamboo & Co): home, pricing, dashboard, change log. Old setup/playground shots no longer listed.
- X caches cards per link: post `rocco.works/?v=2` (or wait ~a week) to get the new card on X.

---

## 2026-11-22 · Founder test findings: connect fixes + routine list
- Praveen ran the founder test. Findings and fixes:
  - **Reused dead DataDoe link** ("Invitation not found"): Rocco kept an invite after a failed attempt; DataDoe links are single use. Now a failed callback forgets the link, and an open link is only reused if DataDoe says it's still PENDING.
  - **Generic "Amazon stopped" message**: the real DataDoe error is now logged (`[amazon] connect failed`) and shown as a code; "already connected" gets its own message. Habit Nest US is already in our DataDoe organization, which is the likely cause of the first failure (not permissions).
  - **Old test team still reachable via cookie** (team card asked to sign in): the founder reset now resets old teams' links and ends their free access.
- Praveen did: Dodo extra-account product + Vercel env, Supabase 003_limits.sql.
- New **docs/ROUTINE.md**: daily / weekly / monthly checks and admin commands.
- Tests 201 passing.

---

## 2026-11-22 · Accounts per plan, currencies, remove/swap, and the last audit items
- **3 Amazon accounts included** (each marketplace counts), **+$49/mo per extra** (Dodo product `DODO_PRODUCT_ID_EXTRA_ACCOUNT`, one subscription per slot; refunds/failures remove the slot; not counted as hires). New accounts are blocked at the limit (connect button and DataDoe callback); teams already over keep theirs. Copy updated (pricing, help, llms, launch kit, value calculator).
- **Remove / swap an account** (owner only, dashboard → Amazon accounts): data and change log stay; slot frees after 30 days, right away if removed within a day of connecting. Answer to "will it be misused?": yes without a cooldown (one plan rotating through client accounts), so the 30-day hold. DataDoe has no disconnect API: removed accounts are logged for Praveen to delete in DataDoe weekly.
- **Currencies**: every amount from an account shows in its marketplace currency (₹, £, €, ¥, C$, A$…): dashboard, job cards, ROI card ("N× what I cost" compares in USD, approximate), change log, morning messages, and what Claude reads (so its brief and answers use the right symbol). Rocco's own price stays USD; Dodo checkout shows local prices (PPP on).
- **Safe saves**: workspace saves now send only the fields a request changed, on top of the latest record, with a version check and retry (lib/store/merge.ts). Falls back to field-only save if the database rejects the version filter.
- **Welcome page** finds the payment from a subscription id alone (Dodo list payments by subscription).
- **Texts**: answered once across all servers (shared "first time" mark) and replied in the background so LoopMessage never retries.
- **Shared spam limits** across servers (sign-up taps, text opt-in, new workspaces incl. the MCP tool, unsigned webhooks): Supabase `rocco_hit` (supabase/migrations/003_limits.sql, Praveen runs it once); falls back to per-server.
- Tests 200 passing.

---

## 2026-11-22 · 7-day guarantee, help center, AI scope + costs, support plan
- **Guarantee is now 7 days** (Praveen): PLAN.guaranteeDays = 7, every page, text, MCP output, launch kit and Dodo setup doc. Dodo product note must say 7 days.
- **Help center** /help (23 answers in 6 sections, exact steps, FAQPage/HowTo JSON-LD, in sitemap, footer and dashboard) + **/llms-full.txt** (all help in one plain file for Claude/ChatGPT/Perplexity) + llms.txt links. Sitemap no longer lists the redirected /connect and /setup.
- **AI only for Amazon**: lib/prompts/scope.ts added to Ask Rocco and text replies: off-topic gets one sentence; the exact list of what Rocco can do / only flags / doesn't do, so it never promises an action it can't take. Chat replies capped at 900 output tokens. Every Claude call logs tokens (`[ai] …` in Vercel logs).
- **docs/AI-USAGE.md** (where AI runs, limits, cost ~$250/mo at 100 sellers, unsupported-action handling) and **docs/SUPPORT.md** (predicted tickets, macros, where to look).
- DataDoe: exact 9-table keep list in docs/LIGHTS-ON.md step 5. Dodo webhook endpoint created by Praveen; signing secret still to paste into Vercel.
- Tests 192 passing, build OK.

---

## 2026-11-22 · Full audit (desktop + code review) and fixes; lights-on checklist
- Desktop flow checked at 1440×900 and 1280×800 (home, sheet, pricing, plan step, dashboard with team, log, tidy, analytics, report, welcome): no overflow, no page errors.
- Fixed from the audit:
  - **License keys no longer unlock teams** (one key could unlock unlimited teams forever; MCP + text "activate").
  - **No fallback to the old $99 product**: plan buttons need DODO_PRODUCT_ID_ANNUAL/MONTHLY; only those unlock access (strict product check).
  - Texted screenshots/files: paying teams only + daily limit; Ask by text/Slack shares the 40/day limit.
  - Text/message links go to the team's own page (not /me, which dead-ended on phones); buyer who paid from a phone link lands on their team.
  - "You hired me" message sent once even when /welcome confirms before the webhook.
  - Sign-in: a paid team you were invited to beats an unpaid one in the browser; a paid ownerless team can only be claimed by its checkout email.
  - Remove teammate also changes the texting link code. CANCEL by text no longer cancels (any linked phone could).
  - Uploads and the client report need a plan; report opens on the team's brand; analytics empty state + upload nag fixed.
  - Daily Amazon batch: per-account AI + message in parallel (fits 300s); daily text job in parallel, 300s, no trial text, max 3 setup reminders.
  - Dashboard caches DataDoe account status 10 min (shared 3 req/s limit).
  - Stale copy: $99/year in MCP output, "connect in Claude or ChatGPT", "keep him forever".
  - /api/health shows every key setting (set/missing).
- Not fixed (documented in docs/LIGHTS-ON.md): whole-record save races, subscription-only welcome, duplicate text replies on retry, per-server spam guards.
- **docs/LIGHTS-ON.md**: Praveen's final checklist.
- Tests 192 passing, production build OK.

---

## 2026-11-22 · Hero steps: one line each on every screen
- The 4 animated steps now fit on one line from 320px phones to desktop (measured at 320/375/390/430/768/1280, every channel): no reserved column, the reply chip only on the approve step, sizes step down under 400px and 350px.
- Copy: "You approve on 🖥️ the web / in iMessage / WhatsApp / Slack", "I make it live, then check it worked"; the last step's icon turns ✅ when done. No sideways nudge on phones (it clipped the border).
- Change log page: plain-word lines ("Blocked the search … in …", "Bid $1.20 → $0.95 on …") with value, human dates in Before Rocco. Screenshots in docs/screens-*.png.

---

## 2026-11-22 · Teams built: add teammates, roles, handover, link reset
- **Team card** on the dashboard (and on the Connect Amazon screen, so a buyer can add the person who holds the Amazon login): add a teammate by email → they tap Sign in with Google on rocco.works with that email and land on the same Rocco. A copy-paste invite message is shown (no email sending yet).
- **Roles:** Owner (people, handover, link reset; billing stays on the card that paid) and Member (see + approve jobs, Ask Rocco, Tidy, change log; can leave).
- **Handover:** "Make owner" for a teammate who has signed in once; the old owner stays as a member.
- **Remove** also resets the private link (old copies stop working); **Reset private link** for the owner anytime. Teammates just sign in with Google again.
- **Change log names:** "Rocco · approved by Sam on the dashboard" (dashboard, new campaigns, Tidy).
- Security: invites only work for that exact Google-verified email; signing in as a member never takes ownership (removed an old line in the Google callback that set the signed-in email as owner); team actions need the link + Google sign-in; 30 invites/day limit.
- Price rise rule settled: +$10/month and +$100/year every 5 hires (line updated; docs/PRICING-MODEL.md). Next step prices: $129/mo, $1,290/yr.
- Tests: 190 passing, production build OK. Not yet clicked through with two real Google accounts: do it in the founder test (add a second Gmail).

---

## 2026-11-22 · Q&A: teams, logins, handover (gap found)
- Today one Rocco = one team: one owner (Google email), a secret team link (/w/rw_…), phones linked by code for texting, optional Slack. One Amazon account can belong to only one Rocco team (security rule).
- Gap: no "add teammate by email", no roles, no remove-person, no transfer-owner, no "new link" (rotate). Teammates can only use the forwarded secret link, which can't be revoked; a teammate signing in with Google gets their own empty Rocco.
- Proposed build (waiting on Praveen): Team card on the dashboard: invite by email (they sign in with Google and land on the same Rocco), owner/member roles, remove, transfer ownership, reset the secret link. Approvals logged with the person's name.

---

## 2026-11-22 · Plan cards, live countdown, price rise line, change-log section
- Plan cards: **$1,190/year** with "$99/mo billed yearly" under it; **$119/month** "billed monthly" (pricing page + plan step).
- Agency-vs-Rocco bars replaced with **"your team's time vs Rocco"** (hours/day spent checking ads, bids, stock × $35/h × 22 days), so agencies aren't put off: "Brands and agencies: every account, one plan."
- Urgency is a **live countdown** to the next real event (Black Friday, midnight US Eastern), ticking every second; "is on now" on the day, then the next event.
- New line on the plan step + pricing page: **"Prices go up by $10 every 5 hires. N hires left at this price."** (count from Dodo). ⚠️ Praveen keeps it true: every 5 hires raise both Dodo products and `PLAN` in lib/pricing.ts (+$10/month on monthly; yearly by +$100 to keep 2 months free, or decide otherwise).
- "Your Rocco" header link hidden on /w, /me, /welcome (you're already there).
- Footer: "Your AI Amazon manager: you approve, I do the rest. **Real work without the fluff.**"
- Home: new animated **"Nothing happens in the dark."** section: example change log (who approved, where, result flipping from checking to worked, an undo) + the "Before Rocco" read. The real log page (/w/<token>/log) was built earlier today.
- Tests: 185 passing.

---

## 2026-11-22 · Hire flow: clean sign-up sheet, plan picked after sign-up
- The Hire sheet no longer shows prices: it is step 1 (sign up), with what happens next (Sign up → Pick a plan → Connect Amazon), the Black Friday line, and four trust lines (Amazon's own sign-in, nothing changes without approval, checked/logged/undoable, 30-day guarantee).
- After Google sign-up the seller lands on **Pick your plan** (their Rocco page): two matching cards ($99/mo billed yearly with "2 months free", $119/mo "Flexible"), centred, same rows, then "Continue · $1,190 a year" to Dodo checkout. Pricing page uses the same cards.
- "Cut just 5% of waste" replaced with what a manager compares against: an ads agency (~15% of spend, $500/mo minimum, stated as typical) vs Rocco, as bars on their own ad spend.
- Tests: 182 passing. Checked on iPhone 13.

---

## 2026-11-22 · Security pass: paywall, other sellers' accounts, costs
Found and fixed (all tested, docs/SECURITY.md):
- **Swapped account at connect:** the DataDoe return URL's account id was trusted, so a paying user could have linked another seller's account from our DataDoe org and made changes in it. Now Rocco asks DataDoe which account the invite really connected, binds reconnect links to their account, and refuses an account another team already has.
- **Planted team via typed email:** the Hire sheet email became the team owner, so someone could plant a team with your email, keep its link, and see your account after you paid and connected. Ownership now only comes from Google sign-in; typed email only prefills checkout.
- **Paywall bypasses:** a pending/trialing Dodo subscription granted a trial; replaying an old payment webhook could re-grant a year; refunds/chargebacks didn't end access; another product on the Dodo account would unlock. All closed: only a succeeded payment of our product, period counted from its date, refunds/disputes end access (replay-proof). Optional Dodo webhook signatures (`DODO_WEBHOOK_SECRET`).
- **Free live changes:** ex-customers could still apply the top fix in Amazon. Live changes now need an active plan (dashboard and text).
- **Damage limits:** daily caps per team (300 changed items, 10 campaigns, 6 tidy runs), kill switch `ROCCO_WRITES_OFF=1`.
- **Cost abuse:** durable per-team limits on Ask, refresh, history, tidy scan, connect links.
- Constant-time secret checks on admin/cron/text routes; security headers (no framing, HSTS, nosniff; team pages no-referrer + noindex + no-store).
- Tests: 182 passing, production build OK. Founder test: re-run `/api/admin/tester` once (it now marks the owner as verified).
- **Praveen to set:** `DODO_WEBHOOK_SECRET`, a long `CRON_SECRET`, 2FA on Vercel/Supabase/Dodo/DataDoe/Google/GitHub.

---

## 2026-11-22 · Memory at 100 sellers, change log, "Before Rocco" history
- **How memory works at 100 sellers:** each team's memory lives on its own workspace in Supabase: every change (what, who approved, result a week later), skips with reasons, the manager's picks, Tidy undo data, and now the pre-Rocco history. Anonymized cross-account results ("negatives worked in 41 of 50 measured changes across 12 accounts") are computed in the daily cron and fed to every account's manager. Small per team (tens of KB), no extra cost per seller.
- **Change log page rebuilt** (`/w/<token>/log`, linked from the dashboard): Rocco's changes with who approved (dashboard, by text, new campaign, by hand), the measured result, Tidy changes with a link to undo, and a new **Before Rocco** section. Removed the stale "undo B3 by text" line.
- **Before Rocco (lib/history.ts):** one-time read of DataDoe's `amazon_ads_entity_history` (Amazon's own change history: SP + SB campaigns, ad groups, ads, targets; bids, budgets, status; not Sponsored Display) + campaign names. Rules count it (by hand vs budget rules, last change by hand, no bid changes, most edited campaign); one short Claude call writes a 2–3 sentence read, sentences with numbers not in the summary are dropped. Runs on its own right after connect; a button on the log page for accounts connected earlier. Fed into the daily manager and Ask Rocco.
- **Live on Habit Nest:** 10 changes (Sep 2 – Oct 22), all from Amazon budget rules, no change by hand, no bid changes, most edited "NEW_SP_Fitness__SQP_KWs_Q42022_75-100BrandShare" (8). 4 DataDoe tokens.
- **Cost:** ~4 tokens + a few cents of Claude per account, once (~$15–25 total at 100 sellers). Decision: included free in the plan, not an add-on (see DECISIONS).
- Keep `amazon_ads_entity_history` ON when turning off unused DataDoe tables.
- Tests: 173 passing.

---

## 2026-11-22 · Hire sheet fixes on phones
- Sticky "Hire Rocco" opened a clipped sheet: the sheet was rendered inside the sticky bar, whose transform traps fixed children. The sheet now renders on <body> (portal) and opens full screen from every button.
- "2 months free · save $238" tag covered the yearly price on narrow phones: tag now sits in the card ("2 months free"), "save $238" moved to the line under the price (hire sheet + pricing page). Checked on iPhone 13 and iPhone SE (320px).
- Note: the "$2.6K/mo · 87 fixes" line in the earlier screenshot was the previous deploy; it's removed.

---

## 2026-11-22 · Hero sells the workflow in 3 seconds; small-account proof removed
- Hero line is now an animated 4-step flow (components/home/HeroFlow.tsx): connect once → every morning I find what to fix → **you approve in your dashboard / 💬 iMessage / 🟢 WhatsApp / #️⃣ Slack** (rotating, with the reply bubble) → I make it in Amazon and check it worked (Done ✓). Screen-reader text and a static version with reduced motion.
- Removed "Day one on a real seller account" (a $2.6K/mo account made Rocco look small) from the homepage, the calculator and the press kit.
- Google sign-in already asks Google for the account chooser (prompt=select_account). On iPhone Safari without a Google session Google can only show the email box; signed-in browsers get the chooser.
- Tests 167/167, build OK.

---

## 2026-11-22 · Whole-site buyer pass: every page current, conversion + clarity
- **Homepage rebuilt around the product as it is today:** hero CTA is "Hire Rocco" (honest: payment comes before connecting); live demo now shows today's *jobs* (Block 6 searches, New exact campaign, Raise 2 budgets, Restock) being approved and made in Amazon, plus the "Rocco has saved you $1,284 · 13× what I cost" strip. New sections: The whole job every morning (6 job types), How a fix happens, I learn how you work (skip reasons + savings), Decisions not data, Approve on your dashboard or from messages (iMessage/WhatsApp/Slack, approve by text), real-account proof (87 fixes day one, 5 of 233 campaigns readable, 132 idle), price card with Black Friday line + calculator + guarantee, FAQ (with FAQ schema). No ChatGPT/connector talk anywhere.
- **Pricing page:** yearly/monthly plan cards, what's included (jobs, campaign creation, Tidy, alerts, reminders), calculator, new FAQ (what happens after I pay, guarantee, no free plan and why).
- **Legal pages made true:** Refunds = 30-day money-back guarantee (was 7 days); Terms = subscriptions, approve-then-Rocco-changes, cancel anytime; Privacy = DataDoe connection, changes only with approval, Claude API use, messaging, anonymous cross-account learning (old text said Rocco never changes Amazon).
- **Old landers retired:** /connect, /setup, /text → homepage (connector-era copy, one-time license, pre-payment texting). /thanks → /welcome. Footer "How it works" → /#how. "Other ways to use Rocco" (Claude/ChatGPT steps) removed from the Connect Amazon screen; "Also ask me in Claude" removed from the dashboard footer.
- **Everywhere else:** answer pages end with "Hire Rocco" (not unpaid texting); free tools' CTAs → Hire Rocco; llms.txt and the press kit (/press) rewritten for the current product and price; payment webhook messages point to rocco.works/me; the old Claude-bridge daily texts skip Amazon-connected teams (their morning message follows reminder settings).
- Checked in a browser as a buyer: home (desktop + iPhone), pricing, refunds, /connect redirect; no sideways scroll; no broken homepage links. Tests 167/167, build OK.

---

## 2026-11-22 · Skip → why, reminders after payment, clear errors and waits everywhere
- **Skip asks why (one tap):** Already done · Not my strategy · Too risky right now · Numbers look off · Not now. Memory (lib/memory.ts): "not my strategy" ×2 holds that kind of fix; "already done" and "not now" never count against it; "numbers look off" is logged (`[rocco] numbers flagged`) for review. Reasons go into Claude's manager prompt. Rocco replies with what he learned.
- **Reminders (paying teams only, dashboard card):** every morning / Mondays / none, on iMessage or WhatsApp (LoopMessage opt-in link, phone links to the team automatically) or Slack (already built; shows when SLACK_* env is set). **Approve by text** unlocks only after the team has gone through today's work on the dashboard once. Morning message: default = "N fixes waiting, worth ~$X/mo. Approve them here: rocco.works/me"; with approve-by-text = picks + "Reply YES …". Weekly/off respected.
- **YES by text with Amazon connected:** makes the change in Amazon (same batched, dry-run-first path as the dashboard) if approve-by-text is on; otherwise replies with the dashboard link.
- **Messages (lib/messages.ts):** Amazon return codes → plain next steps (primary user, cancelled, expired, Ads missing…); Google sign-in problems shown site-wide (was silent); offline notice; first-load screen stops politely after ~6 min with "you can close this, I'll message you"; Check now / connect / approve refusals in plain words (raw codes go to logs); welcome page never bounces a buyer to "Hire Rocco" while Dodo confirms: "Confirming your payment…" with retries, then a clear fallback.
- Fixed a style clash (old ".locked" rule) on the reminder card. Tests 167/167, build OK.

---

## 2026-11-22 · "Tidy your campaigns" (structure like a top 1% ads manager)
- **What it does** (`/w/<token>/tidy`, linked from the dashboard): scans campaigns, keywords/targets, ads (product per campaign), product titles and 30 days of results (~10 DataDoe tokens per scan), then proposes:
  - one naming system: `SP | Product | Targeting | Keyword` (keeps the seller's own wording, strips ASINs, dates and codes; ranges become "Habit Nest Range")
  - one portfolio per product (only for campaigns without one; no budget cap)
  - flags: campaigns mixing match types ("split them"), campaigns with no impressions in 30 days (optional pause)
- Before → after preview grouped by product (spend, ACoS), untick any product, choose rename / portfolios / pause, **Tidy my campaigns**. Every batch dry-run first; **Undo** puts old names back and turns paused campaigns back on. Bids, budgets and targeting never change.
- **Live on Habit Nest:** 233 live SP campaigns, only 5 readable today; 132 with no impressions in 30 days; 21 mixing match types; 30 product groups, 6 new portfolios. Names like `OW_1950045994_20221202_fitness journal for women` → `SP | Badass Body Goals | Exact | fitness journal for women`.
- DataDoe formats verified with dry runs: CAMPAIGNS_UPDATE (name, portfolioId, state), PORTFOLIOS_ADD (name, state). **Needs** AMAZON_ADS_PORTFOLIOS_ADD enabled in DataDoe Settings → Actions (plus CAMPAIGNS_UPDATE). Not yet applied live (read-only account).
- ~40 DataDoe tokens spent testing. Tests 163/163, build OK.

---

## 2026-11-22 · Tagline, founder test flow, guarantee on checkout, loading steps everywhere
- Tagline **"Real work without the fluff"**: homepage kicker, hire sheet, dashboard sign-off, footer, site tagline (meta/llms), Dodo product description.
- **Founder test (docs/FOUNDER-TEST.md):** `/api/admin/tester?key=CRON_SECRET&email=…&fresh=1` archives the old Rocco and starts a fresh one with 30 days of free access (no Dodo, never counted). Then sign out → sign in → Connect Amazon → Habit Nest.
- **First pull starts the moment Amazon is connected** (was: next morning / Check now); the loading screen watches `/api/w/amazon/status` and opens the dashboard by itself.
- **Guarantee on the payment page:** Dodo product description now ends with "If you don't like the fixes I give you, ask for your money back. 30-day guarantee." (Praveen pastes it when creating the products). Same wording in the hire sheet and homepage.
- **Loading states:** components/LoadingText.tsx (steps tick off, current one pulses) on Connect Amazon, the first-load screen, Check now, every job approve, Create campaign (6 steps), Ask Rocco, Google sign-in and checkout.
- Tests 159/159, build OK.

---

## 2026-11-22 · Today's work as jobs, one-click exact campaign, budgets, paywall case
- **Why "Apply in Claude" showed:** the local preview had no DataDoe account, so the dashboard fell back to Claude mode. Removed for good: with Amazon connected Rocco makes changes himself; without, cards show exact steps + "I've made these changes".
- **Jobs, not 20 cards (lib/jobs.ts, components/dash/JobCards.tsx):** Block N wasteful searches · Lower N bids that overspend · Raise N bids on winners · New exact campaign from proven searches · Raise/Cut budgets · Placements · Low-stock ads · Structure, plus Seller Central jobs (restock, listings that can't sell, Buy Box). One Approve per job (untick items you don't want), Skip remembers. Claude's picks lead and give the "why"; otherwise risks first, then money.
- **Making changes:** a job goes out as one DataDoe Action per change type (3 tokens instead of 3 per change); a rejected batch is retried item by item. Budgets now applied (AMAZON_ADS_CAMPAIGNS_UPDATE). **One-click "New exact campaign"** (lib/create-campaign.ts): finds the SKU from the ads raw table (format checked on Habit Nest), then creates campaign → ad group → product ad → exact keywords → negatives in the old ad groups, dry run before each step. All request formats verified with free DataDoe dry runs; **not yet run live** (Habit Nest is read-only).
- **DataDoe needs (Praveen):** Settings → Actions: enable AMAZON_ADS_TARGETS_ADD, AMAZON_ADS_TARGETS_UPDATE, AMAZON_ADS_CAMPAIGNS_UPDATE, AMAZON_ADS_CAMPAIGNS_ADD, AMAZON_ADS_AD_GROUPS_ADD, AMAZON_ADS_ADS_ADD (every Action type is off by default). Accounts must connect with read & write (new invites already ask for it).
- **Paywall (hire sheet + unpaid page):** real urgency (Black Friday/Cyber Monday countdown from the calendar), ad-spend calculator ("cut just 5% of $5,000 = $250/mo back, 2.5× my price", stated as 5%), real proof ("on a real account spending $2.6K/mo on ads, I found 87 fixes on day one", anonymized), hire count from Dodo once ≥5, "2 months free · save $238", guarantee.
- Fixed: class-name clash with an old ".jobs" grid (now tw-*). Checked in a local browser (desktop + iPhone 13). Tests 158/158, build OK. ~4 DataDoe tokens spent testing.

---

## 2026-11-22 · Pricing $119/mo or $1,190/yr + 30-day guarantee; "saved you" card; motion
- **Pricing (Praveen):** $119 a month, or $1,190 a year (2 months free), yearly shown first and preselected everywhere. 30-day money-back guarantee (manual refunds in Dodo). Hire sheet has a yearly/monthly picker; the plan rides through Google sign-in to the right checkout. Every price mention updated (homepage, pricing, sheet, texts, MCP, llms.txt). Old discount code removed.
- **Needs Praveen:** create the two Dodo products and set `DODO_PRODUCT_ID_ANNUAL` / `DODO_PRODUCT_ID_MONTHLY` in Vercel (exact steps: docs/DODO-SETUP.md). Until then checkout uses the old product.
- **Dashboard:** "Rocco has saved you $X so far · N× what I cost" card right under the headline (counts up, meter past "paid for myself"; before any results it shows "~$X/mo found" vs "$99/mo"). Billing now records `hiredAt` and the plan. Side card is now "What worked".
- **Motion (calm base, small Duolingo-style moments):** page settles in, approving pops the card with a check and "+~$X/mo", count-up on savings; all off with reduced motion.
- Checked in a local browser (desktop + iPhone 13, no sideways scroll). Tests 153/153.

---

## 2026-11-22 · One export per report for many accounts (DataDoe cost fix)
- Daily pull now runs per group: the cron sends batches of 10 accounts (any teams); each batch makes **one export per report for the whole group** (DataDoe charges 2 tokens per export at any size), splits rows by `seller_or_vendor_id`, and runs each account through the engine. Check now = one group for the team's accounts. 100 sellers = 40 exports/day (~2,400 tokens/mo) instead of 400 (~24,000).
- Old per-account recurring exports retired automatically (they spent tokens daily); Habit Nest's 4 deleted (0 left on DataDoe). Fixed: DataDoe rejects a DELETE that carries a JSON content-type with no body.
- Live on Habit Nest: all 4 reports in 12s, no errors. ~24 tokens spent testing today.
- Checked DataDoe docs: retention (6/12/18/24 months, default forever) and table on/off are org-wide in Settings → Data, **not in the API**: Praveen sets them once (docs/COSTS.md lists what to keep).
- MarketplaceAdPros checked: ~$470–990/mo for 100 brands, competitor, not cheaper → stay on DataDoe.
- Pricing under discussion: $99/mo or $950/yr (annual shown first) vs today's $199 then $249 per quarter. Not changed yet.
- Tests 153/153.

---

## 2026-11-22 · Pay at signup + Rocco's AI layer (manager, brief, memory, Ask)
- **Pay at signup (like localseo.to):** Hire → Google → Dodo checkout (tagged with the team) → /welcome → "You're in, connect your Amazon". No free fix (FREE_PROPOSALS 0). Unpaid teams see a Hire card instead of Connect; the DataDoe invite and Check now return 402 without a plan; the daily cron skips unpaid and lapsed teams. Unpaid sign-ups cost $0.
- **AI layer (behind ANTHROPIC_API_KEY, Opus 5.5, falls back to rules without it):**
  1. Senior manager (lib/manager.ts, prompt lib/prompts/manager.ts v1): after each pull, Claude picks 3-5 of today's fixes, groups related ones, drops noise, writes a why-now line. Structured output (zod), and checkPlan only keeps real codes, each used once; any sentence with money or a % that isn't in the input is replaced by the rules text. Runs only when the set of fixes changes.
  2. Morning brief: one sentence under the dashboard headline, also used in the morning text.
  3. Memory (lib/memory.ts): approvals, Skip taps (/api/w/skip) and measured results per fix type. A type skipped 3+ times only shows bigger fixes; 3 failures and no wins holds that type back ("I held back N fixes"). Anonymized cross-account success rates (3+ accounts, counts only) go into the prompt.
  4. Ask Rocco box on the dashboard (/api/w/ask): answered from the account's numbers, fixes, history and memory; paying teams only; 40 a day.
- Dashboard: "Do these today" (Claude's picks, grouped cards approve/skip together), then "N more fixes I'd leave for later" (collapsed).
- Costs written up in docs/COSTS.md: ~$21–31 per seller per month at 100 sellers (DataDoe rows and tokens are most of it); real profit ~$10–13K in the first quarter, ~$15–18K per quarter after. Biggest saving to build next: one DataDoe export per table for all accounts (~$880/mo), once DataDoe confirms pricing.
- Tests 152/152, build OK. Not yet checked with a live Claude key (Praveen is adding ANTHROPIC_API_KEY to Vercel).

---

## 2026-11-22 · Production pass for 100 sellers
- **See it:** /api/admin/attach?key=CRON_SECRET&email=<Google sign-in email>&account=<DataDoe id> links an already-connected Amazon account (Habit Nest) to a Rocco account and runs the first pull; then rocco.works/me shows the dashboard.
- **Scale:** each account gets 4 DataDoe recurring exports (daily, rolling window), created once and reused by name (never duplicated: verified live, duplicates from testing deleted; 4 remain for Habit Nest). Daily pull = download latest files. Cron dispatches batches of 8 accounts to /api/cron/amazon/batch (own 300s run each, 0-50s stagger) via the public domain; all DataDoe calls retry 429s with backoff. Supabase list query fixed. Reconnect flow: banner + one-tap reconnect invite when Amazon's authorization lapses.
- **Judgment:** budget-cut proposals only when the campaign uses ≥60% of its budget (otherwise flagged as a bids/search-term problem).
- **Conversion/clutter:** signup sheet copy now matches the product (first fix free → connect → approve → I make it); header chat bubble and footer Setup link removed.
- Costs at 100 sellers (DataDoe): 4 exports/day/account ≈ 24,000 AI tokens/month (~$900 in bundles beyond the plan) + data rows (typical 0.5–10M/seller → extensions at $49/10M). Turn off unused DataDoe tables + 6-month retention. Not deducted from hackathon profit, but real money.
- Tests 146/146, build OK.

---

## 2026-11-22 · First live pull from DataDoe (Habit Nest US): works end to end
- DataDoe load reached SECOND_STAGE; export sources available. Pinned tables (DataDoe's "recommended" match was a profit table): amazon_ads_search_terms_by_campaign_by_date, amazon_ads_performance_by_campaign_by_date, amazon_sales_and_traffic_with_cogs, amazon_fba_inventory_health. Only needed columns exported; renamed to Amazon headers; campaigns rolled up per campaign (latest budget), sales & traffic summed per ASIN (page-view-weighted Buy Box), inventory = latest snapshot per SKU; Sponsored Products only.
- Live result (30 days): ads spend $2,631, ACoS 20%, search-term grade A (~$82/mo leak); 232 campaigns; 23 ASINs; 2 SKUs could run out within 2 weeks. 87 fixes, 66 with Amazon IDs (Rocco can make negatives/bids directly). Top: lower bid on "sidekicks" (ACoS 49% vs 30% target).
- Fixed from real data: TACoS no longer shown when total sales < ad sales (sales history still loading). Note: Node fetch needs NODE_USE_ENV_PROXY=1 in this sandbox only (not on Vercel).
- Weak spot seen: budget fixes on campaigns using ~1% of budget ("cut budget") are low value; to improve.
- Tests 146/146.

---

## 2026-11-21 · New workflow: direct Amazon connection (DataDoe) end to end + redesign
- **Apply:** approving a fix makes the change in Amazon through DataDoe write Actions: negative exact keywords (TARGETS_ADD negative) and bid changes (TARGETS_UPDATE), dry run first, idempotency key, logged for the week-later check; anything without Amazon IDs or of another kind returns exact steps. New invites are READ_AND_WRITE (Habit Nest was connected read-only: switch it in DataDoe → Sellers & Vendors if we want to test writes).
- **Daily pull:** lib/datadoe-sync.ts (find export source per report → CSV export → column adapter → engine → morning text). /api/cron/amazon at 13:00 UTC + "Check now" (max hourly). Column mapping unverified until Habit Nest's first load finishes.
- **Rocco page v5:** connect screen → "Amazon is sending me your data" → dashboard (account pill, hero total, ACoS bar, KPIs with deltas, alerts, fix cards with math + confidence + Approve/Skip, results, coming-up checks). Removed Team card, invite links, Slack/phones, setup modes (Claude + report inbox under "Other ways").
- **Homepage v5:** hero with live sample dashboard (approve → "Done in Amazon"), how a fix happens, "Other tools give your AI data. I give you decisions." comparison, "ask me in Claude/ChatGPT too", price card; CTA "Connect Amazon". Nav: Setup removed. Site/footer copy updated. Pricing FAQ updated.
- Tests 143/143, build OK.

---

## 2026-11-21 · DataDoe: first real account connected, Connect Amazon built
- DataDoe API key saved via the secure form (environment network secret; for production add DATADOE_API_KEY in Vercel). Test read-only invite → Praveen connected "Habit Nest US" (Seller Central + Ads, US). DataDoe first-stage load in progress; exports unavailable until it finishes.
- Built: lib/datadoe.ts (invite, account, status), POST /api/w/amazon (team's one-time invite, reused while valid), GET /api/datadoe/callback (only trusts our own invitationId, re-reads the account from DataDoe, links it, texts the team), Connect Amazon card on the team page (status per account), /me passes the result through. Read-only for now. Tests 141/141.
- Next: once the load finishes, map DataDoe exports (search terms, campaigns, sales & traffic, inventory) into Rocco's engine + daily pull; then read-write invites and approved changes via Actions (dry run first).

---

## 2026-11-21 · DataDoe checked: fits as Rocco's data + action layer
- Read DataDoe's API docs (hosts app/www/api.datadoe.com allowed in this environment). Invite links via API connect unlimited Seller Central + Ads accounts into our org (any marketplace), REST exports give daily data, write Actions can apply approved bids/budgets/negatives (dry run free). $97/mo after the 14-day trial; watch data rows (+$49/10M) and AI tokens. Full notes: docs/DATADOE.md. Waiting on Praveen: go-ahead, API key (secure form, never chat), and a terms check with DataDoe.

---

## 2026-11-19 · Two versions: US (Claude) and everywhere else (Amazon's report emails)
- **Region split** (lib/region.ts): Vercel country header; US → Claude version, elsewhere → report-inbox version; override via /api/region?r=us|intl; teams get `mode` at sign-up and can switch on their setup page.
- **Report inbox** (lib/inbox.ts, /api/inbound/email, workers/email-inbound.js): <code>@in.rocco.works; raw email (Cloudflare Email Worker, free) or Postmark JSON; CSV/TSV/XLSX/GZ attachments → same analysis engine; pre-signed links only (never logs in); link-only emails flagged; inbox log on the team; first report → "🔔 I'm on" text/Slack with top fixes. Setup + test plan: docs/REPORTS-INBOX.md.
- **Reports-mode setup** (ReportSteps): inbox address → schedule Ads search term report → Seller Central files (upload) → live "waiting for your first report".
- **Making changes without Claude:** every fix has exact Ads console clicks (lib/howto.ts); dashboard "I've made this change" and text "DONE N1" log it; results checked when the next reports land.
- Homepage: outside the US shows "Amazon emails your reports. I read every one." (email mock + Rocco text) instead of the Claude section; switch link under the price card.
- Amazon Quick (Sept 23, 2026, Accelerate): Amazon's own agent workspace with approve-before-act cards, Selling Partner plugin in Quick + Claude (US beta). Positioning: Rocco = memory + judgment + follow-up across ads/stock/listings, works next to it.
- Tests 139/139, build OK. Blocked on Praveen: inbound email (Cloudflare Email Routing or Postmark) + ROCCO_INBOUND_SECRET.

---

## 2026-11-19 · Proof-first changes (buyer feedback)
- **Judgment:** negatives now need ≥2 expected orders at the ad group's (or account's) conversion rate (~86%+ confidence), or spend above one average order × break-even ACoS, or junk intent. Last 3 days of daily reports don't count (orders still landing). Launch / ranking / brand-defense / test campaigns (by name, or named by the team via set_brand_settings protected_campaigns) are never auto-negated. Every reason states the math. Leak totals use the same verdicts (fixture leak $481 → $392/mo).
- **Honest numbers:** results carry a basis: blocked terms = spend avoided (estimate); bid/budget cuts with sales holding = measured. Dashboard, analytics, client report, texts and Claude show "measured" vs "est." separately; homepage samples reworded ("sales kept").
- **First finding before payment:** Hire → Google sign-in → their Rocco page with setup (no checkout) → the top fix of each analysis is shown in full and approvable; the rest locked with "plus ~$X more" → pay from there. FREE_PROPOSALS = 1.
- Tests 131/131.

---

## 2026-11-19 · Buyer review: "interested, wouldn't pay yet"
- Feedback: value = memory + prepared changes + result follow-up. Blockers: headline overpromises (buyer still drives Claude), wants a real first finding on their own account before paying, judgment too simple (negatives = 10 clicks/0 orders; needs conversion lag, product economics, campaign purpose), "saved" figures are projections, not measured savings. Recommends pausing homepage work and proving one real account end to end.
- Verified in code: lib/rules/negatives.ts flags any term with ≥ minClicksNegative clicks and 0 orders; savedEstimate extrapolates past spend.
- Proposed next: (1) proof run on one real account (with owner consent), (2) judgment upgrade (lag, break-even ACoS from margin, campaign intent), (3) honest "projected vs measured" wording, (4) first real finding before paywall. Waiting for Praveen's go.

---

## 2026-11-19 · Quarterly pricing, light theme, Boardy-clean homepage
- **Pricing:** $199 for the first 3 months, then $249 every 3 months (Praveen). Ladder and the automatic Dodo price PATCH removed; one PRICE copy source (lib/pricing.ts) used on pricing, homepage, dashboard, paywall texts, MCP, llms.txt. Checkout adds `discount_code` from DODO_DISCOUNT_CODE (unverified param; test one checkout). Dodo setup steps in DODO-SETUP.md.
- **Light theme only** (dark mode removed), Boardy palette.
- **Homepage v4:** hero (+ "for brand owners, Amazon managers and agencies") → How a fix happens (01/02/03 with filling progress line + phone that changes per step) → Claude knows Amazon, I know your account (steps, copy-link box, Claude chat mock with Amazon tool calls + Rocco memory toast) → Built for whoever runs the account (owners, managers, agencies) → A day with me → Hire me ($199 card, one button) + floating Hire bar after the hero. No salary comparison.
- Tests 127/127, build OK.

---

## 2026-11-19 · Homepage v3 (one angle, one CTA), Claude-only setup, no access without paying
- Praveen's live test: Google sign-up worked; unpaid users could open setup via "Your Rocco" → fixed. /welcome now verifies the Dodo payment/subscription id with Dodo's API before showing "You're in"; "Your Rocco" goes to /me (no welcome note); an unpaid team's page shows "One step left: hire me" instead of the setup steps. hireUrl now prefills the owner email and returns to /welcome.
- Setup is Claude only (Claude is the AI with Amazon's official connectors): add Rocco → plug in Amazon → ask → make it daily.
- Homepage rebuilt around one angle (a senior Amazon manager for $99/year) and one CTA (Hire Rocco): hero → Watch me work (small screen, 4 fixes approved in turn: send stock, cut waste, raise a bid, fix a suppressed listing) → "Claude is the hands. I'm the manager." (Amazon → Claude → Rocco diagram, what each does) → A day with me (message timeline) → Hire me ($5,000+/mo manager vs $99/yr, 4 checks, one button). Removed: text-me-first CTA, app tiles, "tools you already pay for", jobs grid. Site description no longer says ChatGPT / free.
- Dodo checkout still runs the legacy one-time product with old copy (mentions ChatGPT, "for life"); new product copy is in DODO-SETUP.md for Praveen to paste.
- Tests 128/128.

---

## 2026-11-19 · Google sign-in + "Apply in Claude"
- **Sign in with Google** (lib/google.ts, lib/session.ts, lib/signin.ts, /api/auth/google, /callback, /api/auth/signout). Hire Rocco → Continue with Google → checkout tagged with the team → /welcome → setup. Teams are found by owner email on any device (paid team first); a browser's ownerless team is claimed; never takes over another email's team. Sealed httpOnly cookies (rocco_user, rocco_team) + a non-secret rocco_in flag for the nav ("Sign in" / "Your Rocco"). State is sealed + bound to a nonce cookie (10 min); only verified Google emails. Falls back to the email form until GOOGLE_CLIENT_ID/SECRET are set (GO-LIVE §13). Sign out on the dashboard.
- **Approvals → Claude**: Amazon's connectors need a preview + typed confirm inside Claude, so Rocco can't apply edits from the dashboard or iMessage. Approving (dashboard button or texting YES) queues the codes and now gives a one-tap **Apply in Claude** link (claude.ai/new with "Rocco, apply my approved fixes: N1, B2"). Claude's rocco_brief lists them, Amazon's connector shows the preview, the user confirms, Rocco logs and grades.
- Tests 128/128, build OK.

---

## 2026-11-19 · Homepage: Claude only (no ChatGPT/Cursor)
- Only Claude has Amazon's official connectors, so the homepage orbit, scenes, feed and copy now show iMessage, Claude, Slack, Claude Code, Calendar. Tests 123/123.
- Data flow explained to Praveen: Claude calls Amazon's connector, then passes those rows to Rocco's analyze_report tool; Rocco stores snapshots/proposals/actions in Supabase under the team's workspace (found from the connector's OAuth token). Next: real sign-up (account) before pay; scheduled-report email inbox as a no-API data route.

---

## 2026-11-19 · Amazon access: hold direct API, no credential shortcut
- Ads Partner Network application needs a seller/ads account; Praveen will set up a clean Rocco business account first. Sign in with Amazon is on hold.
- Ruled out: buying API access; inviting Praveen as a user to client accounts and pulling with his login (scraping, breaks Amazon terms and hard rules 2 and 6).
- Allowed once Rocco has Ads API access: sellers invite a Rocco user to their ads account, then Rocco reads it through the official API. Meanwhile: Claude/ChatGPT Amazon connectors + reports sellers send (upload/text/email).

---

## 2026-11-19 · Amazon Ads API application started
- Praveen is creating the Login with Amazon security profile "Rocco". Field values + web settings recorded in docs/AMAZON-API-APPLICATIONS.md §1. Next: Web Settings → Ads API access request (paste-ready answers in the same doc) → SP-API developer registration. OAuth callbacks get built only after approval.
- Positioning vs Amazon Ads' own agent: it lives inside the Ads console and covers ads only; Rocco is the cross-channel manager (ads + Seller Central + stock + listings) with memory, approvals and follow-ups in iMessage/Slack/Claude. Work beside it, not against it.

---

## 2026-11-18 · Direct pay, +$10 per hire, email step
- No trial: $99/year up front. Ladder +$10 with every hire (cap $499 at hire #41). Hire sheet asks for work email → checkout prefilled + tagged → welcome → setup. All trial copy removed (homepage, sheet, pricing, dashboard, analytics, texts, MCP, llms.txt, connect FAQ, launch kit). Tests 123/123.

---

## 2026-11-18 · Hire-first homepage + "Watch me work" feed
- Main CTA is now **Hire Rocco** (hero, "Hire me." section, pricing). Tap → Boardy bottom sheet (3-day free trial, then $99/year, cancel anytime) → POST /api/hire (human-gated) creates the team's Rocco (or reuses this browser's), sets the sealed rocco_team cookie, returns the Dodo checkout tagged with the team (metadata_ref = workspace id, redirect /welcome; the key never goes to Dodo) → /welcome opens their Rocco page with "🎉 You're in" + setup.
- Texting stays as the secondary option ("Text me on iMessage" pill, "Or text me first").
- Below the fold: "Watch me work." animated approvals feed (stock sends, cuts, bid moves, suppressed listing, budget moves, result checks, client reports, by teammates via iMessage/Slack/Claude/ChatGPT), labeled as a sample brand.
- Tests 123/123.

---

## 2026-11-18 · Real connect test (Praveen): sign-in + Amazon "primary user" gate
- Found: (1) the private-key connector link makes Claude show "No sign-in … anyone with the URL can use this connector": scary. (2) Amazon Selling Partner connector requires the account's primary user to enable AI agents (Settings → Manage Agents) before secondary users can connect.
- Fixed (1): setup now always hands out https://rocco.works/mcp/login (OAuth). Opening your Rocco page remembers the team in that browser (sealed httpOnly cookie via /api/w/remember); Rocco's Connect page then offers "Connect Claude to <your team>" (or "Start a new Rocco instead"). Verified end to end locally: token returned = the remembered team.
- Fixed (2): Seller Central step has "Amazon says ask the primary user?" with a copy/text-ready message for the owner (Settings → Manage Agents → enable Amazon Selling Partner plugin for my login) + fallback: text Rocco a report.
- GTM implication: lead with owner-operators (they're the primary user, connect directly); agencies/teams need the owner once (and the owner is the buyer).

---

## 2026-11-18 · Test workspaces on production + owner trial switch
- Created test workspaces on rocco.works for Praveen to click through (keys in chat, not in the repo).
- GET /api/admin/trial?t=<key>&key=<CRON_SECRET> grants a workspace a 3-day trial (no payment) to preview the full dashboard; &off=1 removes it.

---

## 2026-11-18 · Yearly plan + 3-day card trial, no free plan
- lib/access.ts (paid / trial / none), lib/billing.ts (Dodo subscription → state, verified via API), webhook rewritten, ladder counts unique paying customers, price sync keeps the recurring price object, CANCEL text, trial-ends-tomorrow reminder.
- Gating everywhere: buildBrief (no access = all locked, teaser totals), text commands (numbers/brief/wins/YES/undo/ask → teaser + trial link), dashboard approvals, MCP tools/export/apply, analytics, morning cron (teaser max 3, no numbers), bridge push (teaser instead of numbers).
- UI: Boardy bottom-sheet trial offer after the setup steps (closable), dashboard trial banner, trial countdown note; pricing page ($99/year, 3-day trial), homepage fine print, llms.txt, connect FAQ, launch kit.
- Praveen must: create the Dodo subscription product + set DODO_PRODUCT_ID, set webhook events (see GO-LIVE). Tests 122/122.

---

## 2026-11-18 · Dashboard v2 + approvals from the web; ad-safe opt-in limits
- LoopMessage counts a contact on the first message sent (Praveen), so the 150/hour site cap is gone (ads never blocked); per-visitor limit 10 per 10 min; bot/prefetch filter stays.
- Rocco page (one per team; solo seller = team of one; agency = one Rocco per client, brand tabs for multi-brand):
  - Before data: the 5-step setup (unchanged). After: headline "N fixes waiting, ~$X/mo." + freshness, today chips (🚨 listings, ⚠️ Buy Box, ads, sales, conversion, 📦 stock), fix cards with Approve / Approve all / Cancel (same queue as texting YES; free plan top 3, locked row → Hire), Wins card, Team card (AI connected, phones, Slack, copy invite link, text from this phone), links row (Analytics, Change log, Client report, Calendar, Setup).
  - Change log moved to /w/KEY/log. Approvals: POST /api/w/approve.
- Tests 121/121.

---

## 2026-11-18 · Bot-proof LoopMessage contacts
- Problem: each opened opt-in link can cost a LoopMessage contact. Raw links were in page HTML (crawlers/prefetch), generated server-side every minute on the homepage, and sent in texts/Slack (Apple/Slack link previews).
- Now: the opt-in link is created only by POST /api/text/start on a real tap (x-rocco-tap header from our JS, same-origin, not a bot/preview/prefetch UA, 4 per visitor per 10 min, 150/hour site-wide). No page HTML contains one (verified on /, /text, /answers, /pricing).
- Buttons (homepage, hero pill, ask box, app grid, answers, Rocco page) use startText(); no-JS fallback /text. Invites and the Claude "get it by text" line now point to rocco.works/j/CODE (our page, safe for link previews); the teammate taps there.
- robots.txt disallows /text, /j/, /oauth/ too. Tests 120/120.

---

## 2026-11-18 · Claude bridge: connect once, Rocco texts the team
- iMessage/Slack onboarding ends with one link: "Let's turn me on for your Amazon. Connect once in Claude or ChatGPT, 2 minutes" → the step-by-step page (now 5 steps: AI → add Rocco → Seller Central → first check → Make it daily).
- Make it daily: scheduled task "Rocco, morning check" where the AI app supports it; Claude Code gets the cron line; otherwise Rocco's morning text is a one-tap link that opens Claude/ChatGPT with the prompt typed (AI choice saved via /api/workspace/prefs).
- The bing (lib/notify.ts): first tool call from the team's AI → "🔔 I'm on!" to every phone + Slack. First finished check (rocco_brief after analyses) → "✅ Amazon is connected" + numbers pushed immediately; after that, numbers push the moment each day's check lands (once per day).
- Morning cron: skip teams already pushed today; no check yet → one-tap link; not connected → setup reminder (max 3, 2 days apart); texted-CSV teams still get numbers from their last report.
- Direct Amazon API connection on hold until Praveen submits the applications.
- Tests 117/117.

---

## 2026-11-18 · Headline + Rocco in Slack
- Headline: "I can run your Amazon business, try me." (two lines on iPhone).
- Slack: Add to Slack (OAuth v2, sealed state, bot token sealed), welcome post in the chosen channel, @Rocco mentions (thread replies) and DMs answered by the same handler as iMessage (approvals queue, brief, wins, paywall moments), morning numbers posted to the channel by the daily cron. Identity reuses the phones table (slack-team:/slack: keys). Signature verification + dedupe; replies posted after the 200 (next/server after).
- Rocco page: "Rocco in Slack" card (Add to Slack / connected to #channel). Homepage: Slack scene (#amazon-team morning post + "@Rocco yes N1 B1"), Slack in the app grid and the flow strip.
- docs/slack-manifest.yml + GO-LIVE §11. Tests 115/115.

---

## 2026-11-18 · Hero v5 + iMessage data plan
- Hero: smaller card (68vw, max 290px), all apps on the lower half of the circle under the card, smaller pill, pause button removed, consistent labels ("Rocco + Amazon's connectors" everywhere; iMessage "online · Amazon connected").
- New "How it fits together." strip: Amazon's own connectors (your data) → Rocco (the manager) → iMessage/Claude/ChatGPT (where you talk).
- docs/IMESSAGE-DATA-PLAN.md: how iMessage gets real Amazon data (direct Amazon API connection, Claude scheduled bridge, texted reports, forwarded report emails) + the Claude tool-use layer for texts. Recommendation awaiting Praveen's go.

---

## 2026-11-18 · Homepage v4, matched to Boardy's screen recording
- Studied Praveen's Boardy recording frame by frame. Matched: Raleway 500 headline in one sentence ("I can run your Amazon, try me."), small centered card (76vw, max 340px) with a soft colored glow per app, apps on a dotted circle centred below the card (45° apart, active app bottom-centre, larger, glowing; top half empty), pill + pause, "Rocco, help me with ___" box, header with small centred logo + name and the round message button that appears only after scrolling.
- Opening animation like Boardy: grey row of app icons slides together, the card grows out of it, apps settle on the circle, then messages appear.
- Real logos (Simple Icons, CC0): iMessage, Claude, ChatGPT/OpenAI, Cursor, Google Calendar; Claude Code drawn as a terminal tile. Amazon and Helium 10 logos deliberately not used (trademark/affiliation); tools moved below as names.
- Scenes now show Rocco across channels doing the whole Amazon job (ads, Seller Central, suppressed listing + stock, multi-brand Claude Code check, calendar follow-up on a change, listing keyword gaps).
- New sections: "Everything your Amazon needs, one teammate." (Ads, Seller Central, Inventory, Listings, Results, Your team) → How I work → Message me (real app logos) → I work the tools you already pay for.

---

## 2026-11-17 (late) · SEO/AEO: Answers
- /answers + 14 answer pages (lib/answers.ts): connect Seller Central / Amazon Ads to Claude & ChatGPT, Amazon Ads MCP, Helium 10 with Claude, can AI manage PPC, good ACoS, lower ACoS fast, clicks before negating, TACoS, top-of-search adjustments, suppressed listings, Buy Box, FBA restock quantity, where to find the search term report.
- Each page: direct 40-70 word answer first (what answer engines quote), steps, FAQ, related links; FAQPage + HowTo + BreadcrumbList JSON-LD; "Ask Rocco about my account" opens Messages with the question prefilled.
- Sitemap includes all answers; llms.txt rewritten for the current product (iMessage + connector + OAuth URL, all answers/guides/tools, pricing). Header nav: Setup · Pricing · Answers.
- Next for SEO: submit sitemap in Google Search Console + Bing Webmaster (Praveen), add 2-3 answers per week from real texts people send Rocco.

---

## 2026-11-17 (late) · Boardy look site-wide + Pro analytics
- Look: Boardy palette (warm gray #f4f2ee, near-white cards, navy ink, blue #1f6feb), centered "Rocco" header with round message button, Boardy footer ("The AI Amazon manager in your iMessages."), lighter headings.
- Pro analytics at /w/KEY/analytics: KPI tiles with deltas vs last check, ad spend vs sales, ACoS vs target (dashed target), waste per month, conversion, money saved per change, SKUs at risk, listings not selling. Server-rendered SVG, hover titles, table view per chart, series colors validated light+dark (dataviz validator). Free plan sees tiles + blurred charts behind a "Hire Rocco" card (personal checkout link, auto-unlock).
- Linked from the Rocco page; listed on /pricing.

---

## 2026-11-17 (late) · Rocco's brain + "text me your report"
- lib/brain.ts (Anthropic SDK, claude-opus-5-5, effort low, server-side refusal fallback "default", cached system prompt in lib/prompts/text-reply.ts). Off until ANTHROPIC_API_KEY is set.
- Free-text texts ("why is ACoS up?") answered from the team's context (about, brief, latest snapshots + findings, pending approvals). Screenshots (iMessage attachments) read with vision.
- Texted CSV/TSV reports run through Rocco's own engine immediately (no key needed), also as someone's very first text (skips the intro: value first).
- Webhook attachments parsed (strings or {url}, https only). /api/health shows brain status.
- Tests 113/113 (brain calls stubbed).

---

## 2026-11-17 (late) · Fire alarms: suppressed listings + Buy Box
- New report kind listing_health (All Listings / Suppressed Listings report, or Listings Items API JSON with issues). Flags suppressed/inactive/incomplete listings with Amazon's reason.
- Business Report now records Buy Box <90% counts (buyBoxLow, buyBoxWorst).
- Morning text leads with 🚨 listings not selling and ⚠️ Buy Box below 90%. morning_check data plan pulls listing health first; new rocco_plan job listing_health.
- Demo brand includes a suppressed listing, so the demo opens with the alarm.
- Tests 108/108.

---

## 2026-11-17 (late) · Sign up by adding Rocco in Claude (MCP OAuth)
- New connector URL https://rocco.works/mcp/login. Claude/ChatGPT get a 401 + OAuth metadata, open Rocco's one-button Connect page, which creates the team's Rocco (or reuses it from a pasted Rocco page link), and return signed in. Stateless (sealed client ids/codes/refresh tokens), PKCE S256, dynamic client registration. Access token = workspace key.
- /setup now hands out the sign-in URL (no workspace created for page views); personal pages keep their private URL.
- First rocco_brief includes a one-tap "get these numbers by text" link until a phone joins.
- Fonts: Inter Tight medium headings (Boardy-like) instead of Bricolage.
- Tests 104/104 (OAuth flow end to end incl. bad verifier and foreign redirect).
- Next: submit Rocco to Claude's connector directory with /mcp/login.

---

## 2026-11-17 (late) · Paywall at the right moments
- lib/paywall.ts: found / worked / locked / team moments with throttles; wired into texts, morning cron, MCP (brief + analyze) and dashboard. Details in docs/PRICING-MODEL.md.
- Auto-unlock: checkout links carry the workspace; /api/dodo/webhook verifies the payment via Dodo's API and unlocks + texts the team. Text "activate <key>" also works.
- Morning cron no longer texts teams with no data.
- Tests 101/101. Needs the Dodo webhook URL set in Dodo (https://rocco.works/api/dodo/webhook) for auto-unlock.

---

## 2026-11-17 (late) · Homepage v3, modeled on boardy.ai
- Headline "I can run your Amazon. Try me." + a card that cycles through where Rocco works (iMessage, Claude, Amazon Ads, Helium 10, Seller Central, ChatGPT), each with one senior-manager move; tool icons orbit below; pill CTA per scene; pause button.
- "Rocco, help me with ___" box types example asks; sending opens Messages with that first text (/api/text/start generates the LoopMessage opt-in link with the question in it).
- Below: "How I work." (ask → I dig in → you say yes) and "Message me." with an app grid (iMessage, Claude, ChatGPT, Claude Code) and the tools Rocco works.
- Skipped on purpose: testimonials, intro counters, globe (no real data yet; add when real).
- Tool tiles are text monograms, not brand logos.

---

## 2026-11-17 (late) · Positioning: senior Amazon manager in your iMessages
- Praveen: other MCPs (Amazon's, Helium 10) aren't competition; the moat is the senior manager in iMessage who works all of them.
- Homepage: Boardy-style "or find me in Claude · ChatGPT · Claude Code" row, and "I work the tools you already pay for: Seller Central · Amazon Ads · Helium 10 · SellerSprite · + any connector".
- rocco_plan now tells the AI how to use Helium 10 / SellerSprite / keyword tools when connected (rank check before negating, competitor keywords for listing gaps, organic-rank context in the morning check). Verified: Helium 10 has an official MCP (Diamond plan); SellerSprite has one; Jungle Scout only unofficial ones (not named).

---

## 2026-11-17 (late) · Journey rebuilt after Praveen's iPhone test
Feedback: first message "I'm in! "!9GUF"" is ugly; texts full of links to copy; "link CODE" confusing; contact card showed a different number than the one texting; /setup is a scroll of URLs, not Boardy style; mascot not real enough.
Shipped:
- Homepage button generates its own first message: "Hey Rocco 👋 Show me what you can do" (LoopMessage code still appended, Rocco strips it).
- First reply: hello + one question + contact card. Card is built per number (/card/<number>.vcf) and only sent when the webhook tells us which Rocco number they texted (or ROCCO_PHONE is set for a dedicated line). /api/health shows the webhook's field names to confirm.
- After they answer: a demo brand's morning numbers (real engine on sample reports), then ONE link alone in its own bubble (rich preview, one tap) to their Rocco page.
- No codes to type: "invite" sends a one-tap join link for teammates; "join CODE" still works. "demo", "link" commands. YES before data explains what would happen.
- Their Rocco page (/w/KEY) with no data = one job: a 4-step, one-card-at-a-time flow (pick AI → add Rocco → plug in Seller Central → "Open Claude and ask"). /setup uses the same flow; all URLs/config moved into a collapsed section.
- docs/MANAGER-CADENCE.md: daily/weekly/monthly manager jobs vs what Rocco covers, build order.
Open: realistic raccoon avatar (Praveen to generate), dedicated LoopMessage number for a stable card, Anthropic key for real conversation + screenshot reading, Claude connector directory listing + OAuth sign-in.

---

## 2026-11-17 (00:30) · Discussion: engagement before Amazon API access, price
- Recommendation: keep $99 (price isn't the blocker, data is). Hooks before API access: free account check from a texted screenshot/export (needs ANTHROPIC_API_KEY), Seller Central connector (open beta) + Rocco in Claude, daily Rocco Daily texts (deadlines, fee/policy changes, benchmarks), team/agency angle. Optional: money-back if Rocco doesn't find $99+ of waste in 14 days (needs Praveen's ok; refunds cut profit).
- Listed every MCP tool for Praveen (13 on the personal connector, 3 on shared /mcp).

---

## 2026-11-17 (00:15) · Text Rocco feels like Boardy
- First text from a new number: two short bubbles ("Hey, I'm Rocco… / Who am I talking to, and what do you sell on Amazon?") then Rocco's contact card (public/rocco.vcf: name, photo, number, site) so iPhone shows "New contact information · Add".
- Their answer is saved (workspace.about), Rocco greets them by name and sends 3 bubbles: plug in Amazon (setup?t=KEY), dashboard, team code.
- Replies are now multiple bubbles (respond() → {bubbles, card}); the webhook sends them ~1s apart.
- vCard number is hardcoded to the LoopMessage shared line +1 408 636 8580; update public/rocco.vcf if the sender changes.
- Open gap: numbers with no Claude setup need Amazon API access (apply today) or "text a screenshot" (needs ANTHROPIC_API_KEY, pending Praveen's ok).
- Tests 94/94.

---

## 2026-11-17 (23:40) · Text Rocco: first text now works
- Bug (found by Praveen on iPhone): every text from an unlinked number got the same "text link + code" wall, and /setup had no way back to a dashboard.
- Fix: the first text from a new number creates that number's own Rocco and replies with 3 links: plug in Amazon (rocco.works/setup?t=KEY, the wizard picks up the personal connector), dashboard, and the team code. help / numbers / dashboard all answer from then on; "numbers" with no data points to setup.
- Workspace key is kept AES-256-GCM sealed (lib/vault.ts, key = ROCCO_VAULT_KEY or the Supabase key) so "dashboard" can resend it; old workspaces backfill when their connector or dashboard is used.
- Tests 93/93.

---

## 2026-11-17 (23:00) · Opt-in env renamed
- Vercel warned on `NEXT_PUBLIC_` + Sensitive. The opt-in link is only read server-side, so the env is now `ROCCO_OPTIN_URL` (old name still accepted).

---

## 2026-11-17 (22:45) · LoopMessage wired to the real API
- Praveen: rocco.works now primary (verified: apex 200, www→apex, MCP on apex OK); LoopMessage $20/mo shared sender + sandbox opt-in done.
- Read LoopMessage docs (sandbox, credentials, send, webhooks, opt-in) and fixed the integration: send POST https://a.loopmessage.com/api/v1/message/send/ with `Authorization: <key>` and {contact, text, sender?}; webhook event `message_inbound` with `contact`/`text`; opt-in links via /opt-in/generate-url (sender_type shared) carrying the workspace link code → phone links automatically from the dashboard; webhook retries deduped by webhook_id; owner test-send endpoint /api/text/test (CRON_SECRET). Env: LOOPMESSAGE_API_KEY, LOOPMESSAGE_SENDER_TYPE=shared, NEXT_PUBLIC_ROCCO_OPTIN_URL, TEXT_WEBHOOK_SECRET, CRON_SECRET.
- Tests 92. Build clean.

---

## 2026-11-17 (22:15) · Explained texting + Claude flow
- Documented in `docs/BOARDY-STUDY.md`: texts read Rocco's memory; memory fills when Claude (with Amazon's connectors + Rocco's personal URL) runs a morning check; text approvals queue for the next Claude session. Freshness limit + autopilot workaround.

---

## 2026-11-17 (22:00) · LIVE: rocco.works verified end to end
- Praveen: deployed, DNS, Supabase (setup.sql), env vars, /api/health ok:true, hackathon tracker "installed", Dodo webhook set. CRON_SECRET / TEXT_WEBHOOK_SECRET not set yet (texting not live).
- Claude (sandbox now allowed to reach rocco.works): all pages 200; tracker in <head>; /api/price live:true (reads Dodo); shared /mcp tools/list OK; personal workspace persisted in Supabase; brief → analyze (test brand "rocco-test") → apply N1 → list_changes → dashboard (link code) → calendar.ics → client report all OK on production.
- Issue: Vercel primary domain is www (rocco.works 308-redirects to www). All links/connector URLs use rocco.works → set rocco.works as primary in Vercel (redirect www → apex). POSTs to /mcp on the apex currently get a 308.
- Fixed: /api/health garbled arrows in Safari (charset + ASCII).
- Amazon API approval: no official SLA found; Ads API needs an account with ad spend and two portals (LWA security profile + Ads Partner Network console).

---

## 2026-11-17 (21:00) · Launch readiness
- Wrote `docs/E2E-TEST.md` (ordered end-to-end checklist: infra → tracker → site → memory/connector → Amazon connectors → payments → texting). Added texting/phone + STOP section to the privacy page.
- Code done; remaining = Praveen's setup (deploy, DNS, env + redeploy, setup.sql, tracker check, Dodo KYC + webhook, LoopMessage, Amazon API access) and the real-world tests that need them.

---

## 2026-11-17 (20:45) · Plan renamed "Hire Rocco"
- Dodo product renamed "Hire Rocco" (price unchanged, $99). Pricing page rebuilt as one centered card ("Hire Rocco. Pay once. I work for your team forever.", next price, hire #, 5 inclusions, button, 4 FAQs). All copy updated (chat/text paywall, terms, llms.txt, launch kit).

---

## 2026-11-17 (20:30) · Memory fix + "Hi, I'm Rocco" homepage
- Memory button failing in production: fixed likely causes in code: new Supabase `sb_secret_…` keys now sent only as `apikey` (legacy JWT keys keep Authorization); URL normalized; accepts SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY/SUPABASE_SECRET_KEY/SUPABASE_SERVICE_KEY/SUPABASE_KEY; workspace API returns a specific hint (key rejected / tables missing). New `/api/health` shows what's set and whether each table answers (no secret values). Reminder: Vercel env changes need a redeploy.
- Site simplified Boardy-style (couldn't load boardy.ai from the sandbox): minimal header (logo · How it works · Pricing · Text Rocco), one-line footer, homepage = Rocco avatar + "Hi, I'm Rocco." + one sentence + Text Rocco + 3 example texts.
- Praveen dislikes the plan name "Founding Lifetime": rename pending his pick.
- Tests 85. Build clean.

---

## 2026-11-17 (19:30) · Boardy-style homepage + Text Rocco engine
- Homepage is now one screen: "Text Rocco about your Amazon business", big Text Rocco button, iPhone iMessage demo, team positioning; long sections moved off the homepage (still on /connect, /setup, /pricing).
- Text Rocco works end to end in dry-run (no LoopMessage keys yet): link code per workspace (whole team can link phones), morning numbers (spend, sales, ACoS vs target, leak + trend, new money-burners, stock risk, wins, benchmark, fixes with "Reply YES"), approvals by text queued for the team's AI (shown first in rocco_brief), undo, wins, STOP/START, questions from memory. Webhook + daily cron + vercel.json. Supabase `phones` table (re-run setup.sql).
- Tests 82. Build clean. Verified via simulated webhook + cron on a production build.
- Next: Praveen signs up for LoopMessage ($59) → env vars + webhook (GO-LIVE §9) → real iPhone test.

---

## 2026-11-17 (18:15) · iMessage infra scoped
- LoopMessage $59 plan = messaging line only; full checklist (signup-by-text, webhook, commands, approval queue, daily cron, Supabase, email fallback, optional LLM) in `docs/BOARDY-STUDY.md`. Waiting on Praveen's signup + API credentials.

---

## 2026-11-17 (18:00) · Amazon API applications + iMessage costs
- Praveen will apply for Amazon Ads API + SP-API today; paste-ready answers and steps in `docs/AMAZON-API-APPLICATIONS.md`.
- iMessage provider costs researched (cheapest shared AI sender ~$20–39/mo; dedicated lines ~$100–289/mo). Channel decision pending.

---

## 2026-11-17 (17:45) · Boardy study
- Researched how Boardy grew (no app; phone/WhatsApp/email; every intro recruits a user; founder demos; free + $100/mo Pro). Written up in `docs/BOARDY-STUDY.md` with a plan: Boardy-style one-screen homepage + "Rocco texts you, reply to approve" now; text-only Rocco after Amazon API access. Awaiting Praveen's channel + API decisions.

---

## 2026-11-17 (11:30) · Moat + Rocco Daily
- Wrote `docs/MOAT.md`: moats = memory/proof loop, anonymized benchmarks, audience, personality. Praveen's daily-news idea → "Rocco Daily" (Leak Index from Rocco data + Amazon changes + leak of the day + one-minute fix + CTA). Flagged risk: Ads connector needs an approved Ads API app, so the no-setup upload lane must stay front and center.

---

## 2026-11-17 (17:15) · Launch kit + Supabase steps
- Praveen: found Dodo Live mode, set up TrustMRR, created a Supabase project.
- Built a launch kit: `/press` page (copy buttons + char counts for names, taglines ≤40/60/140, descriptions ≤260/500/long, tags, categories, pricing, maker comment, Show HN title/body, X bio; downloadable assets; directory checklist) from `content/launch-kit.json`, mirrored in `docs/LAUNCH-KIT.md`.
- Assets in `public/brand/`: transparent logos (240/512/1024), wordmark, 4 mascot poses, 4 screenshots (1280×800); `public/og.png` social image now set as OG/Twitter image; apple-icon added.
- `server.json` for the official MCP Registry (works.rocco/rocco → https://rocco.works/mcp).
- `supabase/setup.sql`: one paste creates memory tables + waitlist and lists them.
- Next for Praveen: run setup.sql, add SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY + DODO_API_KEY in Vercel, deploy, DNS A record, tracker check, then list on directories from /press.

---

## 2026-11-17 (16:30) · Single plan live + "max Rocco" audit
- **Pricing (approved):** one product "Rocco Founding Lifetime" (`pdt_0Ns7dcv01gDgTlIQC1O1b`, $99, license keys, unlimited brands, client reports). 4 old products archived. Ladder +$10/5 sales, cap $499: sales counted from Dodo API, price PATCHed automatically (page render + webhook `/api/dodo/webhook`), `/api/price`. Pricing page rebuilt (founder #, "goes to $X in N sales", public ladder, what you're buying); all old tier references removed (site, MCP paywall, estimator, roast, llms.txt, terms). Verified live against Dodo from the sandbox.
- **Audit vs. "max Rocco" (judgment + memory/proof + safety + time + agencies + benchmarks + autopilot):** closed the gaps:
  - Benchmarks: anonymized percentiles vs. other Rocco accounts (leak %, ACoS, conversion, TACoS), shown only with 10+ peer accounts.
  - Autopilot: read-only Claude Code cron (headless run can only use whitelisted read tools) + phone approvals note on /setup.
  - Proof that spreads: "Rocco saved me $X" wins card + X post on the dashboard (shown once there's a real win).
  - Homepage band shows live price + founder number.
- Already covered: judgment (playbook, rules), memory (change log, results, what's new), safety (approval codes, undo, ±20%), time (morning check, setup wizard), agencies (multi-brand, white-label reports).
- Still not built (post-contest): per-brand subscription, team seats, Amazon-API-backed autopilot that applies approved changes on a schedule.
- Tests 78. Build clean.
- **Praveen to do:** Vercel env `DODO_API_KEY`; Dodo webhook URL; KYC; Supabase; deploy + DNS; tracker check.

---

## 2026-11-17 (15:30) · Pricing model discussion
- Praveen proposed one lifetime plan with price rising every 5 sales. Claude agrees for the contest; proposal in `docs/PRICING-MODEL.md` ($99 start, +$10/5 sales, cap $499 → ~$49K at 180 sales). **Awaiting Praveen's OK before changing products/pricing.**

---

## 2026-11-17 (15:00) · One-stop setup for Amazon connectors
- Researched official connectors: Amazon Selling Partner (Seller Central) = https://sellingpartner-ai.amazon.com/mcp (Claude directory, by Amazon, beta, approve every action). Amazon Ads MCP = https://advertising-ai.amazon.com/mcp (EU: advertising-ai-eu, FE: advertising-ai-fe), open beta, needs an approved Ads API app via Login with Amazon (multiple sources; not yet tested in a real account).
- Built `/setup` wizard (app × region → URLs, copy buttons, Claude Code commands, .mcp.json, Cursor config, `/morning-check` command, one-click personal Rocco), `lib/connectors.ts` (+ tests), MCP `setup_check` tool, instructions telling the AI to guide setup when Amazon tools are missing. Nav CTA → "Set up in 3 min". Mobile overflow fixed. 67 tests.
- Plan differences explained to Praveen; flagged that plan limits (brands, agency-only reports) aren't enforced yet and that Holiday Pass ($99) vs Seller lifetime ($149) is a weak spread (his call).
- Dodo: products confirmed in Live mode (dashboard likely in Test mode); KYC review ~72h; add support email.

---

## 2026-11-17 (14:15) · Hackathon tracker installed
- Added the Ship or Die verify.js script (site f9fac6ee…) to `<head>` on every page; verified on the production build. After deploy, press "Check installation" in the dashboard before any traffic.

---

## 2026-11-17 (14:00) · Dodo products created
- Praveen saved a Dodo API key in the secure credential form. Claude created 4 one-time products via the Dodo API (Holiday $99 with 75-day license keys, Seller $149, Pro $299, Agency $399, all with license keys, tax category SaaS) and set their IDs as live defaults in `lib/payments.ts`. Pricing buttons are live once deployed. Live license check verified (`valid:false` for a fake key).
- Left: Dodo KYC/payouts, one real purchase + refund to test the license email, TrustMRR connection.

---

## 2026-11-17 (13:30) · Dodo payments + connector-first Rocco + pro hooks
- **Payments → Dodo** (Polar/Stripe don't onboard individuals in India). `lib/payments.ts`: static payment links per plan from `DODO_PRODUCT_*` env (pdt_ IDs), license check via Dodo's public `/licenses/validate`; Polar code removed; `docs/DODO-SETUP.md`. TrustMRR verifies Dodo revenue (rule 5 OK). Waiting on Praveen's 4 product IDs.
- **No more "download a spreadsheet"** (Praveen: pros don't). Rocco is now connector-first: the seller connects Amazon's official Ads connector (+ SP-API / other Amazon tools) next to Rocco and just asks. New `rocco_plan(job)` tool tells the AI exactly which Ads API v3 / SP-API reports and columns to pull; `analyze_report` takes connector JSON (`report_json`/`rows`), flattens nested SP-API JSON, understands camelCase API fields (campaignName, sales7d, purchases7d, campaignBudgetAmount, placementClassification…). Amazon IDs flow into proposals; `export_changes(format: "amazon_ads_api")` returns the exact change list for Amazon's connector to apply after approval (free for the top 3 per report). Exported files remain a fallback.
- **Pro hooks:** placement analyzer (P codes: raise profitable Top/Rest/Product pages, zero losers); "new since last report" (new money-burning terms, new winners, burners that stopped); `listing_gaps` (converting search-term words missing from title/bullets/backend); calendar feed `/w/<key>/calendar.ics` (follow-ups, Monday brief, BFCM dates); white-label printable client report `/w/<key>/report?brand=&by=`; web **Account Check** (`/tools/account-check`: drop up to 6 reports → Rocco Score, $ at stake, top actions).
- Site copy rewritten: hero = connect Amazon's Ads connector + Rocco → "Rocco, morning check"; jobs shown as things you say; chat demo shows Rocco orchestrating Amazon Ads + Seller Central connectors and applying approved changes; /connect has "Where Rocco gets data" instead of a download table.
- Tests: 64 passing (incl. Ads API + SP-API shaped JSON). Build clean. Browser + MCP flow verified.
- Blockers: Dodo product IDs + KYC; Supabase migration (memory); Vercel deploy + DNS A record; tracker.
- Numbers: revenue $0 · marketing cost $0.

---

## 2026-11-17 (09:55) · Payments blocker
- Polar's Stripe payout onboarding blocks Indian *individuals* from international payments (Stripe India rule). Options: Dodo Payments (individuals OK, TrustMRR-supported) now; Udyam registration → sole proprietorship as backup. Details in `docs/POLAR-SETUP.md`.

---

## 2026-11-17 (10:30) · Rocco becomes a daily AI teammate (MCP-first)
- Praveen's direction: position Rocco as a new AI who does most of the Amazon work; lead the site with the connector so a seller can add it to Claude/ChatGPT and try it immediately; Rocco tracks past actions and suggests new ones.
- **New analyzers** (auto-detected by header row, fixtures + tests): SP campaign report → budget shift (capped profitable winners +25%, losers above breakeven −20%); Business Report → traffic-but-no-conversion ASINs, buy box < 90%, TACoS (uses last ads snapshot); Restock Inventory → stockout guard (≤14 days), no-raise (≤21), overstock, dead stock; bulk file → structure audit (auto w/o negatives, duplicate keywords across campaigns, bid outliers, huge ad groups).
- **Memory** (`lib/store`, `lib/workspace.ts`, `supabase/migrations/001_rocco_memory.sql`): personal workspaces keyed by a secret token; every analysis saves a snapshot + coded proposals (N/H/B/G/S/F); approved codes become logged changes with before-metrics, undo steps and a follow-up date; newer reports automatically judge them (worked / no effect / worse / not enough data) incl. measured savings; per-brand settings (target/breakeven ACoS, click threshold, protected brand terms never negated).
- **MCP v2:** personal connector `rocco.works/mcp/<key>` with tools rocco_brief, analyze_report, apply_changes, list_changes, revert_changes, set_brand_settings, export_changes (fix list + Bulksheets rows with real IDs, incl. budgets), activate_license, workspace_link; shared `/mcp` keeps no-memory tools + create_workspace. Free = top 3 fixes per report (shown, tracked, briefed); license = everything + exports.
- **Site:** homepage now leads with the connector: "Meet Rocco, your new AI Amazon teammate", copy-URL box with Claude/ChatGPT steps and one-click personal workspace, a self-playing chat demo, 8 daily jobs, a live Playground calling the real `/mcp` on sample reports (or your own file), the memory loop, guardrails. `/connect` = full guide (tools in plain English, where to download each report). `/w/<key>` dashboard: trends, open fixes, change log with results.
- Tests: 55 passing. Build clean. Browser flow verified (playground, workspace creation, MCP apply, dashboard); no mobile horizontal scroll.
- **Blocker for memory in production:** Supabase project + migration + 2 env vars (see `docs/GO-LIVE.md` §4).
- Next: deploy; real-world report variants (Sponsored Brands/Display, EU marketplaces); MCP directory listings; OG images; BFCM Post-Mortem.
- Numbers: revenue $0 · marketing cost $0.

---

## 2026-11-17 (08:15) · DNS
- Praveen shared GoDaddy DNS: www CNAME to Vercel already set. Only change left: apex `A @` from Parked → 76.76.21.21 (or Vercel's shown IP); forwarding off. Email DNS (MX/SPF/DKIM) later with the mailbox. Logged in `docs/GO-LIVE.md`.

---

## 2026-11-17 (08:00) · Polar checkout live
- Praveen gave the org ID and saved a Polar token in the secure credential form (never in chat). Claude, via the API: verified 4 one-time products and prices; created 2 License Key benefits (lifetime `ROCCO-…`, Holiday Pass `ROCCOHP-…`) and attached them (the products had none, so buyers would have got no key); created 4 checkout links with success URL `/thanks`.
- Code: checkout links + org ID as defaults; Holiday Pass keys rejected after Jan 31, 2027 (by benefit ID); new `/thanks` page; 5 license tests (41 total passing).
- Next for Praveen: payouts, a test purchase with a 100% code, TrustMRR connection, Vercel deploy + tracker.

---

## 2026-11-17 (07:30) · Mascot, cooler site, aha moments, MCP connector, surge plan, 10 guides
- **Rocco mascot v2** (`components/Rocco.tsx`): original flat-cartoon raccoon in a green hoodie, 4 poses (hero/magnifier, judge, party/coins, wave), pure SVG. New favicon. Public "Meet Rocco" page `/rocco`.
- **Site redesign:** Bricolage Grotesque + Inter, sticky glass header, animated hero (bobbing Rocco, typing roast bubble, live Black Friday countdown), CTA band, quote wall, dark mode.
- **Aha moments:** (1) homepage Leak Estimator: slide spend + waste % → $/year, $/day, "Rocco Pro pays for itself in N days"; (2) self-playing Live Roast Demo stamping CUT/HARVEST/BID DOWN on search terms while the leak counter climbs; (3) roast result: grade stamp, count-up yearly leak, payback days, ACoS now → after bars (sample: 30% → 21%), "Rocco ate these" chips.
- **Brain MCP v1** at `/mcp` (Streamable HTTP, stateless, no auth): `roast_ads_report` (free summary; full fixes with license key), `amazon_ads_playbook` (judgment rules + how to work beside Amazon's Ads MCP), `bfcm_surge_plan`, `breakeven_acos`, `coupon_profit`. Tested with JSON-RPC calls. Setup page `/connect`.
- **BFCM Surge Plan** tool (`/tools/bfcm-surge-plan`): Nov 19 – Dec 2 budget/bid/placement schedule, careful/normal/bold, CSV download, rules.
- **10 SEO/AEO guides** at `/guides/*` with Article + FAQ JSON-LD, inline tool CTAs; in sitemap and llms.txt.
- **Day-1 X posts:** `docs/X-DAY1.md` (15 Rocco + 5 Praveen + reply hooks, UTM'd).
- Tests: 36 passing. Build clean (31 pages). Browser check: no console errors, no horizontal scroll on mobile.
- **Waiting on Praveen:** Polar org ID + 4 checkout links (products with License Keys benefit), then Vercel deploy + tracker (see `docs/GO-LIVE.md`).
- Next (Claude): deploy support once Vercel is connected; OG share images; BFCM Post-Mortem tool (needed by Nov 30); list Rocco on MCP directories (official registry, Smithery, Glama, mcp.so) after deploy.
- Numbers: revenue $0 · marketing cost $0.

---

## 2026-11-17 (05:30) · EXECUTION START: rocco.works v1 built
- Praveen bought **rocco.works**. Built the site + first tools (Next.js 16, TypeScript). Build passes, 25 unit tests pass, browser end-to-end check passes (sample + real upload, mobile has no horizontal scroll, no console errors).
- **Shipped (code):**
  - **Ad Roast** (`/tools/ad-roast`): upload SP search term report (.xlsx/.csv) → Leak Score A–F, $/month leaking, top 3 leaks in Rocco's voice, best term, share card PNG + X/LinkedIn share. Locked: every negative, harvest and bid fix, fix-list CSV, and an upload-ready Bulksheets 2.0 file (needs the seller's bulk export for IDs). Runs 100% in the browser.
  - Rules engine `lib/rules/` (negatives, junk-intent, harvest, bid formula ±20% cap, leak math, coupon math, breakeven ACoS) + parsers `lib/parsers/` (search term report with header detection, bulk export) + fixtures.
  - **Coupon Profit Calculator** and **Breakeven ACoS Calculator** (free SEO bait).
  - Landing page, tools index, pricing (Holiday $99 / Seller $149 / Pro $299 / Agency $399, price steps Nov 27 / Dec 1 / Dec 16), privacy, terms, refunds (7-day draft), waitlist API (Supabase), license unlock API (Polar), sitemap, robots, llms.txt, JSON-LD + FAQ on every tool page, tracker slot.
- **Praveen to do (blocking launch):** see `docs/GO-LIVE.md` — Vercel deploy + DNS, Polar products + license keys, Supabase table, TrustMRR tracker snippet, human@rocco.works inbox, X @roccoworks. Approve: 7-day refund policy, postal address for emails.
- **Next (Claude):** Brain MCP v1 (roast + fixes tools for Claude/ChatGPT), BFCM Surge Plan, first 10 SEO/AEO pages, Day-1 X posts from the hook bank, anonymized Leak Index counter.
- Known limits: paywall is client-side (fine for v1, sellers won't dig into JS); no .xls support; Sponsored Brands/Display reports not parsed yet.
- Numbers: revenue $0 · marketing cost $0 (domain is not a marketing cost).

---

## 2026-11-17 (05:05) · Polar setup guide
- Wrote `docs/POLAR-SETUP.md`: 4 one-time products (Holiday Pass $99, Seller $149, Pro $299, Agency $399), sandbox test, India payouts via Stripe Connect Express, checkout links, discounts, webhook, TrustMRR.

---

## 2026-11-17 (04:20) · Domain options
- raccly.ai (expensive, 2-yr), rackyy.com (cheap but spelling/slang issues), **rocco.works recommended** (keeps Rocco, built-in tagline). Waiting on purchase.

---

## 2026-11-17 (04:10) · Rocco domains taken
- All askrocco/heyrocco/etc. taken. Added a new shortlist (raccoon renamed, otter, owl, coined brands) to `docs/LAUNCH-SETUP.md` §1b for a bulk checker. Chrome extension not connected, so Praveen checks.

---

## 2026-11-17 (04:05) · Mascot approved, launch setup planned
- Praveen approved raccoon "Rocco" and planning email + leads. Wrote `docs/LAUNCH-SETUP.md`: domain shortlist (askrocco.com first), Smartlead + pre-warmed mailboxes (~$200 first month), SmartScout + Apollo for leads (skip scraped Amazon lists), CAN-SPAM rules.
- Blocker: Claude can't check domain availability from the workspace; Praveen to check on a registrar (or open Chrome so Claude can).

---

## 2026-11-17 (03:50) · Plan v2 rewritten
- `docs/AMAZON-BRAIN-PLAN.md` rewritten: $50K math (~220 sales, ~5,500 roasts, ~55K visitors), two lanes vs Amazon's Ads MCP (needs API credentials), raccoon mascot "Rocco", tool shelf, 12 distribution engines (SEO/AEO content engine, Roast Wall, free Claude skill, directories, white-label, affiliates…), X vs LinkedIn, cold email plan, Claude/Grok/Praveen roles, hook-testing loop, calendar.
- Waiting on Praveen: approve mascot/name, approve buying email domains + lead list.

---

## 2026-11-17 (03:40) · Urgency engine + channel playbooks
- Added section 10 to `docs/AMAZON-BRAIN-PLAN.md`: real BFCM calendar (BF week Nov 19–30, post-mortem Dec 1–3), 7-tool shelf (free lead magnet + paid unlock each), $99 Holiday Pass, price steps on Nov 27 / Dec 1 / Dec 16, separate X and LinkedIn playbooks, SEO/AEO.
- Guardrails: tools generate plans/bulk sheets, we never set up inside seller accounts (no services); only real profiles (no sock puppets).

---

## 2026-11-17 (03:30) · DECISION: build Amazon Brain MCP + mascot
- Wrote `docs/AMAZON-BRAIN-PLAN.md`: 70 sales × ~$220 = $15K → ~1,750 free roasts → ~17,500 visitors (~700/day). Buyer #1 = Amazon freelancers/VAs/small agencies. Viral loop = "Roast my Amazon account" shareable cards. Founding lifetime $149/$299/$399.
- Next: pick mascot + name + domain, set up Polar/Razorpay/TrustMRR, landing page.

---

## 2026-11-17 (02:55) · Praveen's notes added to idea bank
- Added P (Builder Pulse widgets, refined; AI-limit trackers crowded, open angle = phone widget + live profit + attention alerts, ~3%), Q (1,000 personal apps), R (Living story → Inkstreak feature), S (₹3,000 cohort: not eligible) and the book "Puer Who Got Enlightened" (personal, not eligible).

---

## 2026-11-17 (02:45) · Homebuyer Case Builder killed for the contest
- Wrote `docs/KILL-MEMO-HOMEBUYER.md`. Only ~1,500–2,000 RERA complaints filed per month nationwide; $15K needs ~250 buyers = 12–15% of all filers. Lawyers win on trust. Killed for the contest (OK as a slow side business).
- Pay-once tools were assessed earlier (ideas N and O in `100k-hackathon-ideas.md`, 1–2% odds). Sharp version = pay-once alternative to one specific hated subscription.

---

## 2026-11-17 (02:40) · Higgsfield idea
- Wrote `docs/HIGGSFIELD.md`. Kill a Higgsfield wrapper product (Higgsfield's own Ads 2.0 / UGC Factory cover it; $1B ARR). Keep Higgsfield as our AI-UGC ad engine for whatever we sell.

---

## 2026-11-17 (02:35) · Kill memo: "TrustMRR but for ads"
- Wrote `docs/KILL-MEMO-ADS-TRUSTMRR.md`. Killed: Meta Ad Library API has no commercial ads outside EU/UK and no spend/results data; ad-spy tools crowded; verified-results leaderboards exist; cold start.
- Parked mutation: verified "ad spend managed" profiles for media buyers (3–4% / <1%).

---

## 2026-11-17 (02:45) · Jobs-to-automate scan
- Wrote `docs/JOBS-TO-AUTOMATE.md`: 2026 job-market data, 8 automatable roles scored on reach / convert / market / competition.
- Result: the most automatable roles (receptionist, telecaller, support, SDR) are red oceans of "AI employee" startups. Useful idea: job posts as buying signals + a free "Hire or AI?" job-description tool (5–7% / 1%).
- Confirms the consumer "AI paralegal" lane (RERA Homebuyer Case Builder) as best fit. **Awaiting Praveen's choice.**

---

## 2026-11-17 (02:30) · Back to drawing board: high-ticket real problems (≤$400)
- Wrote `docs/HIGH-TICKET-SCAN.md`. Crowded: US EB-2 NIW DIY tools, India GST/IT notice reply AI, US insurance-denial appeals (free tools).
- Open-ish: **Homebuyer Case Builder** (India RERA / Consumer Commission self-filing; ₹4,999–9,999 + ₹39,999–49,999 association plan; 10% / 2%). Runner-up: Insurance Ombudsman "Claim Fighter".
- Status: **awaiting Praveen's reaction.**

---

## 2026-11-17 (02:25) · Ad budget is only ₹10–20K
- Constraint: ₹10–20K to start, recycle if profitable. Logged in `docs/MY-PICK.md`.
- Consequence: US paid ads can't be the main engine; organic reels must drive sales; ads only boost proven posts in India.
- Best fit: **Shaadi Party Kit** and **desi personalized songs** (one shared song + video engine). Honest expectation: ₹2–5 lakh is a good outcome; contest-winning needs an organic hit.

---

## 2026-11-17 (02:20) · Ad Library check: "custom song" 12K ads, "song gift" 19K ads
- Interpretation logged in `docs/SONG-GIFT-COMPETITORS.md`: counts are inflated by keyword matching but confirm a busy, expensive auction. Generic entry = too crowded; test only a niche.
- Proposed niche: **Indian diaspora (US/UK/CA/AU) Bollywood/Punjabi personalized song gifts** in USD.
- Next: Praveen checks US ads for Hindi/Bollywood/Punjabi custom-song advertisers.

---

## 2026-11-17 (02:15) · Song gift competitors to check in ad libraries
- Wrote `docs/SONG-GIFT-COMPETITORS.md`: ~25 AI song-gift brands (Songoven, ForeverSongs, TunedForYou, GiftSong, SongGifty, Songilingy, Popgift, Cantoro, etc.), human benchmarks (Songfinch, Songlorious), India players, and how to check ads (Meta Ad Library, TikTok Creative Center, Google Ads Transparency) plus what to note.
- Next: Praveen reviews running ads, then decides go / no-go.

---

## 2026-11-17 (02:10) · No Amazon network → consumer + paid ads
- Praveen: no real Amazon network, so warm B2B is out; he has Meta consumer-ads experience and is split between viral consumer and SaaS.
- Key insight logged in `docs/MY-PICK.md`: because AI costs don't count toward contest profit, **any ROAS above ~1.1 adds contest profit**, so he can outbid established competitors in a proven ad-driven category.
- New pick: **personalized AI song gift for Christmas (USD, Polar)** scaled with Meta ads; backup **Shaadi Party Kit** with Meta "newly engaged" targeting. X ads not recommended.
- Status: **awaiting Praveen's go-ahead.**

---

## 2026-11-17 (02:05) · "If you had to win, what would you build?"
- Claude's pick, written in `docs/MY-PICK.md`: a single Amazon ad-waste + Sponsored Prompts audit tool, sold as capped Founding Lifetime seats ($299 / $799) to Praveen's warm network + LinkedIn + agencies. Reason: profit beats virality; ~50 high-ticket buyers is more reachable than ~3,000 consumer purchases; uses his only real unfair advantage.
- Decision test for Praveen: list Amazon contacts who'd reply personally. **30+ → this; under 15 → Shaadi Party Kit.**
- Status: **awaiting Praveen's decision.**

---

## 2026-11-17 (02:00) · Kill all → explosive new ideas
- Praveen asked to kill all previous ideas and find new viral, contest-winning ones. Wrote `docs/EXPLOSIVE-IDEAS.md`.
- Finding: every tested "explosive" concept already exists (pixel walls, king-of-the-hill billboards, AI wedding songs, wedding quiz games, AI office-party game shows). **The hackathon already has an official leaderboard** (3,492 builders at launch).
- Two plays proposed: **A. Shaadi Party Kit** (live sangeet game + personalized song + invite/thank-you video, ₹2,999–4,999; 12% / 3%) and **B. Hackathon Launchpad + Throne** (entrant directory + paid boosts + escalating top spot; 9% / 2%).
- Status: **awaiting Praveen's pick. No build yet.**

---

## 2026-11-17 (01:40) · How many weddings until Dec 16?
- Added a market timing section to `docs/KILL-MEMO-TREND-STUDIO.md`. 2026 window has only ~11 muhurat dates (Nov 21, 24, 25, 26 + 7 in Dec, last Dec 12; none Dec 13–Jan 14). Estimate ≈ 30–35 lakh weddings (my estimate from CAIT 2023–24 per-date ratios; no 2026 CAIT figure found).
- Key insight: invites for this window are mostly already sent; sell sangeet/countdown/thank-you videos now, and **save-the-dates/invites for the Jan–Mar 2027 season, which get made in December**.

---

## 2026-11-17 (01:35) · Kill + fix: Desi AI Trend Studio
- Wrote `docs/KILL-MEMO-TREND-STUDIO.md`. 8 kill points: the trends are free in Gemini; video API cost; India's Feb 2026 deepfake/SGI rules (labels, metadata, 2–3h takedowns); trends die in days; low ticket needs ~500 paid videos/day; payment friction; watermarks get cropped; model policies on real faces.
- Fix: **AI Shaadi & Occasion Studio**: consent-based occasion videos (weddings, birthdays, anniversaries, New Year), Shaadi packs ₹1,999–4,999, free tier image-only, mandatory AI labels + metadata, and the wedding-invite forwarding loop (hundreds of guests per invite).
- Updated `docs/ODDS-RANKING.md`: fixed version 12% / 3%; original killed (~5%).
- Status: **awaiting Praveen's pick.**

---

## 2026-11-17 (01:25) · All ideas ranked by honest odds
- Wrote `docs/ODDS-RANKING.md`: 17 eligible ideas ranked by P($15K+) and P(#1). Top: (1) Desi AI Trend Studio 10% / 3%, (2) Amazon "small & warm" lifetime seats 10% / 1.5%, (3) AI Shelf 7% / 1.5%.
- Key message: no idea beats ~1 in 10 for $15K; distribution matters most; decide today and ship something payable within 72 hours.
- Status: **awaiting Praveen's pick.**

---

## 2026-11-17 (01:20) · "Phone app audit → pay-once alternatives" idea
- Praveen asked: check all apps on your phone and suggest freer / one-time-fee alternatives. Added as idea **O** in `100k-hackathon-ideas.md`. Already partly built by AI subscription trackers (Subscription Track AI, Trap Scanner, Rocket Money, Bobby, Finny); low-ticket; iOS/Android can't read installed apps (screenshots needed). Possible India/UPI-AutoPay + viral savings-card angle.
- Status unchanged: **no build decision yet.**

---

## 2026-11-17 (01:15) · "Free daily apps, no ads, no subscriptions" idea
- Praveen asked about free consumer apps in every field with no ads or subscriptions. Assessed and added as idea **N** in `100k-hackathon-ideas.md`: free can't win a profit contest; pay-once is the viable form; broad utility suites are commoditized; only sharp if focused on replacing one specific hated subscription.
- Status unchanged: **ON HOLD. No build decision yet.**

---

## 2026-11-17 (01:10) · Hunt for Amazon gaps outside the connectors
- Praveen chose option 3 (find an Amazon problem the existing connectors don't cover). Researched and wrote `docs/AMAZON-GAPS.md`.
- Best gap: **Amazon-only brands invisible in ChatGPT/Perplexity shopping** (Amazon blocked AI crawlers in Nov 2025) → possible "AI Shelf" product + Brand Referral Bonus angle. Partial competitors: Rithum, Ranketta, Lapis, Nembol.
- CPSC eFiling and tariffs/HTS: real pains but already served (Comply PRO+, SupplyScope, CPCReady, CertPrepy; Avalara, Zonos, etc.).
- Status unchanged: **ON HOLD. Do not build** until Praveen decides.
- Praveen asked: update repo files after every discussion (standing instruction).

---

## 2026-11-17 · Kill review + pivot exploration (Claude, claude.ai)
**What happened**
- Re-read all repo files and argued against the Amazon "AI Junior Account Manager" PRD v2. Wrote `docs/KILL-MEMO.md` (8 kill points; odds of $15K+ profit under 10%).
- Explored a pivot: hosted MCP "Amazon PPC brain" for Claude/ChatGPT + MCP Apps in-chat widgets + content hub + weekly "Rufus Ads Index" + LinkedIn founder funnel + persona mascot + OAuth/plan-gated billing with capped lifetime deals.
- Research found the MCP pivot is already crowded (DataDoe, PPC Prophet/ppcgpt, Agent Central, Helium 10 MCP, Teikametrics, Pacvue, Seller Labs, Coupler, Laurence, Adbrew, WisePPC, Amazon official).
- Earlier the same day: competitor map (`docs/COMPETITORS.md`), Rufus renamed Alexa for Shopping (May 13, 2026), cold email warmup explained, domain keyword advice (brand > keyword; put "Amazon" in URLs/titles, not the domain).

**Status:** Amazon direction **ON HOLD. Do not build.** Praveen will decide between: (1) distribution play, (2) another idea from the idea bank, (3) a non-PPC Amazon gap.

**Next steps:** wait for Praveen's decision. If he returns, start from the options at the end of `docs/KILL-MEMO.md`.

**Numbers:** revenue $0 · marketing costs $0 · emails sent 0 · nothing purchased (domains, lead DB, inboxes all still pending)

---

## 2026-11-16 · Planning session (Claude, claude.ai)
**What happened**
- Read the hackathon rules (summary page; the full rules page couldn't be fetched). Key points: profit-scored; refunds, fees and paid marketing deducted; AI/hosting/software not deducted; annual plans count in full; Razorpay supported; courses, agencies and services not allowed; solo only.
- Explored many ideas (see `100k-hackathon-ideas.md`). Parked Wrapped (another person is doing it; crowded). Dropped courses (not eligible).
- Researched pain points for Amazon sellers, Shopify owners, indie hackers and vibe coders, plus Amazon account manager job demand and agency vs in-house economics.
- **Chose:** AI Junior Account Manager for Amazon brands. Wrote the PRD v2 with an Ads pillar (incl. Rufus Sponsored Prompts auditor and AI Ads Copilot), a Listings/Rufus pillar, an Account health/profit pillar, plus an outbound email engine and a deep SEO/AEO plan.
- Domain check (not purchased): sellermedic.com, adleak.com and listingdoc.com are taken. sellermedic.net and adleak.net were available at $19.

**Decisions:** see `docs/DECISIONS.md`.

**Next steps (Nov 16–17)**
- [ ] Pick the brand name; buy the main domain + 2–3 sending domains (Cloudflare/Porkbun/Namecheap)
- [ ] Set up inboxes, SPF/DKIM/DMARC, start warmup immediately
- [ ] Razorpay (individual, PAN) + Polar; connect TrustMRR; install the hackathon tracker
- [ ] Choose and buy the lead database; verify emails; log the cost
- [ ] Scaffold Next.js app per `CLAUDE.md`; build A1 Ad Waste Finder first
- [ ] Apply for an Amazon Ads API developer app under the new business

**Blockers / open questions**
- Is the lead DB / sending tool counted as "paid marketing"? Check the full rules.
- Brand name not chosen yet.

**Numbers:** revenue $0 · marketing costs $0 · emails sent 0
