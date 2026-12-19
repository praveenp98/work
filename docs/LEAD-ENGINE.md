# Lead engine: Amazon sellers showing intent today → Smartlead drafts (Dec 16, 2026)

**What it does:** every day, find Amazon sellers who show a buying signal *right now*, find the person who decides, score them, and load them into Smartlead as **DRAFT** campaigns with a personal first line. **Praveen approves before anything sends.** No big generic list.

Code: `lib/outbound/engine.ts` (pure: dedupe, suppression, scoring, offer, first line, copy; tested in `engine.test.ts`, which also checks every price in the copy against `lib/pricing.ts`, `lib/tier.ts`, `lib/makeover.ts`, `lib/guarantee.ts`, `lib/partners.ts`). Scripts: `scripts/leads/monid.mjs` (Monid client, refuses paid endpoints), `enrich.mjs` (company → person + email), `build.mjs` (rank → report + Smartlead rows). Lead data (names, emails) lives in `data/leads/` (gitignored), never in git.

## 1. Signals, in order, and where each comes from

| # | Signal | Points (before recency) | Source today | Cost |
|---|---|---|---|---|
| 1 | **Hiring** an Amazon PPC manager / specialist / account manager / Director of Amazon. They're about to pay a person $4–6K a month. | 45 | Supabase `hiring_leads` (already running daily outside this repo: job boards searched for "amazon ppc manager", "amazon account manager seller central", "amazon marketplace manager"…, every post reviewed: `tracker_status = 'added'`, `type_guess` brand / agency). 55 US brands + 41 US agencies with posts in the last ~4 weeks on Dec 16. | already paid for by that job (about 4 credits a run); $0 extra |
| 2 | **Engaging on LinkedIn** with Amazon PPC tool or agency content (Dr. PPC's launch, Helium 10, Pacvue, Perpetua, Teikametrics) or posting complaints about ACoS, agencies or A+ pages | 30 | Gojiberry (LinkedIn intent signals). **Blocked:** the Gojiberry MCP answers 401 Unauthorized to every call, so its key needs reconnecting. Fallback: Monid's LinkedIn post-comment tools (paid, ~$0.0006–0.003 a call, not used). | Gojiberry Pro $99/mo (search free, reveal 0.5 credit, email 1 credit) |
| 3 | **Shopify DTC brand that also sells on Amazon**: Buy with Prime / Amazon MCF apps on the store | 20 | StoreRadar MCP: apps WebBee Amazon MCF, Amazon MCF and Buy with Prime, ByteStand, M2E, Shipr, SnapSync, CedCommerce… → 30 live stores (about 10 US), with real domains. `apps_added` shows when the app was first seen (5 added in the last 6 weeks). | $0 on the current account |
| 4 | **Recent job change** into Head of E-commerce / Amazon at a brand | 25 | Gojiberry `hasRecentlyChangedJob` (blocked, see #2). Monid's free LinkedIn enrich returns job start dates, so it can confirm a change on a person already found. | $0 (confirm only) |

**People + emails (changed Dec 17):** Smartlead Smart Prospect first: Praveen's $159 plan has 30,000 credits (26,165 left on Dec 17, expiring soon), so it is the main email source. `sp_search_contacts` (free: decision makers by company domain, with a deliverability score) → `sp_find_emails` (1 credit per new email; dry-run first; 10 people looked up on Dec 17 gave 6 emails for 1 credit). Keep only `Valid` emails at full score; `Catch_All` domains count as found-unverified. Monid's free tools are the fallback for people Smart Prospect doesn't know.

**Monid fallback:** Monid (`api.monid.ai`, key saved on this environment). Free endpoints only: `sft /free/linkedin/search` (people by company + title, 30 a day) and `sft /free/people/enrich` (work email from a LinkedIn link, 30 a day; 300 a day across all free tools). That caps the engine at about **25–30 new people a day** for free, which is the right size anyway (about 1 hour of Praveen's review).

Not used, on purpose: scraped Amazon seller lists (hard rule 6, e.g. Monid's "Find Amazon Sellers (EU)" Apify actor), bought generic lists, any EU/UK person (no written GDPR basis yet).

## 2. Score (0–100), `score()` in the engine

- Each signal's points × **recency**: ≤7 days 1.0, ≤21 days 0.85, ≤45 days 0.6, ≤90 days 0.35, older 0.1, date unknown 0.5.
- Best signal counts in full; every other kind of signal adds at half weight (stacked signals = stronger).
- **Role fit:** founder / owner / CEO / president +15; head / VP / director / chief +12; e-commerce or Amazon manager +8; other manager +4.
- **Email:** verified +10, found but unverified +4. No email = held (not sendable).
- US +5. More than 1,000 staff −25 (enterprises buy through procurement).
- **Held, whatever the score:** suppressed (below), country not US/CA, no email.

## 3. Offer per signal (`pickOffer()`), and the copy

| Signal | Offer | Link (every link: `utm_source=coldemail&utm_medium=email&utm_campaign=<offer>_<date>&utm_content=<signal>`) |
|---|---|---|
| Hiring an ads / account / marketplace role | **Hire Rocco instead:** $279/mo or $2,790/yr, 14-day money-back guarantee, free read-only first look | rocco.works/pricing |
| Hiring a listing / catalog / content role; A+ or listing complaints; Shopify brand with an Amazon app and nothing else | **A+ skill in Claude:** $19 per listing, the first listing's images free to preview | rocco.works/aplus-skill |
| Agencies (hiring or engaging) | **Rocco Agency** from $149 per account a month billed yearly ($179 monthly), from 10 accounts; or the partner program, 20% of every payment for as long as the client stays | rocco.works/agency |

**Copy v2 (Dec 17, in all three drafts).** Praveen: the v1-style emails (Nov 28 "Track A": "your ads pay for searches that never sold", upload a report) went to 188 people and got 7 replies; inboxes are fine (mail-tester clean), so the offer was the problem. v2 leads with something free they can see: **one listing redone by Rocco**. Four emails, plain text, the follow-ups thread as replies:

| # | Day | What it says | Link |
|---|---|---|---|
| 1 | 0 | Their signal (first line) → "reply with one product link and I'll send you back, free: 3 titles aimed at the searches shoppers type, 5 bullets + backend terms, listing images and a full A+ page (up to 10 images) from your own photos, on one page you can share and comment on; nothing touches your Amazon account". Hire: "whoever you hire will spend their first weeks rewriting listings and checking ads". Agency: "one of your clients' products". | none (reply to get it) |
| 2 | +2 | The rest of Rocco: the morning list of what to fix, approve, it makes the change in Amazon, logs it, undo. Click-through demo account, no sign-up, or the 2-minute tour. Offer still stands. | /demo |
| 3 | +3 | Hire: $4–6K a person vs $279/mo or $2,790/yr, 14-day guarantee, 10 listing makeovers included, free read-only look first, "new, no customer results yet". A+: the A+ skill in Claude, first listing free to preview, $19 when published. Agency: one login for every client, $149/$179 per account from 10, partner 20%. | /pricing, /aplus-skill, /agency |
| 4 | +5 | "I'll leave it here; reply with a product link any time." | none |

Footer on every email: Veen, Rocco (rocco.works), the business address used in the Nov 28 campaign, "Not affiliated with Amazon", reply "no" to opt out. The source is `sequence()` in `lib/outbound/engine.ts` (tests: 4 steps, email 1 has no link, at most one link each, UTM on every link, opt-out + address on every email, prices match the code).

**When someone replies with a product link (within 24 hours):** in Praveen's workspace, Image studio → "Any Amazon product link" → paste it → "✨ Write it for me" (3 titles, 5 bullets, search terms) → plan the images (listing + A+) → Make all → "Get a review link" (`/review/<ws>/<key>`, noindex, comments on every part). Reply with that link and one line: "Here it is. Change anything you like in the comments. If you want Rocco to keep doing this (and the daily ad work) on your account, the free read-only look is at rocco.works." Nothing goes onto their Amazon listing; it's a preview made by the software, the same thing a paid user gets (hard rule 2: no service). Image generation and Claude are API costs, not marketing costs (hard rule 3).

**Claims check (Dec 16):** $279 / $2,790 / 14 days (`lib/pricing.ts`, `lib/guarantee.ts`); $19, 1 free preview (`lib/makeover.ts`); Agency 10+ band $149 / $179, min 10 (`lib/tier.ts`); partner 20% recurring (`lib/partners.ts`, docs/PARTNERSHIPS.md); "lists what to fix every morning, you approve, it makes the change in Amazon, logs it, undo" (STATUS Dec 8–9, `lib/today.ts`, `lib/make-approved.ts`); A+ flow plan → images from your product photos → see in chat → publish after yes → Amazon review → undo (STATUS Dec 14, `lib/mcp/aplusTools.ts`); brand page link in the note (Dec 14, `lib/brand-site.ts`). Not claimed: results, savings numbers, customer counts.

## 4. Suppression (`suppressedBy()`)

Never emailed, checked on every run:
- Built in: Amazon's own domains; competitors and their agencies (Helium 10, Pacvue, Perpetua, Teikametrics, Dr. PPC / Full Circle, Jungle Scout, SellerApp, Ad Badger, Scale Insights, Intentwise, Skai, Quartile, Sellics, Trellis, ZonGuru, DataHawk, Carbon6, My Amazon Guy, Marketplace Ad Pros, DataDoe); hard rule 1 names and domain (ShelfPilot, FBAmz, fb-amz.com).
- `data/leads/suppression.json` (gitignored): unsubscribes and bounces, everyone in an existing Rocco workspace or on the waitlist / lead magnets (Supabase `workspaces`, `waitlist`, `marketing_leads`), Habit Nest, and **Praveen's agency (name and domain still to add: Praveen, tell me which)**.
- Smartlead's own global block list and unsubscribe list stay on (leads are added without the ignore flags).
- Anyone already in another Rocco Smartlead campaign (e.g. the 6 agencies in "Rocco Agency - hiring signal", Dec 5) is skipped when loading.

## 5. The daily run (about 20 minutes of Claude, 30–60 minutes of Praveen)

1. **Signals** (Claude, with the MCP tools): read yesterday's `hiring_leads` rows (`tracker_status='added'`, US/CA, posted in the last 21 days); StoreRadar `search_stores` with the Amazon app ids and `app_added_within: 30`; Gojiberry intent signals once its key works. Write `data/leads/targets-<date>.json`.
2. **People:** `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node --experimental-strip-types scripts/leads/enrich.mjs data/leads/targets-<date>.json` → `leads-<date>.json` (free Monid only; stops cleanly at the daily limit; cached 7 days). In a Claude cloud session Node's fetch needs `NODE_USE_ENV_PROXY=1` to reach Monid through the proxy; elsewhere set `MONID_API_KEY`.
3. **Rank:** `node --experimental-strip-types scripts/leads/build.mjs data/leads/leads-<date>.json` → `report-<date>.md` (all leads, score, why, first line, why held) + `smartlead-<date>.json` (sendable rows per offer).
4. **Drafts:** add the rows to the three DRAFT campaigns in Smartlead (`add_leads_to_campaign`, first_line etc. in custom fields). No mailboxes, no schedule, no START.
5. **Praveen reviews** the report, deletes anyone he doesn't want, fixes any first line, then (only then) attaches mailboxes, sets the schedule and starts.
6. Log: sends, replies, costs in docs/PROGRESS.md and `marketing_costs`.

## 5b. Smartlead drafts (created Dec 16)

| Campaign | id | Status |
|---|---|---|
| Rocco 2026-12-16 HIRE - hiring an Amazon role | 4859104 | DRAFTED: copy v2 (4 emails), 6 leads; no mailboxes, no schedule |
| Rocco 2026-12-16 APLUS - Shopify + Amazon / listing roles | 4859105 | DRAFTED: copy v2, 2 leads; same |
| Rocco 2026-12-16 AGENCY - agencies hiring Amazon roles | 4859106 | DRAFTED: copy v2, 1 lead; same |

Already in the account from an earlier session (left untouched): "Rocco Agency - hiring signal (DRAFT, awaiting Veen's approval)" (4770480, 6 agency leads, no mailboxes). Its leads are skipped by the new drafts.

To launch one (Praveen only): attach Rocco-owned mailboxes, set the schedule (US business hours, Mon–Fri), keep tracking off (plain text), then START.

## 5c. LinkedIn "posting about a problem" (Traxy-style), done ourselves for $0

**What Traxy does** (traxy.ai, $79–149/mo Pro per G2 / Toolradar, Scale $299–1,099): watches LinkedIn for people who engage with or post about a topic (comments weigh more than likes, repeat engagers flagged), plus hiring / funding / expansion signals, and tells you when to reach out.

**Does Sales Navigator do it?** Partly. Sales Navigator (Core, about $99/mo) has lead filters for *Changed jobs in the last 90 days* (our signal 4) and *Posted on LinkedIn in the last 30 days* (a person who is active, not what they posted about), keyword search on profiles, saved searches with alerts, and, on Advanced plans, buyer intent for *your* company. It **cannot search the text of posts** for "ACoS", "fired our agency" or "A+ content". So it covers signal 4 and makes signal 2 easier, but not "posting about the problem".

**What covers the post text for free:** LinkedIn's own search. Search → Posts → sort by *Latest* → *Past 24 hours*, with saved queries such as:
- `"ACoS" Amazon` · `"Amazon PPC" agency` · `"Amazon agency" fired OR switching` · `"A+ content" Amazon` · `"Dr. PPC"` · `"Helium 10" Adtomic` · `"hiring" "Amazon PPC"`
- and the comments under Dr. PPC, Helium 10, Pacvue, Perpetua and Teikametrics posts.

**Daily routine (15 minutes, no tool, no LinkedIn automation):**
1. Praveen runs the saved searches in his own LinkedIn (no scraping: LinkedIn bans automated collection and restricts accounts that do it).
2. For each real seller post: comment first with something useful (that *is* the outreach; Traxy's "know when to reach out" is just "within a day of the post"). Then paste the poster's name, company and post link into `data/leads/linkedin-<date>.txt`.
3. Claude turns that file into `engaged` evidence (signal 2, 30 points, `facts.topic` = what they posted about), finds the email with Smart Prospect (free search by name + company, then 1 credit), scores it, and the post becomes the first line ("Saw your post about ACoS creeping up after Q4 (Dec 16)").
4. Sends stay drafts until Praveen approves, as always.

**If we ever pay:** Gojiberry (already connected, key needs fixing) does competitor-post engagers and job changes inside the same MCP; Monid's LinkedIn post search costs about $0.0012–0.002 a search (10 searches a day ≈ $0.60 a month). Neither is needed to start.

**Explee note:** the Amazon France lead came from Explee running a campaign from its own mailboxes. This engine plus Smartlead does the same job on our own mailboxes and our own data, with nothing extra to pay.

## 5d. Use up the Smartlead credits yourself (Dec 19)

Praveen will pull the list himself in Smartlead's Smart Prospect (StoreRadar dropped: only a few hundred proven Amazon sellers). About 26,165 credits left, 1 credit per revealed contact. Smart Prospect has no "sells on Amazon" filter and its revenue filter is total company revenue, so "$1M+ Amazon seller" is approximated:

1. **Smart Prospect → Find leads.** Location: United States, Canada.
2. **Company:** industries Retail, Consumer Goods / Consumer Products, E-commerce, Health & Beauty / Cosmetics, Food & Beverage, Sporting Goods, Home & Furniture, Pet, Toys, Apparel. Revenue $1–10M, $10–50M, $50–100M. Headcount 2 to 1,000.
3. **Keywords (company):** "Amazon", "Amazon seller", "FBA", "Seller Central", "marketplace". Run one saved search with keywords (best fit) and one without (volume).
4. **People:** job titles Founder, Co-Founder, Owner, CEO, President, Head of E-commerce, Director of E-commerce, VP E-commerce, Amazon Manager, Marketplace Manager; levels Owner / C-level / VP / Director. Tick "one per company" if offered; exclude agencies and software companies (exclude titles/keywords "agency", "SaaS", "software").
**Keywords (Dec 19).** Smart Prospect's keywords match words on the company's own profile (website, LinkedIn specialties), not what people say on Reddit. Seller slang (ACoS, TACoS, PPC, Seller Central, sponsored ads) mostly appears on agencies' and tools' profiles, and "FBA prep / FBA shipping / US FBA shipments" are prep centers and freight forwarders: they sell to Amazon sellers, they aren't ones.
- Keep (brands that sell on Amazon): Amazon, Amazon seller, Amazon FBA, FBA, Amazon brand, Amazon store, Amazon marketplace, Amazon best seller, Amazon's Choice, private label, consumer products, consumer goods, CPG, DTC, direct to consumer, ecommerce brand, online retail, Shopify, Walmart marketplace, Target, retail brand, product brand, plus product words (supplements, skincare, kitchen, pet products, baby products, home goods, fitness equipment, outdoor gear, toys, apparel, beauty, coffee, snacks).
- Remove: Fba Prep, Amazon Fba Prep, Us Fba Shipments, Amazon Fba Shipping, Amazon PPC, Amazon Seller Central (agencies), plus anything with prep, 3PL, logistics, freight, warehousing, fulfillment services, agency, consulting, marketing services, account management, software, SaaS.
- Also exclude these words (company keywords / industry): agency, consulting, marketing services, advertising services, logistics, freight, 3PL, warehousing, software. Keep the industry and title filters on, so a "kitchen" keyword still means a kitchen brand's founder.

**If the list is too big (Dec 19: 29 keywords, no exclude box in the UI).** Keywords are OR: every broad word (Shopify, Target, coffee, kitchen, beauty) adds every company that uses it. Narrow in this order:
1. Search A (fits the credits best): only the Amazon words (Amazon, Amazon seller, Amazon FBA, FBA, Amazon brand, Amazon store, Amazon marketplace, Amazon best seller, private label). Product and channel words out.
2. Exclusion without an exclude box: pick industries instead of leaving it open (Consumer Goods, Retail, Health & Beauty, Food & Beverage, Sporting Goods, Home & Furniture, Pet, Toys, Apparel). Don't pick Marketing & Advertising, Logistics & Supply Chain, Transportation, Software, IT Services, Business Services: that's where agencies, prep centers and 3PLs sit.
3. Titles: Founder, Co-Founder, Owner, CEO, President only (add Head / Director of E-commerce in a second pass). Seniority Owner / C-level.
4. Revenue $1–10M and $10–50M; headcount 2–200.
5. One contact per company.
Fetch Search A until it's used up, then add back product words one niche at a time (Search B, C…) until the credits run out. Agencies or prep centers that slip through are removed after export (Claude filters by company name, industry and domain against the suppression list).
The Smartlead API has exclude filters (excludeTitle, excludeCompany, excludeCompanyDomain) even though the UI doesn't show them: with the connector reconnected, Claude can run the same search with exclusions.

5. Check the count, then **Fetch / reveal** in batches (e.g. 2,000 at a time) until the credits are gone. Keep only Valid (and, if needed, Catch-all) emails.
6. **Export CSV** (name, title, company, website, email, email status, LinkedIn, location, revenue, headcount). Keep it out of git; Claude can dedupe it against the suppression list and the existing campaigns, and split it into the v2 drafts.

## 5e. What Claude pulled with the credits (Dec 19, done)

Claude ran the searches through the Smartlead API with exclude filters (agency, marketing, consulting, prep, logistics, fulfillment, 3PL, freight, software…), US + Canada, company revenue $1M–$500M, decision-maker titles, then revealed them and copied only **valid** emails into one lead list.

- **Lead list 130847** "Rocco - Amazon sellers $1M+ US/CA - Smart Prospect Dec 19 (verified)": **24,404 contacts**, each with name, title, company, website, email, LinkedIn, location, revenue, headcount. List 130848 (catch-all) left empty on purpose (catch-all emails bounce more).
- Searches (filter ids, contacts revealed): A 17831266 Amazon keywords (5,345) · B 17831267 brand keywords, exact titles, one per company (10,000) · C 17831268 (1,837) · D 17831270 product niches (10,000) · D2 17831273 (10,000) · E 17831293 second person per company + marketing/ops titles (8,853) · E2 17831299 (6,793) · E3 17831309 (2,480) · health/wellness 17831310 (724) · F 17831312 loose founder/e-com titles (3,070) · F2 17831339 (2,702). Contacts revealed with no email were refunded.
- Credits: 30,000 total, 28,277 used, **1,723 left**. Not spent: the remaining matches (not yet revealed) are poor fits (RV makers, packaging, pest control, restaurants). Spend them only on a narrow, named search.
- Money: **$0 new** (prepaid plan).
- Caveats: revenue is total company revenue, not Amazon sales; keywords don't prove an Amazon store. Some agencies and partial-title matches from Search A slipped through. Before any campaign: export, run it through `rank()` / suppression (agencies, competitors, own domains), and send to a small slice first.
- Export: Smartlead → Prospect → Lead lists → 130847 → Export CSV. Keep it out of git (`data/leads/`).

## 6. Costs

| Source | What we use | Cost today | If we scale |
|---|---|---|---|
| Supabase `hiring_leads` job | hiring posts, reviewed | $0 extra (job already runs) | n/a |
| StoreRadar MCP | Shopify stores with Amazon apps, real domains | $0 | annual plan for search traffic / reviews (not needed) |
| Smartlead Smart Prospect | people search (free) + email finder (1 credit each) | **$0 extra**: prepaid credits (1,723 left after the Dec 19 pull) |
| Monid free tier | fallback people search + work email, 30 + 30 a day | **$0** | paid email finders $0.012–0.02 each; LinkedIn job search $0.00013–0.00015 a call; LinkedIn post comments ~$0.0006–0.003 a call |
| Gojiberry | LinkedIn intent (signals 2 and 4) | $0 (key broken, nothing run) | Pro $99/mo; reveal 0.5 credit, email 1 credit |
| Explee | not used | $0 | pay as you go, about $0.04 per email; no public detail on intent signals |
| Smartlead | drafts in the existing account | $0 extra | existing plan + mailboxes |

**Explee vs Gojiberry:** Gojiberry is the one that gives signal 2 (who engaged with Helium 10 / Pacvue / Dr. PPC posts, competitor-follower and job-change signals) and it searches for free before any reveal. Explee is an end-to-end agent (research → email → booking) billed per email, with no documented competitor-engagement signal, and it would send from its own domains (we keep our own infra). **Pick: Gojiberry for signal 2 only, after its key is fixed, starting with the free search; no Explee.** Neither costs anything until Praveen says yes.

## 7. Compliance

- **Hard rule 6:** no Amazon scraping. Signals come from job boards, LinkedIn data providers, StoreRadar's Shopify crawl; nothing reads Amazon.
- **Hard rule 1:** no ShelfPilot / FBAmz names, no agency branding or agency mailboxes. **Open question:** the Smartlead account's live mailboxes are on `upscale…` and `myrvento.co` domains with sender names (stepha, abby, lotti…) that are not Veen. Before launch Praveen confirms which mailboxes belong to Rocco (not his agency) and that the From name is a real person who sends for Rocco (CAN-SPAM: the From line must not mislead).
- **CAN-SPAM:** real sender, honest subject, business postal address in every email (missing), opt-out by reply honoured within 10 days (Smartlead's unsubscribe list), no purchased lists.
- **Countries:** US and Canada only (Canada's CASL allows B2B email to a published work address when the message is relevant to the role; keep it to work emails). No EU/UK.
- **Volume:** 25–30 new people a day, 2 emails each, from warmed mailboxes. Kill rule (GTM playbook): under 1% replies after 1,000 sends → change the segment or copy.
- **Hard rule 4:** any money spent on lead data or tools goes in `marketing_costs` and docs/PROGRESS.md. Today: $0.
