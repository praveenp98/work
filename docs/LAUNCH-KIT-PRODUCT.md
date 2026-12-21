# Launch kit (product 2 of docs/PLAN-3-PRODUCTS.md), built Dec 21, 2026

For a product that isn't on Amazon yet: listing copy, listing images and an A+ page from the seller's photos (the image studio, already built), plus two new pages around them: **Your first 90 days** and **Before you ship**. Once the product is live and the account is connected, the seller confirms the match and puts the kit on the listing, one tap per part, with Undo.

## What's where
| Piece | File |
|---|---|
| Pure plan + checklist + saved-kit helpers | `lib/launch-kit.ts` (`ninetyDayPlan`, `beforeYouShip`, `newKit`, `kitText`, `titleMatch`, `matchKit`), tests `lib/launch-kit.test.ts` |
| Saved kits | `ws.launchKits` (max 20), API `app/api/w/launch-kit/route.ts` (save / delete / link / unlink; no Amazon, no AI) |
| Kit page | `app/w/[token]/launch-kit/page.tsx`: tabs per kit, form (`components/launch/KitForm.tsx`), copy, images, Download all (`components/DownloadAll.tsx`), review link (lib/review.ts), 90 days, checklist, print view (`components/launch/PrintButton.tsx` + `@media print`) |
| Public page | `app/launch/page.tsx`: what you get, free 90-day plan + checklist from a GET form (no account, no AI), FAQ + JSON-LD, in the sitemap |
| Hand-off | Kit page matches the kit to a connected product by title words (≥ 0.6) → "Yes, this is it" saves `kit.live`; Products page `?kit=<id>` shows `components/launch/KitLive.tsx`: "Put the title / bullets / search terms live" each call the existing `/api/w/products` ops (`writeListingField`, verified write, Undo via `undoListingEdit`); images and A+ go through the image studio for that SKU (existing publish + Undo); launch campaigns through the existing "Launch ads" on that product |
| Connector | `launch_plan` (read only) in `lib/mcp/launchTools.ts`, registered in `lib/mcp/server.ts`, row on /connector, test `lib/mcp/launchTools.test.ts` |
| Menu | "Launch kit" under More for brands and agencies (`lib/dash-nav.ts`); not for Rocco Reseller |
| Styles | `app/launch-kit.css` (design tokens only) |

## The 90-day plan (pure, dated from the launch date)
- Launch day: listing live with the kit; the two launch campaigns `lib/launch.ts` builds (auto at half of the $20/day launch budget; Amazon's suggested keywords as exact, top 5 also broad, bids capped at $3); launch coupon "if your product is eligible" (Seller Central shows eligibility and the fee); Vine "if eligible" with Brand Registry, otherwise "apply for Brand Registry".
- Day 7 and 14: block wasted searches (`negatives`); day 14: winners into their own exact campaign (`new_campaign`), the same 14-day hand-over lib/launch.ts describes.
- Day 10: Request a Review button (never pay for reviews).
- Day 28: bids (`bids_down`) and budgets (`budget_up`); day 30: restock (`restock`) and first listing check from real searches (`listings`); day 56: `bids_up`; day 84: launch review.
- The first gifting or sale moment in the marketplace inside the 90 days (lib/season.ts): budgets ready a week before, coupon live 5 days before (the lib/promos.ts rule).

## Before you ship
Barcode (or GTIN exemption), Brand Registry, category approval (flags categories where Amazon often asks), children's products (US: CPSC testing + Children's Product Certificate; elsewhere safety markings), dangerous goods (batteries, aerosols, flammables), safety and label documents (food, supplements, skin), listing text check (lib/listing-compliance.ts: blocks first), FBA unit labels and prep. Wording stays general where Amazon's rules vary: "Seller Central tells you".

## Money
No new product or price. Copy, images and A+ use the studio exactly as today: Hire Rocco / Agency include 10 listings (lib/makeover.ts), extra listings $19; the image studio needs a paid plan and a connected Seller Central account. The plan and checklist are free (public page and the kit page). **The proposed $49 one-time kit price (docs/PLAN-3-PRODUCTS.md §4) waits for Praveen's yes.**

## Not done (and why)
- No anonymous image making: the studio needs a workspace with a connected account and a paid plan (spend limits and image costs live there). The public page gives the plan and checklist free and sends people to connect.
- The kit doesn't create campaigns itself: "Launch ads" on the Products page is the one path (dry run, approval, pause = undo).
- No automatic match: the seller confirms "Yes, this is it" before any part can go live.

## Dec 21, 2026 (night 5): strategic 90-day plan
- Every step is titled "Day N" (no more week/day mix), in 4 phases: Launch (0–14), Learn (15–30), Grow (31–60), Profit (61–90). 22 steps: bid ceiling, auto + exact, coupon, Vine, impressions check, negatives at ~2× clicks per sale (days 7 and 28), review requests, harvest + real CVR (14), competitor targets ≥5% cheaper (21), steady ACoS + restock + listing check (30), brand defense (35, Brand Registry), placements (45), push winners (56), rank campaign (60), budget rule by hour (75), 84-day review, season steps.
- **Bid ceiling worked backwards** (`launchBids`): price × 7% launch conversion × 35% launch ACoS (or break-even if lower). $38 → $0.93 exact, broad 70%, auto/product 80%, floor $0.20, cap $3. From day 31 target ACoS 25% (or 70% of break-even). Optional "profit before ads %" field tightens it. The Products page launch uses the same ceiling (`planLaunch` cap).
- After the plan starts: "Where you are" (day, phase, next 3 steps, overdue), plan-at-a-glance card, and a tick per step (`op: done`, saved in `kit.done`).
