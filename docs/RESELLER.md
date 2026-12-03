# Rocco for resellers (arbitrage + wholesale)

Built Dec 3, 2026 for the Rocco Reseller plan ($99/mo, $990/yr, `lib/tier.ts`). **Both plans get these features** (full-plan brand owners also lose Buy Boxes to hijackers and pay aged-stock fees). Code: `lib/reseller.ts` (pure, tested in `lib/reseller.test.ts`), `lib/reseller-amazon.ts` (DataDoe calls), routes `app/api/w/reseller/*`, UI `components/dash/Reseller*.tsx`, page `/w/<token>/sourcing`.

Hard rule 6: every input is an official Amazon API through DataDoe (exports + Actions). No scraping, no Keepa. Every change needs the seller's tap, runs a DataDoe dry run first, uses an idempotency key, and is logged in the change log. Free audits and lapsed teams are refused (`hasAccess`).

## 1. Buy Box job (Today page, "Buy Box & stock" card)
- **Which SKUs:** up to 20 in-stock SKUs from FBA Inventory Health, likely losses first (Amazon's daily snapshot shows our price ≠ featured price), then by units sold.
- **Check:** one `AMAZON_LISTINGS_COMPETITIVE_SUMMARY_FIND` for those ASINs. Amazon rotates the featured offer by shopper segment (Prime / non-Prime / default) with a page-view share each; Rocco sums the share where the seller's own offer is featured: **won** ≥ 95%, **shared** > 0, **lost** = 0, **none** = Amazon shows no featured offer at all. The seller's own Amazon seller ID comes from the inventory report (`marketplace_seller_id`).
- **Match price** = the winning offer's landed price (price + shipping) minus our own shipping (0 on FBA), clamped to the seller's **min / max per SKU**. Never below min, never above max, never a raise, never without a min ("Set your minimum price first" disables the button).
- **Min:** the seller's own (Min / max prices table on the card), else **break-even** when the cost per unit is known (typed in the table, or COGS from the profit table): one `AMAZON_LISTINGS_FEES_ESTIMATE` at the featured price → break-even = (cost + FBA fee) ÷ (1 − referral %).
- **One tap** → `AMAZON_LISTINGS_PRICING_UPDATE` `{ changes: [{ sku, price }] }`: dry run, then live with an idempotency key, logged as a `price` change with the old price. **Undo** (on the card and in the change log) sets the old price back with the same action.
- Extra guards: refuses more than 50% off in one go, the same SKU + price twice in 10 minutes, and anything past the team's daily write limit.
- Cached 6 hours per account. Rocco Reseller teams also get a morning check (cron, before the daily text, ≤ 90 s).

## 2. Aged stock before storage fees
- From the same FBA Inventory Health rows the daily pull already exports (columns added to the existing export: no extra tokens): units 181–270, 271–365, 366+ days; Amazon's estimated aged-inventory surcharge (`estimated_ais_*`) + storage next month; Amazon's own recommendation (removal, outlet deal, price).
- Per SKU: **Drop price 10%** (never below min; needs a min) via the same pricing update, undoable. Or **Remove…**: units (default Amazon's recommended removal quantity, else every unit past 180 days, never above available), and what happens: send back (to the restock ship-from address), dispose, liquidate. The seller ticks "I understand this can't be undone once Amazon starts it" → `AMAZON_FBA_REMOVAL_ORDERS_ADD` (dry run → live). Logged; **not undoable** (cancel in Seller Central while pending). One removal per SKU per day.

## 3. Sourcing ROI check (`/w/<token>/sourcing`)
- Paste or upload lines of ASIN, buy cost, prep per unit, inbound shipping per unit (≤ 50 per check, 10 checks a day per team).
- One competitive summary (sell price = featured offer landed price, else lowest new offer) + one fees estimate at that price (FBA). Profit = sell − fees − cost − prep − shipping; ROI = profit ÷ (cost + prep + shipping); margin = profit ÷ sell.
- Verdict: **Buy** ROI ≥ 30% and ≥ $3 a unit; **Skip** loses money or ROI < 10%; **Thin** in between. No fee quote → Skip (never a guess). Flags Amazon itself on the listing. CSV download.
- Honest: no sales rank or velocity (the official pricing and fee APIs don't give it for products you don't sell). Not included: storage, aged surcharges, returns, taxes, inbound placement fees.

## 4. Morning text line
`lib/datadoe-sync.ts tellTeam` adds one line when there's something, e.g. `📦 3 Buy Boxes lost · 2 SKUs out in 5 days · 40 units aging into fees`. Teams with no ad jobs (most resellers) still get it. Uses the stock snapshot (≤ 48 h) and the Buy Box check (≤ 26 h).

## DataDoe Actions to switch on (DataDoe → Settings → Actions)
| Action | Kind | Used for |
|---|---|---|
| `AMAZON_LISTINGS_COMPETITIVE_SUMMARY_FIND` | read | Buy Box check, sourcing sell price |
| `AMAZON_LISTINGS_FEES_ESTIMATE` | read | break-even min, sourcing fees |
| `AMAZON_LISTINGS_PRICING_UPDATE` | write | Buy Box match, aged price drop, undo |
| `AMAZON_FBA_REMOVAL_ORDERS_ADD` | write | aged-stock removal |
(`AMAZON_LISTINGS_FEATURED_PRICE_ESTIMATE` was checked too but isn't used: it returned `OFFER_NOT_FOUND` for a SKU with no featured offer and the competitive summary already has what the job needs.)

## Shapes verified on Habit Nest (Dec 3, 2026)
- Live **reads**: competitive summary (own and other sellers' ASINs), featured price estimate, fees estimate (own SKU, own ASIN, and an ASIN this account doesn't sell). Fixtures: `fixtures/datadoe-competitive-summary.json`, `fixtures/datadoe-fees-estimate.json`, `fixtures/fba-inventory-health.csv`.
- **Dry runs only** (no live write was ever sent): pricing update `{ changes: [{ sku, price }] }` (minPrice/maxPrice/currency fields are rejected); removal `{ removalOrders: [{ merchantRemovalOrderId (≤ 10 letters/digits), removalDisposition: "return"|"dispose"|"liquidate", items: [{ sku, sellableQuantity, unsellableQuantity }], + for return: contactPhoneNumber, address { name, addressLine1, addressLine2?, city, stateOrRegion, postalCode, countryCode } }] }`.
- **Not verified:** a live price change, its undo, and a live removal order (what Amazon returns, how long it takes). First real test: one price on a Habit Nest SKU, then Undo, with Praveen watching.

## Costs (DataDoe tokens; read Action 0.5 per ≤ 100 items, write 3, export 2, dry runs free)
- Stock + aged data: **0 extra** (rides the daily inventory export).
- Buy Box: 0.5 token per check (+0.5 when break-even is needed). Reseller teams: 1 morning check a day ≈ 15–30 tokens/month (~$1). Dashboard checks are cached 6 h and capped (8 reads a day per team, a manual stock refresh is an export = 2 tokens).
- Sourcing: 1 token per check (≤ 50 ASINs), ≤ 10 a day per team.
- Each approved price change or removal: 3 tokens.
