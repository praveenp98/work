# Listing calendar (built Dec 21, 2026)

Product 1 of docs/PLAN-3-PRODUCTS.md. Every month, and three weeks before each gifting or sale moment, Rocco plans the best sellers' listings for what shoppers search, from the account's own Amazon data. The seller approves; Undo is one tap; Rocco checks the result after 14 and 28 days.

## What the seller sees (`/w/<token>/listings`, menu: Listing calendar)
- **The next 12 months**: one cell per month with the marketplace's gifting and sale moments (`yearStrip`, from `lib/season.ts`), US holidays on amazon.com (`usHolidays`: St. Patrick's, Memorial Day, 4th of July, Labor Day, Thanksgiving; listing calendar only, they don't move ad budgets) and the seller's own events (★). The next moment is highlighted.
- **Your own events** (Dec 21, Praveen): name, month + day (repeats every year), one product or all, up to 6 words shoppers use around it. Stored in `ws.amazon.listingEvents[account]` (max 24, `cleanOwnEvent`), added on the page (`components/dash/OwnEvents.tsx`, ops `event_add` / `event_remove` on `/api/w/listings`) or in Claude (`listing_event_add`). An own event that comes before the next Amazon/US moment leads the plan, its words always go into the backend terms (the seller chose them), and it makes a new plan due three weeks before (`planDue` with `own`). Settings only: nothing changes in Amazon.
- **Searches from other tools** (Dec 21): `listing_month_prepare` takes `outside_searches` + `outside_tool`. When the seller has a rank tracker or keyword tool connected in the same Claude chat, Claude passes its searches; they join the plan as `source: "tool"` (weight like a Brand Analytics hint, rising, missing words counted), labelled "(from <tool>)" on the page and in the connector reply. A plan can stand on tool searches or an own event alone. With none, SQP + Brand Analytics lead. Rocco never invents searches; the dashboard's "Plan this month now" uses Amazon data + own events only (no tool in a browser).
- **Per product (the 3 best sellers by sales):**
  - "What shoppers searched vs what your listing says": top searches with searches this month, change vs last month (or vs the same weeks last year), the product's click and purchase share, and the words the listing never uses.
  - "Kept as is": the title with the locked words greyed (brand + the title words the best-selling searches use), main image, price.
  - This month's bullets: re-ordered (moved bullets say from where), the new bullet (editable before approval) and the bullet it replaces struck out; the hidden search terms as a word diff (editable).
  - Why each change, and ideas Rocco doesn't change (one A+ module, a secondary image).
  - **This month's changes**: tick bullets and/or search terms → "Put these changes live", or "Skip this month". Live: "Undo: put the old text back". When the result is worse, the Undo button sits on the result line.
- Today page: a small card ("N products have December's changes ready for your yes", the next moment) → the page.
- Free first look: can plan (the "see your own listing, fixed" moment); approving shows "Hire Rocco to put it live".

## How it works
| Part | File |
|---|---|
| Pure plan, diff, result, strip, due check | `lib/rules/listing-calendar.ts` (+ tests) |
| Writer: one new bullet + extra backend words (Claude, compliance + health-claim filter) | `writeMonthBullet`, `cleanMonth`, `monthInput` in `lib/listing-copy.ts`; prompt `lib/prompts/listing-calendar.ts` (`listing-month-v1`) |
| Reads (DataDoe exports), plan per account, publish, Undo, skip | `lib/listing-calendar.ts` |
| Dashboard API | `app/api/w/listings/route.ts` (`plan`, `approve`, `skip`, `undo`) |
| Daily run | `app/api/cron/listing-calendar/route.ts` (vercel.json, 15:10 UTC) |
| Connector tools | `lib/mcp/calendarTools.ts`: `listing_calendar`, `listing_month_prepare` → `listing_month_publish` (confirm id, 30 min, one use); Undo = `listing_undo` |
| UI | `app/w/[token]/listings/page.tsx`, `components/dash/ListingCalendar.tsx`, `components/dash/ListingCalCard.tsx`, `app/listings-cal.css` (tokens only) |
| Storage | `ws.amazon.listingPlan[account][sku]` = `{ month, at, plan, draft, before, status, editIds, approvedBy, liveAt, parts, result }`; earlier months in `ws.amazon.listingPlanPast["account:sku"]` (last 12) |

**Data (read only):** SQP 9 weeks (this month + last month: `PRO_PULLS.sqp` with 63 days), SQP for the same weeks last year (days 365–400 back; empty when the history doesn't go that far), Brand Analytics through `baForRank` (strict title fit, `lib/rules/rank.ts`). About 3 exports per account per run + one short Claude call per product.

**The plan (`planListing`):**
- This month = the 4 weeks up to the latest SQP week; last month = the 4 before. Rising = volume +20% vs last month, or new this month, or +20% vs the same weeks last year (min 30 searches). Brand Analytics searches that describe the product rise when their frequency rank improves 20%+.
- Missing words = meaningful words of the top / rising searches not in the title, bullets or backend terms.
- Locked: brand words in the title + every title word the 3 best-selling searches use (no search data: brand + first title words). `keepsLocked(title, locked)` guards any future title change; v1 never proposes one.
- Season: the next gifting or peak moment within 60 days. Season words (`SEASON_WORDS`) go into copy only with evidence from the seller's searches, or for gifting moments.
- Changes, seasonal layer only: bullet order (bullet covering this month's searches first), one new bullet in the weakest slot (never the first), backend terms (new words first, old ones after, under 240 bytes, no brand, nothing already visible).
- Result (`listingResult`): the product's purchase share (or click share) on the same searches, 28 days before vs 14 days after (28 once that much has passed). Worse = down ≥15% relative and ≥0.5 point → Undo suggestion. Under 14 days or under 20 clicks = not enough data.

**Safety:** writes only in `publishMonth` after the seller's yes, through `writeListingField` (Amazon's validation preview, old value saved, approver recorded as "<name> (listing calendar)" or the connector's name). It refuses when the live bullets or backend terms changed since the plan, so nothing someone else wrote is overwritten. Approve needs Hire Rocco or Agency (`refusal(ws, "listings_copy")`), the approver role (`permit(ws, "approve")`) and access (free first look and resellers can't). Limits: `listingCal` 4 plans a day per team on demand; `writes` as everywhere.

**When it runs:** daily cron, per paying team's Seller Central account (vendors skipped in v1), only when due: a new month, or a gifting/peak moment starting within 21 days and the plan was made before that window opened (`planDue`), or a live change waiting for its 14/28-day check (`resultDue`). A plan already live or approved this month is never re-planned over. The cron stops at ~4 minutes and leaves the rest for the next day. It's a separate cron, not inside the morning pull, so the extra exports never push the morning jobs past their time limit.

## Not built yet
- **Autopilot: build once the first paying customer exists (Praveen, Dec 21).** Was: TODO pending decision. A standing, opt-in yes for monthly changes that touch only the seasonal layer. Hard rule 6 requires explicit approval for every account change; not built until Praveen decides (docs/PLAN-3-PRODUCTS.md §5).
- A+ module rotation and secondary-image swaps (ideas only in v1; the image studio makes them).
- Vendor Central accounts (skipped by the page and the daily run in v1).
- More than 3 products per account per month.

## Dec 21, 2026 (night 5): Habit Nest review fixes
- Junk words never become search terms (`JUNK` set: best, seller, top, cheap, deal, amazon, prime, stuff, …) and a search only donates words if you already get ≥0.5% of its clicks, have any purchases, or half its words are already in the listing (`relevantMissing`). Stops "seller" from "best sellers in fitness" and other programs' names.
- No moment with under 5 days to go (indexing + delivery make it too late, and the bullet goes stale on the 26th); falls through to the next moment. New Year resolutions (Jan 1) is a listing-only moment, used only when shoppers' searches show it.
- Suggestions flag bullets that break Amazon's claim rules first (e.g. "#1 fitness journal").
- Products planned = 3 + active extra listings (`calProducts`, `ws.extraListings`); bullets are written 4 at a time.
- Waiting states on Plan (6 steps, ~3 min) and Put live (4 steps, ~2.5 min).
