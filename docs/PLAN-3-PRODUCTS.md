# Plan: four products that sell to every Amazon account (Dec 21, 2026)

Praveen's brief: plan (1) listing changes that follow the calendar and SQP data, (2) a launch kit for products not on Amazon yet, (3) ready for AI shopping. It has to sell to every Amazon account, and the first look has to make them say "how does it know that?" and buy.

Status (Dec 21, night): **all four built** (see docs/LOGS.md, LISTING-CALENDAR.md, AI-SHOPPING-CHECK.md, LAUNCH-KIT-PRODUCT.md). Prices not changed (each price below needs Praveen's yes); autopilot not built.

---

## 0. The one idea behind all three

Every seller has the same blind spot: **their listing was written once, by guessing, and never touched again.** Meanwhile shoppers change what they type every month, new products launch blind, and AI shopping assistants now answer shoppers' questions from the listing text.

Rocco's line: **"Your listing, kept right. Every month, from your own Amazon data."**

| Seller | Their pain | What they get first |
|---|---|---|
| Brand with products live | Listing stale, sales flat between peaks | **Listing calendar** (product 1) |
| New brand, product not live yet | Doesn't know how to write or launch a listing | **Launch kit** (product 2) |
| Every brand | Afraid of being invisible in AI shopping answers | **AI shopping check** (product 3), the free hook for both |
| Agency | Does this by hand for 10–50 brands | All three, per account |
| Vendor | Same listings, harder to change | Calendar + AI check (DataDoe listing updates work for vendors) |
| Reseller | Doesn't own the listing | Not the target. Be honest: these products are for listing owners |

**Funnel for everyone:** free AI shopping check (no account needed, paste a link) → connect Amazon free → see your own 12-month listing calendar → buy at the first "Put it live".

---

## 1. Listing calendar: listing changes from the calendar and SQP

### The mind-blown moment (free, first 60 seconds after connecting)
One screen for their best product:
1. **"What shoppers searched this month vs. what your listing says."** Their own SQP rows: the 5 searches where they get clicks but lose the buy, and the words in those searches that their title and bullets never use. Real numbers from their account, not estimates.
2. **"Your next 12 months."** A calendar strip built from `lib/season.ts` plus their own last-year SQP: "In 23 days shoppers start typing 'gift for dad'. Last year your share on it was 0.4%."
3. **"Here's your listing for January."** The listing rewritten for this month, with every changed word highlighted, next to the live one. Locked parts shown in grey ("kept: your core title words and main image").
4. Button: **"Put January live"** → this is the checkout moment.

Why it sells: no other tool shows a seller their own searches next to their own listing, then hands them the fixed version already written.

### How it works every month
- **Day 1 of each month (and 3 weeks before each big event):** Rocco builds the plan per product: rising searches (SQP month vs. month, and vs. the same month last year when history exists), Brand Analytics searches that fit the title, the season moment from `lib/season.ts`.
- **What changes (the seasonal layer):** bullet order + one seasonal bullet, backend search terms, one A+ module, secondary images (e.g. a gift image in Nov/Dec).
- **What never changes without a separate yes:** the title's core words (brand + product + main search), the main image, price. Frequent title changes can cost ranking.
- **Approval:** one card, "This month's changes", per account: approve all, approve some, or skip. Every change goes through `writeListingField` / the A+ publish path with Undo, as today.
- **Autopilot (decision for Praveen, see §5):** seller can turn on "approve my monthly plan for me if it only touches the seasonal layer". Default off.
- **After the change:** Rocco compares SQP click share and purchase share 14 and 28 days after vs. the 28 days before. If share drops: "January's change didn't help. Undo?" one tap.
- **Proof feed:** every month the card shows "last month's changes: share on 'gift for dad' 0.4% → 1.1%". This is the retention engine and, once real, the proof for marketing.

### Built vs. to build
| Already built | To build |
|---|---|
| Listing writer from selling searches (`lib/listing-copy.ts`, `copyInput`) | `lib/rules/listing-calendar.ts`: pure monthly planner per ASIN (rising searches, season moment, locked vs. rotating parts) + tests with fixtures |
| Title/bullets/backend saves with Undo (`lib/listing-write.ts`) | Diff view (live vs. this month, highlighted words) |
| A+ and image studio with publish + Undo (`lib/aplus-flow.ts`) | "This month's changes" approval card + `ws.amazon.listingPlan[acct]` |
| SQP + Brand Analytics on in DataDoe, keyword watch | Monthly run in the sync cron + before/after measurement + Undo suggestion |
| Seller calendar (`lib/season.ts`) | Connector tools `listing_calendar`, `listing_month_prepare` → `listing_month_publish` (same confirm-id pattern) |

---

## 2. Launch kit: products not on Amazon yet

### The mind-blown moment (free, no account)
Seller drops 3–6 phone photos and one line ("bamboo cutting board, 3 sizes, $39"). In about two minutes:
1. **The full listing:** 3 titles, 5 bullets, backend terms, description (already built: link mode → "Write it for me").
2. **7 listing images + a full A+ page** from their own photos (already built, preview watermark until paid).
3. **"Your first 90 days"** on one page: launch campaigns Rocco will build on day 1 (auto, exact, product targeting, from `lib/launch.ts`), coupon on day 1, the review and Vine reminders, the first season moment ahead.
4. **"Before you ship"** checklist: barcode/GTIN, Brand Registry, category approval, compliance flags (`lib/listing-compliance.ts`), FBA prep.
5. Button: **"Get my launch kit"** (download everything + review link to send a partner or manufacturer).

Why it sells: first-time sellers pay freelancers $300–1,500 for copy + images and still don't know how to launch. They see their own product finished before paying.

### After they buy
- Download all (zip), review link with comments (built).
- When the product goes live and they connect Amazon: Rocco puts the copy and images on the listing (with their yes) and builds the launch campaigns.
- From month 2 the product moves into the **listing calendar**. Launch kit buyers become monthly customers.

### Built vs. to build
| Already built | To build |
|---|---|
| Link mode, photos in, "Write it for me", images, A+, zip, review link | "Your first 90 days" page (launch plan from `lib/launch.ts` + season, no account needed) |
| Launch ads for products with no ads (Products page) | "Before you ship" checklist from compliance + category rules |
| Compliance notes | A landing page `/launch` and the hand-off: when the ASIN appears after connect, offer "put your kit live" |

---

## 3. Ready for AI shopping

### The honest version (this is important)
We can't read what Amazon's AI shopping assistant tells shoppers about a product without scraping, and we won't claim a "rank in AI". What we **can** do, and it's what matters: AI shopping answers come from the listing text, images, A+ and reviews. If a shopper asks "is it dishwasher safe?" and the listing never says, the AI can't recommend it for that.

### The mind-blown moment (free, paste any product link)
1. Rocco writes the **20 questions shoppers ask about this kind of product** (from the category, the seller's own SQP searches when connected, and the questions people type as full sentences in Brand Analytics, e.g. "best cutting board for meat").
2. It checks the listing: **which questions it answers, which it half answers, which it never mentions.** Score out of 20, e.g. "Your listing answers 7 of 20."
3. Side by side: **their listing vs. the top competitor page** they name (read once, the Dec 6 fallback rule) on the same 20 questions.
4. The fixed text: new bullets, an A+ "questions answered" module, image callouts, each mapped to the question it answers.
5. Button: **"Fix all 13"** → connect + buy.

Bonus check (outside AI): Rocco asks Claude, ChatGPT and other engines "best [product] for [use]" and shows whether the brand is mentioned (OpenAEO method, already used in docs/AEO-AUDIT.md). Only shown as "what these AI engines said today", never a guarantee.

Why it sells: every seller has heard AI shopping is the future and has no idea if they're ready. A score with their name on it is shareable and scary in the good way.

### Built vs. to build
| Already built | To build |
|---|---|
| Public page read (`lib/amazon-page.ts`), listing writer, A+ studio | `lib/ai-ready.ts`: question set per product (Claude), coverage scoring (pure part tested), fixes mapped to questions |
| SQP / Brand Analytics data | Free tool page `/tools/ai-shopping-check` (registered in `lib/tools.ts`, JSON-LD, FAQ) |
| AEO method + scripts | The share card ("answers 7 of 20") and the outside-AI check |

Words to use: "AI shopping assistants", "AI answers". Never "Rufus" or Amazon marks in our brand, page names or ads (rule 7); mention only as plain fact in help text if needed.

---

## 4. One offer, so they just click buy

The three are one product: **Rocco Listings.** **Prices set Dec 21 (80%+ margin rule, docs/PRICING-MODEL.md): Listings $49/mo or $490/yr, Logs $39 per account/mo, launch kit $49 once.** The table below is the original proposal.

| Plan | Who | What | Proposed price |
|---|---|---|---|
| Free | Everyone | AI shopping check on any link, launch kit preview, your 12-month calendar after connecting | $0 |
| Launch kit | New product | Full listing, images, A+, 90-day plan, checklist; put live when the product exists | $49 one-time (or $19 makeover stays as is) |
| Listings | Brands | Listing calendar for up to 10 products, AI check fixes, 10 image/A+ makeovers a year, Undo on everything | $29/mo or $290/yr |
| Hire Rocco | Brands running ads | Everything above + ads (today's product) | unchanged $279/mo / $2,790/yr |
| Agency | Agencies | Per account, as today | unchanged |

Why this closes:
- **They see their own fixed listing before paying.** The buy button sits on "Put it live", never on a promise.
- **Low entry, yearly upsell:** $29 is a no-brainer for a brand. The yearly plan shows "2 months free" (counts in full for the contest).
- **Risk removed:** 14-day money-back guarantee, every change approved, Undo on every change, kill switch.
- **Proof that compounds:** the monthly "before → after share" line is the proof.

Landing page (test at `/listings` first, keep `/` as is until it converts):
1. Headline: "Your Amazon listing, rewritten every month from what shoppers search." Sub: "Free check: does your listing answer what AI shopping assistants get asked?"
2. One input: paste your product link (or drop photos if it isn't on Amazon yet). Result appears on the page.
3. Three tabs below: "My product is live" (calendar), "Not on Amazon yet" (launch kit), "AI shopping" (the check).
4. Safety strip: you approve, every change logged, Undo in one tap, Amazon's Agent Policy.
5. Price card, guarantee, FAQ answering the objections (`docs/OBJECTIONS.md`: "will changing my listing hurt my ranking?" → the locked core).

Outbound and content hooks (all existing channels):
- Cold email v2 already offers a free listing; swap in "your listing answers 7 of 20 shopper questions" with their real score.
- LinkedIn comment-to-get: "Comment CHECK and I'll send your AI shopping score."
- Monthly content: "What shoppers searched in January" per category (from aggregated, anonymous counts only, nothing per account).

---

## 5. Decisions for Praveen

1. **Prices** in §4 ($49 kit, $29/mo Listings): yes / change / no.
2. **Autopilot:** may sellers give a standing yes for monthly changes that touch only the seasonal layer? Rule 6 says every change needs explicit approval; a standing, opt-in yes with limits, logged per change with Undo, is my suggestion. Default off either way.
3. **Landing test:** build `/listings` as a separate page first (my pick) or change `/` now.
4. **Build order** below.

## 6. Build order (smallest version that sells first)

| Step | What | Why first | Size |
|---|---|---|---|
| 1 | AI shopping check, free tool on any link | Top of funnel for all three, no account, shareable | 1–2 days |
| 2 | Listing calendar v1: planner + diff + approval card (copy only: bullets, backend terms) | The recurring product; data and write paths exist | 2–3 days |
| 3 | `/listings` landing page + new plan in Dodo (after price yes) | So step 1 and 2 can be bought | 1 day |
| 4 | Launch kit: 90-day page + checklist + `/launch` | Mostly built; adds a one-time sale | 1–2 days |
| 5 | Calendar v2: A+ module + image rotation, before/after measurement, Undo suggestion, connector tools | Proof and retention | 2–3 days |

Each step: pure rules in `lib/rules/` with fixture tests, claims true on the day they ship, docs updated.

---

## 7. Selling points (Dec 21): what no one else does

Competitor claims are from our own checks (docs/COMPETITOR-DATADIVE-MCP.md, lib/compare.ts); re-check before using them on a page.

### Listing calendar
- **It uses your own searches, not estimates.** Keyword tools guess search volume. Rocco reads your Search Query Performance: what shoppers typed, and where you got clicks but lost the sale.
- **It keeps going after the first draft.** Other tools write a listing once. Rocco re-plans every month, and before every big season in your marketplace.
- **It puts the changes live.** Other tools hand you text to paste into Seller Central. Rocco makes the change after your yes, logs it and can undo it in one tap.
- **It proves the result or undoes it.** Rocco compares your search share before and after each change. If share drops, it offers Undo.
- **It protects your ranking.** Your core title words and main image stay locked. Only the seasonal layer rotates.
- **Hard to copy:** it needs four things together: first-party SQP and Brand Analytics, write access, an approval log, and a seasonal calendar per marketplace. Rocco has all four.

### Launch kit
- **No listing, no account, no designer.** Phone photos in, a finished listing out: copy, 7 images and a full A+ page.
- **Clean text on the images.** The AI draws a scene with no text, then Rocco writes the text itself, so it comes out sharp and spelled right. A+ images come at Amazon's exact sizes.
- **A review link** to send a partner or manufacturer, with comments on each part.
- **Ready on day 1.** Once the product exists, the kit goes live in one tap and launch campaigns are built.
- **The checklist people miss:** barcode, Brand Registry, compliance flags.
- **Hard to copy:** today this takes a freelancer, Canva, a listing tool and an ads tool. Rocco is one step, and the kit becomes a monthly customer.

### AI shopping check
- **A score with the seller's name on it:** "Your listing answers 7 of 20 shopper questions."
- **The questions come from real shoppers.** When the account is connected, they include the full-sentence searches shoppers typed, not generic "SEO tips".
- **Side by side with a competitor** on the same 20 questions.
- **Every fix maps to a question** and can be published (bullets, an A+ questions module, image callouts).
- **Plus a check of outside AI answers** (Claude, ChatGPT and others), shown as "what they said today".
- **Honest:** Rocco makes no rank claims for Amazon's own AI, because we can't read it without scraping.
- **Hard to copy:** the check feeds the monthly calendar, so the score is checked again every month.

### All three together
- You approve, every change is logged, Undo takes one tap, a kill switch stops everything, and it follows Amazon's Agent Policy.
- It works on rocco.works and inside Claude and ChatGPT through the connector.
- One low price; the seller sees their own fixed listing before paying.

---

## 8. Product 4 (Praveen, Dec 21): Rocco Logs, one change log for every tool and every account

### The problem
Sellers and agencies now change Amazon accounts from many places: Seller Central, Helium 10, Amazon's own MCPs and Ads Agent, DataDoe, Claude with other connectors, VAs, Rocco. **No single place shows what changed, who or what changed it, and whether it helped.** Agencies feel it most. When a client asks "why did sales drop on Tuesday?", someone spends an hour digging through each tool's own history.

**Line:** "Every change to your Amazon accounts, from every tool, in one log. Readable by you and your AI."

### How Rocco knows about changes it didn't make
Three sources, merged into one log. This is honest about what each one can and can't see.

| Source | What it catches | Knows who did it? | Status |
|---|---|---|---|
| **A. Amazon's own ads change history** (DataDoe `amazon_ads_entity_history`) | Every Sponsored Products and Sponsored Brands change (campaigns, ad groups, ads, targets; state, bid, budget), **whatever tool made it** | Not by itself ("changed outside Rocco") | Already read once for "Before Rocco" (`lib/history.ts`); make it daily |
| **B. Daily snapshot diff** of listings, prices, A+, stock settings, coupons | Title, bullets, backend terms, price, A+ and image changes from any tool, by any person | No ("changed outside Rocco") | To build: snapshot + pure diff in `lib/rules/` |
| **C. Self-report from the AI** | Changes made through Claude with any connector (Helium 10, Amazon's MCPs, DataDoe, others), with the reason the user gave | Yes: tool, connector, person, prompt summary | To build: Rocco connector tool `log_change` + one-time setup |

**Matching:** when an A or B change lines up with a C report (same account, entity and value, within a short window), the log shows one entry with full details ("Bid $1.20 → $0.95 on 'bamboo board', made with Helium 10 through Claude, by Sam: 'cut bids on poor ACoS terms'"). If nothing matches, it shows "changed outside Rocco, tool unknown". **Every real change shows up even when no one reports it.**

Limits, said plainly on the page:
- Sponsored Display changes aren't in Amazon's change history. They're caught only by the snapshot diff (budgets, state) or by a self-report.
- Snapshot diffs are daily, so a change and its undo on the same day can be missed.
- Self-report in claude.ai depends on Claude following the project instructions. It's reliable in practice but not guaranteed, and that's why sources A and B exist.
- Claude Code users get exact capture: a hook logs every Amazon-related tool call automatically.

### One-time setup (5 minutes)
1. Connect the Rocco connector in Claude (already live).
2. **"Create your Amazon project":** Rocco gives one block of project instructions to paste into a Claude Project. It tells Claude: "after any change to an Amazon account with any connector, call Rocco `log_change` with what changed, the tool used and why; before a big change, call `account_log` to see recent changes". The same block works for ChatGPT projects.
3. Claude Code users: copy one hook (a PostToolUse hook on Amazon MCP tools). Rocco provides the file.
4. Done. Sources A and B run on their own from the first sync.

### What they see (the mind-blown moment)
Right after connecting, the log is already full: Amazon's ads change history goes back up to a year (source A), so on day 1 they see **every change in the past year, from every tool, with what happened to sales after each one.** No one has shown them that before.

**The log page** (`/w/<token>/log`, rebuilt):
- **One timeline**, newest first. Each row: when, account, marketplace, area (bids / budgets / targets / negatives / listing / price / A+ / images / stock / promos), what changed (before → after, in plain words), **source** (Rocco / Claude with Helium 10 / Claude with an Amazon MCP / outside Rocco, tool unknown / Seller Central by hand), **who** approved or reported it, the **reason**, and the **result** after 7/14 days (worked, no effect, worse, not enough data).
- **Filters:** account, marketplace, area, source/tool, person, result, date range, "made at night" (risk), "big change" (e.g. budget +100% or more, bid more than doubled).
- **Sorts:** newest, biggest change, biggest impact on sales or ACoS, most changes per campaign.
- **Search:** any keyword, ASIN, campaign or person.
- **Actions per row:** Undo (Rocco's own changes, as today); **"Put it back"** for changes made by other tools (Rocco proposes the reverse, the user approves, and that's logged too); "Ask Rocco why"; and a note field.
- **Group by:** account, campaign, day or tool, with collapsible groups.

**Agency view, many accounts at once:**
- **"This week across all your accounts"**: one table, one row per account: changes, by which tools, changes that hurt results, changes outside the agency's own tools (a client or a VA touched it), and alerts.
- **Alerts:** "Budget on 'Brand - Exact' raised 300% at 2:14 am, tool unknown." "Client's listing title was changed in Seller Central." Delivered by email, text or the morning brief.
- **Client report:** a per-client PDF or share link (same as the review link): "What we changed this month and what it did". This is billable proof for agencies.

**Readable by AI:**
- Connector tools: `account_log` (filters as above; returns short structured rows), `account_log_summary` ("what changed in the last 7 days across all accounts, and what hurt"), `log_change` (self-report).
- Download as CSV or JSON, plus `/w/<token>/log.md`: a clean Markdown digest that any AI can read in one go.
- Every row has the same simple fields: at, account, area, entity, from, to, source, tool, who, why, result.

### Why it's a killer (selling points)
- **The only log that covers every tool.** Each tool shows its own history; Amazon shows only ads changes, with no reason and no result. Rocco merges all of them and says which tool made each change.
- **A year of history on day 1** from Amazon's change history, with the result of each change.
- **Made for AI as much as for people.** Claude reads the log before making a change, so it stops undoing yesterday's work or doubling someone else's change.
- **Agencies:** one screen for 50 accounts, alerts for changes made outside the team, and client reports.
- **Proof:** every change has a result next to it. "What did Helium 10's automation actually do for us?" gets answered.
- **Hard to copy:** it needs read access to Amazon's change history and snapshots for every account (DataDoe), a connector already in Claude, results tracking (already built for Rocco's own changes), and neutrality. Tool vendors won't log their competitors' changes. Rocco will.

### Built vs. to build
| Already built | To build |
|---|---|
| Change log page with verdicts and Undo for Rocco's changes (`app/w/[token]/log`) | Daily pull of Amazon's ads change history (today it's read once) |
| Amazon ads change history reader (`lib/history.ts`) | Snapshot diff for listings, price, A+, coupons (`lib/rules/log-diff.ts`, pure, fixtures) |
| Results check (worked / no effect / worse) | Merged log store (`log_entries` table: one row per change, source + match) |
| Rocco connector in Claude, agency multi-account | Connector tools `log_change`, `account_log`, `account_log_summary`; project instructions block; Claude Code hook file |
| Gateway write log | New log page: filters, sorts, group by, search; agency rollup; alerts; client report; CSV/JSON/MD |

### Price idea (needs Praveen's yes)
- **Free:** the log of the past year on connect (the hook) and the last 7 days.
- **Included** in Listings, Hire Rocco and Agency.
- **Logs only** for agencies and teams that use other tools for changes: about $9–19 per account per month, or included in Agency pricing. This also opens a door to agencies that would never switch away from their own tools.

### Build order (add to section 6)
Logs can go first or second. It sells to agencies on day 1, its data is mostly already there (source A), and it makes every other product safer:
1. Daily Amazon change history + merged log + new log page (filters, sorts) — 2–3 days
2. `log_change` / `account_log` connector tools + project instructions + Claude Code hook — 1–2 days
3. Snapshot diff for listings and prices — 1–2 days
4. Agency rollup, alerts, client report — 2 days
