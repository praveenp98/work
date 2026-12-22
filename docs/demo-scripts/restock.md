# Demo: one-tap restock plan

- **Status:** **not yet run live.** Not in lib/status.ts by name; the file's header counts every write other than bids and negatives as dry-run only. First live test (docs/RESTOCK.md): 1 SKU, small quantity, check it in Send to Amazon, cancel from Rocco. Also unverified: that an API-made plan can be finished in Send to Amazon.
- **Must be true:** quantity pre-filled for about 60 days of sales minus stock on hand and inbound, editable; Rocco creates the shipment plan only (what and how many); boxes, weights, carrier and labels stay in Send to Amazon; Cancel plan works before shipments are confirmed; not in Brazil.
- **Plans:** Hire Rocco, Agency, Rocco Reseller. **Length:** 30 s.
- **Hook:** "Two products run out in 12 days. Ads are still spending on them."

## Script

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "Two products run out in twelve days, and your ads are still spending on them." | /demo → Today → restock job |
| 0:05–0:15 | "Rocco works out how many to send for about sixty days of sales, minus what's in stock and already on its way. Change any number." | Editable quantities |
| 0:15–0:24 | "One tap creates the shipment plan in Amazon. Boxes, weights and labels you finish in Send to Amazon, because only you know them." | The "Create shipment plan" button (don't press) |
| 0:24–0:30 | "Built and checked. Not yet run on a customer account." | End card |

## Don't
- Don't press Create on screen, and don't show a plan "created in Amazon" until the live test.
- Don't say "the whole shipment in one tap".
