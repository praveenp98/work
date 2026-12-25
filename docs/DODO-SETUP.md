# Dodo Payments setup for Rocco (Nov 17, 2026)

**Why Dodo:** Polar/Stripe don't onboard Praveen as an individual in India. Dodo Payments is a merchant of record that works for individuals, and TrustMRR verifies revenue with a Dodo API key (rule 5 OK). Polar products created earlier are unused; archive them in Polar.

All plans are **one-time payments** (count in full for the contest).

## Status (Nov 17, single plan — done by Claude via the Dodo API)
- **One live product: "Hire Rocco"** (renamed Nov 17 from Rocco Founding Lifetime) `pdt_0Ns7dcv01gDgTlIQC1O1b`, starts $99 one-time, license keys ON, tax category SaaS. Default in `lib/payments.ts`.
- The 4 earlier products (Holiday/Seller/Pro/Agency) are **archived**.
- **Price ladder (removed Nov 25, 2026; prices are flat now):** was +$10 every 5 sales, cap $499 (`lib/pricing.ts`). The site counts succeeded payments from the Dodo API and PATCHes the product price automatically (on page render, cached 60s, and on every Dodo webhook).
- **Praveen must add in Vercel:** `DODO_API_KEY` (same key; server-only). Without it the site shows $99 and the price never steps up.
- **Praveen must add in Dodo → Webhooks:** endpoint `https://rocco.works/api/dodo/webhook`, events payment.succeeded (+ refund events). The body isn't trusted; it only triggers a re-count.
- Verified live from the sandbox: payments count (0), price read, sync, license check (fake key rejected).
- Left: KYC/payouts (in review ~72h), support email on the business, one real purchase + refund, TrustMRR connection.

## 1. Products (reference)
| Product | Price (USD, one-time) | License keys | Env var for its product ID |
|---|---|---|---|
| Rocco Holiday Pass | $99 | ON, expiry **75 days** (≈ through Jan 31, 2027 from a Nov 17 purchase) | `DODO_PRODUCT_HOLIDAY` |
| Rocco Seller (Founding Lifetime) | $149 | ON, no expiry | `DODO_PRODUCT_SELLER` |
| Rocco Pro (Founding Lifetime) | $299 | ON, no expiry | `DODO_PRODUCT_PRO` |
| Rocco Agency (Founding Lifetime) | $399 | ON, no expiry | `DODO_PRODUCT_AGENCY` |
Description footer on each: "Self-serve software. Not affiliated with Amazon."
Activation limit: leave unlimited (Rocco checks keys with `/licenses/validate`, not activations).

## 2. Wire it up
- Copy each product's ID (`pdt_…`) into Vercel env vars above. IDs aren't secret, so you can also paste them in chat and Claude will set them as defaults in code.
- `DODO_MODE=live` (use `test` with test-mode products while trying it out; it switches checkout to test.checkout.dodopayments.com and validation to test.dodopayments.com).
- Checkout = static payment link `https://checkout.dodopayments.com/buy/<pdt_id>?quantity=1&redirect_url=https://rocco.works/thanks?plan=<plan>`, built by `lib/payments.ts`. Pricing page buttons switch on automatically once IDs are set.
- License check = public `POST https://live.dodopayments.com/licenses/validate {license_key}` → `{ valid }`. No API key needed; used by the website unlock box and the MCP `activate_license` tool.

## 3. Before taking money
- Complete Dodo KYC + payout (bank account) so payouts work.
- Test purchase in test mode with a test card → receipt email shows a license key → paste it in Rocco (`activate_license` in chat, or the Ad Roast unlock box) → unlocks.
- Connect Dodo to TrustMRR (Dodo API key, read-only) so revenue counts as verified.
- Optional later: webhook `payment.succeeded` → auto-email onboarding (not needed for v1).

## Price steps (real deadlines)
Edit prices on Nov 27, Dec 1 and Dec 16 (Praveen approves each change).


## Product setup: yearly $1,190 + monthly $119 (Nov 22, paste into Dodo)
Until both IDs are in Vercel, checkout falls back to the older `DODO_PRODUCT_ID` product.
1. **Dodo → Products → Add product → Subscription.** Name **Rocco · Yearly**. Price **$1,190 USD**, billed **every 1 year**, no trial, no discount. Tax category: SaaS / digital services. License keys: off.
   - **Description (this is the text buyers see on Dodo's payment page):**
     > Rocco: real work without the fluff. Connect Seller Central and Amazon Ads once; every morning Rocco finds the fixes worth making, you approve, and he makes the change in Amazon and checks the result a week later. Whole team, unlimited brands. 2 months free vs monthly.
     > **If you don't like the fixes I give you, ask for your money back. 14-day guarantee.**
     > Self-serve software, not affiliated with Amazon.
2. **Add product → Subscription** again. Name **Rocco · Monthly**. Price **$119 USD**, billed **every 1 month**, no trial. Same tax category and description (without "2 months free vs monthly"), keeping the guarantee line.
3. Open each product and copy its ID (starts with `pdt_`).
4. **Vercel → rocco.works project → Settings → Environment Variables (Production):**
   - `DODO_PRODUCT_ID_ANNUAL` = the yearly product's ID
   - `DODO_PRODUCT_ID_MONTHLY` = the monthly product's ID
   - Delete `DODO_DISCOUNT_CODE` if it's there (no longer used).
   - Then **Deployments → latest → Redeploy**.
5. Test: rocco.works → Connect Amazon → pick Yearly → checkout must say $1,190/year; back, pick Monthly → $119/month. Pay once with a real card, then refund yourself (step 7) to check the full loop.
6. Webhook: no change (same endpoint, both products count as hiring Rocco).
7. **Money-back guarantee (14 days):** refunds are manual. Dodo → Transactions → the payment → **Refund** (full), then cancel the subscription in Dodo → Subscriptions. Refunds reduce hackathon profit; log each one in docs/PROGRESS.md.
8. **Brand (Dodo → Settings → Business / Branding):** logo https://rocco.works/rocco-avatar.png, name Rocco, brand color #1f6feb, support email human@rocco.works. The checkout layout itself is Dodo's.

## Rocco Reseller products (Dec 3, 2026): created by Claude via the Dodo API
**Done Dec 3:** Rocco Reseller · Yearly `pdt_0NtHcC9aLDNaqPKNUo6P0` ($990 every 1 year) and Rocco Reseller · Monthly `pdt_0NtHcCEecndeQDIHF9oDD` ($99 every 1 month), USD, SaaS tax, no trial, localized pricing on (same as Hire Rocco). Both IDs set in Vercel (Production) as DODO_PRODUCT_ID_RESELLER_ANNUAL / _MONTHLY. Steps below kept for reference.

Second, smaller product for arbitrage and wholesale sellers (docs/PRICING-MODEL.md). Until both IDs are in Vercel, /reseller shows "Opening very soon, email human@rocco.works" and no checkout button (never a broken link); `/api/health` says which one is missing.
1. **Dodo → Products → Add product → Subscription.** Name **Rocco Reseller · Yearly**. Price **$990 USD**, billed **every 1 year**, no trial. Tax category: SaaS / digital services. License keys: off. Localized pricing: your call (the site shows USD only for Reseller).
   - **Description:**
     > Rocco Reseller: for Amazon arbitrage and wholesale sellers. Every morning: Buy Box lost with a one-tap price match inside your min and max, aged stock before storage fees, restock in one tap, out of stock and stranded alerts, profit per SKU and a sourcing ROI check. You approve every change. 2 months free vs monthly.
     > **Not useful? Ask for your money back. 14-day guarantee.**
     > Self-serve software, not affiliated with Amazon.
2. **Add product → Subscription** again. Name **Rocco Reseller · Monthly**. Price **$99 USD**, billed **every 1 month**, no trial. Same description without "2 months free vs monthly".
3. Copy each product's ID (`pdt_...`).
4. **Vercel → rocco.works → Settings → Environment Variables (Production):**
   - `DODO_PRODUCT_ID_RESELLER_ANNUAL` = the Reseller yearly product's ID
   - `DODO_PRODUCT_ID_RESELLER_MONTHLY` = the Reseller monthly product's ID
   - Then **Redeploy**.
5. Webhook: no change. The same endpoint reads the product: Reseller products set the team's tier to "reseller", Hire Rocco products set "full" (an upgrade from Reseller). Checkout links carry `metadata_tier=reseller`; PostHog `checkout_started`, `paid` and `purchase_completed` carry `tier`. Partner referrals record what was paid ($99 or $990), share unchanged.
6. Test: rocco.works/reseller → Yearly → Google sign-up → checkout must say $990/year; Monthly → $99/month. Pay once, check the dashboard shows Sourcing (no Images / Tidy), then refund yourself.

## Rocco Agency products (Dec 3, 2026): created by Claude via the Dodo API
Six subscription products, one per price band and billing period. Price = the per-account price; the buyer's quantity = Amazon accounts (the checkout link sets `quantity=N`). All USD, tax category SaaS, localized pricing (purchasing power parity) on, no trial, subscription period 20 years (same shape as Hire Rocco and Reseller). Each GET back from the API on Dec 3 matched name, price, interval and description.

| Env var (Vercel, Production) | Product ID | Name | Price |
|---|---|---|---|
| `DODO_PRODUCT_ID_AGENCY_10_ANNUAL` | `pdt_0NtIAUIdAlzDOVkp8dfPB` | Rocco Agency · 10+ accounts · Yearly | $1,788 per account, every 1 year |
| `DODO_PRODUCT_ID_AGENCY_10_MONTHLY` | `pdt_0NtIAUO46YASebs0RZjFT` | Rocco Agency · 10+ accounts · Monthly | $179 per account, every 1 month |
| `DODO_PRODUCT_ID_AGENCY_25_ANNUAL` | `pdt_0NtIAUTLEPaYKrwB8D3Mu` | Rocco Agency · 25+ accounts · Yearly | $1,428 per account, every 1 year |
| `DODO_PRODUCT_ID_AGENCY_25_MONTHLY` | `pdt_0NtIAUY5qWJ2waqCzxZ8Q` | Rocco Agency · 25+ accounts · Monthly | $143 per account, every 1 month |
| `DODO_PRODUCT_ID_AGENCY_50_ANNUAL` | `pdt_0NtIAUdJDVpsQw3Ag7CpP` | Rocco Agency · 50+ accounts · Yearly | $1,188 per account, every 1 year |
| `DODO_PRODUCT_ID_AGENCY_50_MONTHLY` | `pdt_0NtIAUi0o5c4wE6Q8fgVV` | Rocco Agency · 50+ accounts · Monthly | $119 per account, every 1 month |

- **Description** (each): what's included (everything in Hire Rocco on every account, one agency login, named approvals, weekly client report per account, no onboarding calls), "Set the quantity to the number of Amazon accounts (minimum 10)", **"Not useful? Ask for your money back. 14-day guarantee."**, "Self-serve software, not affiliated with Amazon."
- **Checkout:** `https://checkout.dodopayments.com/buy/<band product>?quantity=<accounts>&metadata_ref=<workspace>&metadata_tier=agency&metadata_seats=<accounts>&metadata_plan=annual|monthly[&metadata_partner=…]`. Add-ons from the Account page add `metadata_addon=1` (quantity = accounts added, product = band of the new total).
- **Not verified yet: quantity > 1 on a static link for a subscription product.** Dodo's docs (docs.dodopayments.com) and checkout.dodopayments.com are blocked from this sandbox. The API accepted `POST /checkouts` with `product_cart: [{ product_id: <10+ monthly>, quantity: 12 }]` (session created, no error), which suggests subscriptions take a quantity, but the charged total wasn't visible. **Praveen, first test:** open rocco.works/agency → 12 accounts → Monthly → the checkout must show 12 × $179 = $2,148/month. If it shows $179, the static link ignores quantity: switch checkout to API-created sessions (`POST /checkouts` with `product_cart` quantity, server-side) before selling. Then refund yourself.
- **Webhook:** no change. Billing reads the product (band, billing) and the paid quantity (subscription `quantity`, else the payment's cart line) → `ws.tier = "agency"`, `ws.seats`. Partner referrals record what was paid. PostHog `purchase_completed` carries `plan: "agency"` and `seats`.
- `/api/health` → payments.agencyProducts says which env vars are missing.

## Extra Amazon account product (Nov 22)
- Dodo → Products → Add product → **Subscription**. Name **Rocco · Extra Amazon account**. Price **$49 USD every 1 month**, no trial, localized pricing on.
- Description: "One more Amazon account (marketplace) on your Rocco plan. Cancel anytime."
- Copy the product id → Vercel `DODO_PRODUCT_ID_EXTRA_ACCOUNT` → Redeploy.
- How it works: the dashboard's Amazon accounts card shows "Add an account · $49/mo" when the plan's 3 accounts are in use. Each paid subscription adds one slot while it's active; refund, failure or cancel at period end removes it. Extra accounts don't count as new hires in the paying-customer count.

**Agency checkout uses Checkout Sessions (Dec 3):** Dodo's docs don't confirm `quantity` on static /buy links for subscriptions, so agency links go to rocco.works/api/checkout/agency, which creates a Dodo Checkout Session (`POST /checkouts`, product_cart quantity = accounts, metadata ref/partner/plan/tier/seats, return_url, customer email) and redirects to Dodo's hosted page. Verified: the API accepts the session with quantity 12. Still to see once in a real checkout: the total shows accounts × price (e.g. 12 × $179 = $2,148/month).

## Listing makeover product (Dec 8, 2026): created by Claude via the Dodo API
`DODO_PRODUCT_ID_MAKEOVER` = `pdt_0NtedGM9jgR1BFdJGqoOq` · "Rocco · Listing makeover" · **$19 USD one-time**, tax category SaaS, localized pricing on, no license keys, description with the 14-day guarantee + "not affiliated with Amazon". Set in Vercel (Production + Preview). Each paid makeover adds one credit to the buyer's workspace (`lib/billing.ts`, once per payment id; a refund or dispute removes it). Hire Rocco and Agency include 10 makeovers (`lib/makeover.ts`).


## Rocco Listings, Rocco Logs, Launch kit (Dec 21, 2026): created by Claude through the Dodo API (network secret), ids set in Vercel (production + preview)

Live ids: Listings yearly `pdt_0NuYAo7xiogDZOsliaUfC`, Listings monthly `pdt_0NuYAoD2i1hRqtzv3WAJM`, Logs yearly `pdt_0NuYAoIRP3Y95iRAutWlO`, Logs monthly `pdt_0NuYAoNlXJaChnDHB9vts`, Launch kit `pdt_0NuYAoSiFcwsXIQI88KWg`. Same settings as the earlier products (SaaS tax, purchasing power parity on, no trial, 14-day guarantee line).
Create in Dodo (USD, tax category SaaS, localized pricing on, no license keys, description with the 14-day guarantee + "not affiliated with Amazon"), then set the ids in Vercel (Production + Preview):

| Env var | Name | Price | Type |
|---|---|---|---|
| `DODO_PRODUCT_ID_LISTINGS_ANNUAL` | Rocco Listings · yearly | $490 | subscription, yearly |
| `DODO_PRODUCT_ID_LISTINGS_MONTHLY` | Rocco Listings · monthly | $49 | subscription, monthly |
| `DODO_PRODUCT_ID_LOGS_ANNUAL` | Rocco Logs · per account, yearly | $390 per unit | subscription, yearly, quantity = accounts (checkout min 5) |
| `DODO_PRODUCT_ID_LOGS_MONTHLY` | Rocco Logs · per account, monthly | $39 per unit | subscription, monthly, quantity = accounts |
| `DODO_PRODUCT_ID_LAUNCH_KIT` | Rocco · Launch kit | $49 | one-time |
| `DODO_PRODUCT_ID_EXTRA_VIDEO` | Rocco · Extra brand video | $10 one time | +1 brand video per succeeded payment (`metadata_kind=extra_video`, lib/sb-ads.ts `applyVideoPayment`), back on refund/dispute; PPP off (render costs about $3.23). Live id `pdt_0NuagcL9p6Dq4ESAaq9a1`, created and set in Vercel Dec 21 (night 6). |
| `DODO_PRODUCT_ID_EXTRA_LISTING` | Rocco Listings · Extra listing | $2 per unit | subscription, monthly, quantity = extra listings (Checkout Session via `/api/checkout/agency`, `metadata_kind=extra_listings`); PPP off (price is near cost). Live id `pdt_0NuZM2FKpeij7MOv7TnvI`, created and set in Vercel Dec 21 (night 5). |

Until set: /listings and /logs say "opening very soon", the launch kit buy button is hidden, /api/health lists what's missing. Logs checkout goes through /api/checkout/agency (Checkout Session with the exact quantity), the same as Agency. A launch kit payment adds one makeover credit (lib/billing.ts); refund or dispute takes it back.

## Rocco Tactics library (Dec 24, 2026): created by Claude through the Dodo API, ids set in Vercel (production + preview)

| Env var | Product | Price | Id |
|---|---|---|---|
| `DODO_PRODUCT_ID_TACTICS_ANNUAL` | Rocco Tactics · Yearly | $290 | `pdt_0Nunm7W5C4qRZ3pXzfeUd` |
| `DODO_PRODUCT_ID_TACTICS_MONTHLY` | Rocco Tactics · Monthly | $29 | `pdt_0Nunm7bN251sp5GfPGJJv` |

Same settings as Rocco Listings. Unset either one and /tactics goes back to the waitlist. Not tested with a real card yet: buy the monthly one, check /tactics/welcome opens the library, then refund it and check it closes.
