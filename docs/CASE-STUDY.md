# Case study: Veen's own account (Dec 8, 2026)

Praveen (Veen) has run Amazon accounts for seven years, still does it as a day job (Habit Nest), and uses Rocco on that account every morning. The home page now shows a founder section (`components/home/Veen.tsx`, data in `lib/founder.ts`). The case study block inside it stays hidden until `CASE` in `lib/founder.ts` is filled and `caseProblems()` passes.

## Before publishing: get permission
Habit Nest's numbers belong to Habit Nest. Get the owner's OK in writing (an email is enough) and record it in `CASE.permission`. Two options:
- **Named:** "Habit Nest, a US home and kitchen brand" (stronger proof, needs their yes).
- **Anonymous:** "a US home and kitchen brand Veen manages" (still true, no logo, no name).

## Stats that work (pick 3-4 for the page; keep the rest for posts)
Use one fixed window (e.g. the 30 days before Rocco vs the 30 days after), same marketplace, and say if a sale or season falls in either window.

| # | Stat | Where it comes from | Why it convinces |
|---|---|---|---|
| 1 | **Wasted ad spend blocked, $/month** | Spend on searches Rocco negated, 30 days before the block | Brands and agencies: money, in dollars |
| 2 | **TACoS before → after** (and ACoS) | Ad spend ÷ total sales, both windows | Profit, not just ad efficiency |
| 3 | **% of changes that worked** at the 7-day check | Change log verdicts (worked / no change / worse) | Proves the measuring, unique to Rocco |
| 4 | **Minutes per morning** on Amazon before vs with Rocco | Your own estimate, stated as such | Time is the brand owner's real pain |
| 5 | Changes made, approved by you, undone | Change log counts | Shows control: nothing ran without you |
| 6 | Sales from exact campaigns Rocco created | Campaign report since creation | Growth, not only cutting |
| 7 | Hours winning campaigns ran out of budget, before vs after | Budget-capped hours | Lost sales recovered |
| 8 | Stockouts avoided / ads eased on low-stock products | Restock alerts + ad holds in the log | Brands and resellers |
| 9 | Share of clicks on your own brand searches, before vs after | Brand Analytics (brand defense) | Brand owners |
| 10 | Best single change ("one negative saved $X/mo") | Change log | A concrete story beats an average |
| 11 | "Before Rocco": changes in the prior 90 days, last hand-made bid change | Day-one history read | Shows what manual management really looked like |

**Best set for the home page:** #1 wasted spend $/mo, #2 TACoS before → after, #3 % of changes that worked, #4 minutes per morning.

## What to send Claude
1. The 3-4 numbers with their window, e.g. "Nov 1 – Dec 7 vs Oct 1 – Oct 31".
2. 2-3 screenshots of Rocco's change log (crop out anything private: ASINs you don't want shown, other client names). Save as `public/case/changelog-1.png` etc.
3. The permission line ("Habit Nest owner, by email, Dec 9") or "anonymous".
4. Optional: one sentence in your words for the quote.
5. Your photo: a square photo at `public/veen.jpg` (the session couldn't reach x.com or instagram.com to fetch it).

Then set `CASE.published = true`; the test fails if anything is missing.

## Not built: "book a call with me"
Hard rule 2 (CLAUDE.md, hackathon eligibility): self-serve software only, no consulting or call-booking flows. A cal.com strategy-call link would break that and could disqualify the entry. Not added. Revisit after Dec 16 if wanted (e.g. a paid strategy add-on), or confirm with the organisers that a support call is allowed.
