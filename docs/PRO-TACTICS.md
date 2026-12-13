# Pro tactics: what Rocco does vs what a top PPC manager does (Dec 8, 2026)

Checked against the code (`lib/rules/`, `lib/jobs.ts`, `lib/launch.ts`, `lib/create-campaign.ts`), not against the marketing copy.

## Built Dec 8: gaps 1–6
Rules: `lib/rules/pro.ts` (pure, 15 tests in `pro.test.ts`). Data + weekly run: `lib/pro-tactics.ts` (`runPro`, saved to `ws.amazon.pro`), called from `lib/datadoe-sync.ts` once a week per account with ads. Apply: `lib/apply.ts`, `lib/pro-apply.ts`; undo: `lib/undo.ts`. Dashboard card: `components/dash/ProChecks.tsx`.

| # | Tactic | Job code | What it does | Data |
|---|---|---|---|---|
| 1 | Organic cannibalization | O | Organic click share ≥30%, ≥$20 spend, ≥50 clicks, not a brand term → bid −20% | SQP (**off for the org: Praveen to switch on in DataDoe Settings → Data tables, incl. per-ASIN SQP**) |
| 2 | SQP keyword choice | Q | Converts ≥1.25× market with <15% click share → bid +15%; ≤0.6× market → "fix the listing first" finding | SQP (same) |
| 3 | Auto targeting groups | A | Close/loose/substitutes/complements bid on their own; wide groups cut earlier | targeting by campaign + targets |
| 4 | Brand defense | E | New SP campaign "Rocco · Brand defense" ($10/day, $0.40 bids) targeting your own ASINs with your selling SKUs | sales + targeted ASINs |
| 5 | Sponsored Brands / Display | V | SB keyword/target bids −20%/+15% like SP; SB and SD summary findings | targeting (SB/SD rows) |
| 6 | Best child ASIN | Y | Variation converting ≤0.6× its best sibling → add the best sibling's ad, pause the weak one (or only pause if the sibling already runs there) | child-ASIN ads + catalog |

- Formats dry-run validated on Habit Nest (Dec 8): bid updates SP/SB, ads add/update, campaign create chain. Not yet run live.
- Cost: 4–5 exports a week per account (~10 tokens/week), not daily.
- Known limit: SB bid results may not get judged (results match the SP search term report) and give up at 45 days as "too little traffic".
- Gaps 7–8 (category refinements, returns/rating feed) not built.

## Rocco does these today
| Tactic | Where |
|---|---|
| Block wasted searches (conversion rate, click lag, economics, campaign intent), exact/phrase + negative ASIN | `lib/rules/negatives.ts`, `lib/apply.ts` |
| Harvest winning searches → exact campaign, winning ASINs → product-targeting campaign, negate in the source ad group | `lib/rules/harvest.ts`, `lib/create-campaign.ts` |
| Bids toward target ACoS, ±20% a step, never past break-even, brand terms protected | `lib/rules/bids.ts`, `lib/rules/breakeven.ts`, `lib/rules/brand-split.ts` |
| Budgets: shift to winners, pacing when a campaign runs out, day-of-week and day-and-hour budget rules | `lib/rules/budget.ts`, `budget-pacer.ts`, `daypart.ts`, `hourly.ts` |
| Placement boost (top of search / product pages) | `lib/rules/placement.ts` |
| Stock-aware ads (ease ads when stock is low), restock in one tap | `lib/rules/stock.ts`, restock |
| Launch ads for products with none (Amazon's suggested keywords + bids, auto + keyword campaign) | `lib/launch.ts` |
| Campaign structure / tidy (names, portfolios, idle campaigns) | `lib/rules/structure.ts`, `tidy.ts` |
| Surge and season calendar | `lib/rules/surge.ts`, `lib/season.ts` |
| Listings: keyword/title/bullet fixes, suppressed listings, A+ drafts, images | `lib/listings.ts`, image studio |
| Buy Box / price match / aged stock (Reseller) | `lib/repricer.ts`, `docs/RESELLER.md` |
| Results judged on 14+ days and enough clicks, attribution lag left out (Dec 8) | `lib/rules/results.ts` `JUDGE` |

## Gaps a pro manager would expect (ranked by money for a $3K+/mo ad account)
1. **Organic vs paid cannibalization.** Where a product already ranks top 3 organically for a search, ads on that search often buy sales you'd get free. Pro move: lower bids there and watch total sales. Needs Brand Analytics Search Query Performance (impression/click share per search) or a rank source. *Not built.*
2. **Search Query Performance (Brand Analytics) for keyword choice.** Share of clicks and purchases per search vs the market: finds searches where the listing converts above market (push) or below (fix listing first). *Not built; DataDoe availability to check.*
3. **Auto campaign targeting groups.** Separate bids for close match / loose match / substitutes / complements; pros cut loose/complements early. *Not built.*
4. **Brand defense.** Product-targeting campaign on your own ASINs so competitors can't take your detail-page ad slots; cheap, usually low ACoS. *Not built.*
5. **Sponsored Brands and Sponsored Display.** Rocco reads SB history but only manages Sponsored Products. SB video/headline search is where many $10K+/mo brands spend 20–30%. *Not built.*
6. **Best child ASIN in the ad.** Advertise the variation that converts best (by size/colour), not whatever was set up first. *Not built.*
7. **Category targeting with refinements** (price band, star rating) to conquest weaker listings. *Not built.*
8. **Returns and rating drops** feeding ad decisions (pause ads on a SKU whose return rate or star rating just fell). *Not built.*

## Suggested next build order
1, 4, 3 first: no new data source needed except (1), and (4) and (3) are small. Then 2 and 5. Praveen to choose.

## Keywords to rank for (Dec 13)
Built: `lib/rules/rank.ts` (R = Brand Analytics popular searches that fit a product, K = Amazon's suggested keywords you don't bid on), data in `lib/rank-data.ts`, apply `createRankCampaign` (lib/pro-apply.ts). Weekly with the pro checks. Needs Brand Analytics switched on in DataDoe for R codes; K codes need only Ads.
