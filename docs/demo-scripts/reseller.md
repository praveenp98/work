# Demo: Rocco Reseller (Buy Box, aged stock, sourcing check, invoice vault)

- **Status:** `prices` = **dry-run** (Buy Box price match and aged-stock price drops / removals passed Amazon's dry-run checks; not yet run live). The Buy Box check, the sourcing ROI check and the fee quotes are **live reads**. The invoice vault never touches Amazon (works on uploaded files). The free public sourcing check is hidden.
- **Must be true:** match price never goes below your min, never above your max, never raises; no min, no button; a repricer (ticked or spotted) switches the card to read-only with the reason; sourcing verdict Buy = ROI ≥ 30% and ≥ $3 a unit, no fee quote = Skip; no sales rank or velocity (the official APIs don't give it); removal orders can't be undone once Amazon starts them; no Keepa, no scraping.
- **Plans:** Rocco Reseller $99/mo or $990/yr; also Hire Rocco, Agency. **Length:** 50 s.
- **Hook:** "You lost 3 Buy Boxes overnight. Here's why."

## Script

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "Three Buy Boxes lost overnight. Rocco checked every in-stock SKU this morning." | Made-up workspace → Today → "Buy Box & stock" card |
| 0:05–0:16 | "Won, shared or lost, and the price that would win it back, kept inside the minimum and maximum you set. No minimum, no button." | Lost SKU row: featured price, your min, the match price |
| 0:16–0:24 | "Already run a repricer? Rocco spots it and goes read-only. It tells you why you're losing instead of fighting your repricer." | A "Read-only · repricer" row with its reason |
| 0:24–0:32 | "Stock aging into Amazon's fees? Drop the price, or send it back, before the surcharge." | Aged stock rows with Amazon's estimated fee |
| 0:32–0:43 | "Before you buy: paste ASINs and costs. Profit and ROI from Amazon's own fee quote. Buy, thin or skip." | /w/<token>/sourcing: paste 3 lines → verdicts |
| 0:43–0:50 | "Ninety-nine dollars a month. Price changes are checked with Amazon first and haven't run on a customer account yet. rocco.works slash reseller." | End card |

## Optional 10 s add-on: invoice vault
"Upload your supplier invoices. Claude reads them, matches lines to your ASINs, and shows where you sold more than you can prove you bought. One PDF pack per ASIN for Account Health." → /w/<token>/invoices with made-up invoices (never a real supplier's).

## Don't
- Don't press Match, Match all, Drop or Remove on screen.
- Don't show real supplier invoices or a real seller ID.
- Don't claim sales rank or "how fast it sells".
