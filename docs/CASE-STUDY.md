# Case study: Veen's own account (Dec 8, 2026)

> **DROPPED Dec 8 (Praveen):** no single-account case study on the site. The home page just says Veen manages Amazon ad accounts every day and automated the job. The gate (`CASE`, `caseProblems`) was removed from `lib/founder.ts`. Kept below for reference only (e.g. the prompt, if numbers are wanted for posts later).

Praveen (Veen) has run Amazon accounts for seven years, still does it as a day job, and uses Rocco on that account every morning. The home page shows a founder section (`components/home/Veen.tsx`, data in `lib/founder.ts`, photo `public/veen.jpg` added Dec 8). The case study block inside it stays hidden until `CASE` in `lib/founder.ts` is filled and `caseProblems()` passes.

## Decided Dec 8: anonymous
The brand is never named: not on the site, not in screenshots, not in posts. The page says "an Amazon brand Veen manages as a day job" (add the category if wanted, e.g. "a US home brand"). Screenshots must not show the brand name, logo, ASINs or product titles. Code and fixtures use "Acme Home" as a stand-in.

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
3. (Done: anonymous.)
4. Optional: one sentence in your words for the quote.
5. Your photo: a square photo at `public/veen.jpg` (the session couldn't reach x.com or instagram.com to fetch it).

Then set `CASE.published = true`; the test fails if anything is missing.

## Not built: "book a call with me"
Hard rule 2 (CLAUDE.md, hackathon eligibility): self-serve software only, no consulting or call-booking flows. A cal.com strategy-call link would break that and could disqualify the entry. Not added. Revisit after Dec 16 if wanted (e.g. a paid strategy add-on), or confirm with the organisers that a support call is allowed.

## Prompt to find the numbers (paste into the chat that has the account connected)

> I run one Amazon brand account with Rocco (an AI that proposes ad, stock and listing changes; I approve each one and it measures the result 7-14 days later). I need 3-4 numbers for a public case study. Rules: every number must be exact and reproducible from the data, never rounded up, never estimated unless labelled as an estimate. Never name the brand, ASINs, product titles or keywords in the output. Q4 distorts before/after comparisons, so for every before/after number also give the same window last year (or say it doesn't exist) and flag any Prime Day, Black Friday, Cyber Monday or stockout inside either window.
>
> Find:
> 1. **Wasted spend blocked:** for every search term Rocco added as a negative, the ad spend and orders on that term in the 30 days before the block. Total spend with zero orders = "$X a month of spend that sold nothing, now blocked". Also give the spend on those terms since the block (should be ~0).
> 2. **TACoS and ACoS:** ad spend ÷ total sales, and ad spend ÷ ad sales, for the 30 days before Rocco's first change vs the most recent 30 days. Give total sales and ad spend for each window too, so the reader sees whether sales held up.
> 3. **What the change log shows:** number of changes, how many I approved vs auto-approved, how many I undid, and of those with a result: worked / no effect / worse. Plus the dollar effect per month of the "worked" ones if the log has it.
> 4. **The best single change:** the one change with the largest measured dollar effect, described without naming the keyword or product (e.g. "one blocked search term was costing $212/mo with no orders").
> Optional if the data exists: hours that winning campaigns were out of budget before vs after; products whose ads Rocco eased before a stockout.
>
> For each number output: the value, the exact date windows, the data source/table, and one line on how it was computed, so I can check it. Then tell me which 3-4 are strongest and honest to publish, and which would mislead (e.g. a TACoS drop caused by a season, not by Rocco).
