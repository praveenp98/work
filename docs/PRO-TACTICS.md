# Pro tactics: what Rocco does vs what a top PPC manager does (Dec 8, 2026)

Checked against the code (`lib/rules/`, `lib/jobs.ts`, `lib/launch.ts`, `lib/create-campaign.ts`), not against the marketing copy.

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
