# Demo: the listing calendar (Rocco Listings)

- **Status:** `listing_copy` = **dry-run**: listing writes have passed Amazon's dry-run checks, not yet run on a live customer account. Planning (reads + the drafted changes) works.
- **Must be true:** plans come from the account's own Search Query Performance and Brand Analytics, plus the season and the seller's own events; title core, main image and price are locked; one new bullet, re-ordered bullets, backend search terms; the seller ticks and approves; Undo puts the old text back; result checked at 14 and 28 days; it refuses if the live text changed since the plan. 3 listings, +$2/mo per extra.
- **Plans:** Rocco Listings $49/mo or $490/yr; also Hire Rocco, Agency. **Length:** 50 s.
- **Hook:** "Your bullets were written once. Shoppers search differently every month."

## Script

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "Most listings are written once. What shoppers search changes every month." | Made-up workspace → Listing calendar: the 12-month strip |
| 0:05–0:16 | "Every month, and three weeks before each gifting or sale moment, Rocco plans your best sellers from your own Amazon search data." | The next moment highlighted; one product open |
| 0:16–0:28 | "Here's what shoppers searched, and the words your listing never uses." | "What shoppers searched vs what your listing says" table; missing words |
| 0:28–0:40 | "Your title core, main image and price stay locked. Rocco re-orders the bullets, writes one new one, and updates the hidden search terms. You can edit every word." | Locked words greyed; bullet diff; search-terms word diff; edit one word |
| 0:40–0:46 | "You tick what goes live. Undo puts the old text back, and Rocco checks the result two and four weeks later." | Tick boxes and the "Put these changes live" button (don't press) |
| 0:46–0:50 | "Forty-nine dollars a month. rocco.works slash listings." | End card |

**Say once, in the caption at 0:40:** "Listing changes are checked with Amazon first. Not yet run on a customer account."

## Shot list
1. Made-up workspace with fixture SQP data → /w/<token>/listings.
2. Strip, product card, searches table, locked title, diffs, own event (★) row.
3. Optional 4 s: Claude with `listing_calendar` showing the same plan.
4. Public /listings.

## Later shot (after the first live listing write)
Press "Put these changes live" → done → "Undo: put the old text back". Then remove the caption.

## Don't
- Don't use the Habit Nest December plan (reviewed in PROGRESS Dec 21) or any real account's searches.
- Don't claim rank or sales gains.
