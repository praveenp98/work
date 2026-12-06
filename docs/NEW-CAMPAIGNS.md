# New campaigns Rocco builds

Updated Dec 6, 2026. Every step goes through DataDoe, is dry-run first (free) and needs the seller's tap.

## 1. Winners → their own campaigns (dashboard job "New campaigns")
- Searches that sell in auto/broad/phrase → **exact keyword campaign** ("Rocco · Exact winners · date").
- Competitor ASINs that sell (product targeting / auto) → **product-targeting campaign** ("Rocco · Product winners · date"), targets `PRODUCT_EXACT` on the ASIN. Separate campaign because Amazon doesn't mix keyword and product targets in one ad group.
- Each winner is then blocked in its old ad group (negative exact / negative product) so the two don't bid against each other.
- Budget $5 per winner per day, clamped $10 to $50 per campaign. Bid = Amazon cost per click × 1.1.
- Code: `lib/create-campaign.ts` (`createExactCampaign`, `targetBody`), route `app/api/w/create-campaign`.
- Also new: wasted competitor ASINs (negative product) are now one tap in "Block wasteful searches" (`lib/apply.ts`).

## 2. Launch ads for a product with no ads (Products page)
- Shows as "No ads · Launch ads →" on any product with sales or stock and zero ad spend in 30 days. Before building, Rocco checks the ads data: if any enabled ad group already advertises the SKU/ASIN, it refuses.
- Rocco asks Amazon for suggested keywords for that ASIN (`AMAZON_ADS_SP_TARGET_RECOMMENDATIONS_FIND`, a read) and shows them with Amazon's suggested bids (middle of the range, $0.20 to $3 cap). The seller unticks anything that isn't theirs (e.g. another brand's name) and sets the daily budget (default $20, $10 to $200, split in half).
- One tap builds:
  1. **Auto campaign** (`autoCreationSettings.autoCreateTargets`), default bid = middle of the top 5 suggested exact bids.
  2. **Keyword campaign**: up to 12 suggested keywords as exact + the top 5 as broad (research).
- Undo: "Pause these campaigns" (one `AMAZON_ADS_CAMPAIGNS_UPDATE` to PAUSED). Record kept in `ws.amazon.launches` with a 14-day check date; after that the normal daily jobs (harvest, negatives, bids) take over.
- Code: `lib/launch.ts`, ops `launch_plan` / `launch` / `launch_pause` in `app/api/w/products/route.ts`, UI `LaunchPanel` in `components/dash/ProductsStudio.tsx`. Counts as 2 against the 10-campaigns-a-day safety limit.

## Checked
- Dry runs (Dec 6, Habit Nest): product target, negative product, auto campaign with `autoCreationSettings` all VALIDATED. Live read of keyword suggestions for ASIN 0998656186 returned keywords with cents bids (e.g. "fitness journal" exact 55¢).
- **Not yet run live.** Dry runs check the request format, not Amazon's final answer. First live run = Praveen's tap on Habit Nest.

## Not built yet
- Sponsored Brands / Sponsored Display launches (need logo, headline, creative approval).
- Category targeting; restructuring existing campaigns.
