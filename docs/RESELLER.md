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

## 5. Repricer awareness (Dec 3, review item 17; `lib/repricer.ts`)
- **Why:** an approved price goes through the Listings API. A repricer (Amazon's Automate Pricing or a third-party tool) overwrites it within minutes, so a one-tap match would look broken.
- **No official signal:** SP-API has no Automate Pricing endpoint; none of DataDoe's 103 Action types reads repricer rules (`lib/doe-actions-data.ts`: only `AMAZON_LISTINGS_PRICING_UPDATE`, `_FEES_ESTIMATE`, `_FEATURED_PRICE_ESTIMATE`, `_COMPETITIVE_SUMMARY_FIND` touch pricing); DataDoe `/exports/sources` searched live on Habit Nest for "pricing", "automate pricing", "price", "repricer", "offers", "buy box" returned profit tables, `amazon_listings_audience_pricing`, `amazon_item_offers`, `amazon_competitive_summaries`, `amazon_notifications_pricing_health` (featured-offer ineligible because of price) and `amazon_notifications_any_offer_changed` (offer/Buy Box changes): nothing says "a repricer is on". So Rocco works it out from evidence.
- **Price history:** per account and SKU, ≤ 14 points, stored only when the price changes (`ws.reseller.history`). Sources: every live Buy Box check (our own offer's price in the competitive summary) and every price Rocco sets (single match, match all, aged drop, Undo), marked `by: "rocco"`. The FBA Inventory Health price is NOT used: it lags up to a day and would look like a flip next to a live read.
- **Suspected** when the SKU's own price changed ≥ 2 times in 48 h without Rocco, or moved away from a price Rocco set within 24 h of setting it ("changed back" when it returns to the old price). Or the team ticks **"I use a repricer"** (Min / max prices panel; per Amazon account, `ws.reseller.repricer`): every SKU.
- **Read-only mode** on the Buy Box card for those SKUs: no Match button, a "Read-only · repricer" tag, the evidence, and why it keeps losing from data Rocco already has (no new reads): price above the featured offer (by how much) · at your min price floor · no featured offer at all / our offer not among the offers Amazon returned · you ship FBM and the winner is FBA · listing inactive/incomplete in the listings snapshot (first look, `ws.amazon.firstLook[acc].status`) · price already matches (Amazon picks on something else). The price route refuses a Buy Box match on a read-only SKU (409) and match all skips it. Aged-stock price drops are not blocked (a repricer would overwrite those too; the seller decides).

## 6. Scale (Dec 3, review item 18; `lib/reseller-bulk.ts`)
- **Match all N within your min/max** (Buy Box card, when ≥ 2 SKUs can be matched): one tap + a confirm approves the list the seller saw. `POST /api/w/reseller/price/bulk` re-checks each SKU (`checkPriceWrite`), then per SKU: DataDoe dry run → live `AMAZON_LISTINGS_PRICING_UPDATE` with its own idempotency key → one change-log entry (own Undo). Skipped with the reason: repricer read-only, no min, no match inside min/max (e.g. featured below min), same SKU + price in the last 10 min, past the daily write limit (`LIMITS.writes`, counted per SKU). Waits ≤ ~10 s per SKU for Amazon (then "still applying"), stops starting new ones after 4 min.
- **Min/max by rule** (Min / max prices → "Set min / max by rule"): min = the price where (price − Amazon fees − buy cost) ÷ buy cost = X%: from one fee quote, rate = referral ÷ price, fixed = total − referral, **min = (cost × (1 + X) + fixed) ÷ (1 − rate)** (X = 0 is break-even). Max = min × Y, or today's price × Y (never below min), or not set. One `AMAZON_LISTINGS_FEES_ESTIMATE` for ≤ 100 SKUs with a known cost (0.5 token, counts against `resellerReads`), preview table first, Save writes only min/max (merge).
- **CSV import** (Min / max prices → "Import costs / min / max"), read in the browser, preview before saving. Template: `sku,asin,cost,min,max` (download link in the panel). Headers matched case-insensitively (spaces/underscores ignored): SKU = `SKU`, `Seller SKU`, `seller-sku`, `MSKU`, `Merchant SKU`; ASIN = `ASIN`, `asin1`; cost = `Cost`, `Buy Cost`, `Unit Cost`, `COGS`, `Cost per unit`, `Buy price`; min = `Min`, `Min Price`, `Minimum Price`, `Minimum`; max = `Max`, `Max Price`, `Maximum Price`, `Maximum`. Comma, tab, semicolon or pipe. Matched by SKU (any case), else by ASIN (an ASIN under several SKUs updates all). Lines with a non-price value or min > max are listed and left out; unmatched rows are listed. Saving merges (blank cells keep what's there).
- **Where costs live:** `ws.reseller.rules[acc][sku].cost` (Buy Box break-even and the rule read them; the profit table's COGS is the fallback). Optional tick "Also use these costs in profit per product" sends them to DataDoe's COGS (the existing `/api/w/products op:"cogs"`, effective 180 days back). Off by default: it restates past profit.

## 7. Free sourcing check, no login (Dec 3, review item 19)
- `/free/sourcing-roi-check` (server-rendered, WebApplication + FAQPage JSON-LD; on /free, sitemap, llms.txt **only while `ROCCO_PUBLIC_SOURCING_ACCOUNT` is set**, `lib/public-sourcing.ts`). Same checker component and the same logic as the in-app check (`sourcingResults`), ≤ 10 lines, US marketplace, CTA to /reseller.
- `POST /api/free/sourcing`: real tap only (`x-rocco-tap`, Origin from rocco.works, no bot user agent), **5 checks a day per IP and 200 a day for the whole site** (`allowShared`, across servers). Bad input doesn't use a check.
- **Env `ROCCO_PUBLIC_SOURCING_ACCOUNT`**: a DataDoe sellerOrVendorId whose Amazon API quota and DataDoe tokens the free tool uses (competitive summary + fee estimates need a seller account). **Stays unset (Praveen, Dec 3):** his own or client accounts never power public tools; set it only when a dedicated account exists, then redeploy (/free, sitemap and llms.txt are built static). Unset → the tool is hidden from /free, the sitemap and llms.txt, the page is a noindex "coming soon" with links to /reseller and the other free tools, and the route says "temporarily unavailable". Cost: 1 token per check (≤ 200/day → ≤ 200 tokens/day worst case).

## 8. Free audit with Reseller intent (Dec 3, review item 20)
- "See my account free first" on /reseller carries `tier=reseller` (Google: `/api/auth/google?intent=audit&tier=reseller` → sealed state → callback; no Google: `/api/hire {intent:"audit", tier:"reseller"}`). Stored as `ws.audit.tier = "reseller"`. `tierOf(ws)` = `ws.tier ?? ws.audit.tier ?? "full"`, so billing's `ws.tier` wins once they pay.
- Today page for those teams: ad jobs hidden (`visibleProposals`), the Buy Box & stock card read-only: Buy Box lost count, aged stock (units past 180 days + Amazon's estimated fees), stranded and out-of-stock SKUs (listings snapshot), stock running out. Every button (Match, Match all, Drop, Remove, Min / max, Approve) opens the hire sheet with **Start Rocco Reseller · $99/mo** (Reseller checkout); the audit banner says the same.
- Reads: stock usually comes from the audit's one pull; otherwise one stock read and one Buy Box check, `LIMITS.auditReads` = 3 for the whole audit, no refreshes. Writes stay 402.

## Published Dec 3 (repricer copy)
Approved by Praveen and live on /reseller (FAQ + FAQPage JSON-LD, and the note under "Buy Box lost: match in one tap").
- **FAQ, "What if I already use a repricer?"**: "Keep it. Rocco won't fight it. Tick "I use a repricer" (or Rocco notices when your price keeps changing without it) and the Buy Box card switches to read-only: no match buttons, just why each SKU is losing: your price vs the Buy Box, your min floor, FBM vs FBA, no Buy Box at all, or an inactive listing. So you know what to change in your repricer. Aged stock, restock, stranded stock and the sourcing check work as usual."
- **One-line feature note:** "Already run a repricer? Rocco spots it and switches to read-only, showing why you're losing the Buy Box instead of fighting your repricer."

## 9. Invoice vault (`/w/<token>/invoices`, Dec 8)
Upload supplier invoices and retail receipts (PDF/JPG/PNG). Claude reads each one; lines match to your ASINs (fix any by hand); each ASIN shows units sold (30 days) vs units invoiced (365 days) and a gap. "Download pack" = one PDF per ASIN (cover page + originals, unedited) to upload in Account Health. No retailer logins. Files private until deleted. Code: `lib/invoices.ts`, `lib/invoice-pack.ts`, `app/api/w/invoices/*`. Next: a forwarding email address.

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
- Each approved price change or removal: 3 tokens (match all: 3 per SKU changed).
- Min/max by rule: 0.5 token per preview (≤ 100 SKUs). Free sourcing check: 1 token per check, ≤ 200 a day. Reseller-intent audit: ≤ 3 reads per audit.
