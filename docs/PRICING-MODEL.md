# Pricing (current, Nov 25, 2026)

**$279 a month, or $2,790 a year (2 months free, ~$233/mo billed yearly).** Flat: the same at any ad spend and for every team. Yearly is shown first and preselected. **14-day money-back guarantee** on both. Whole team, 3 Amazon accounts included (+$49/mo each extra), no free plan, pay at signup. Source of truth in code: `lib/pricing.ts` (`PLAN`); the guarantee length is one constant, `GUARANTEE_DAYS` in `lib/guarantee.ts` (pricing copy and partner payouts both read it). Dodo setup: `docs/DODO-SETUP.md`.

## Second product: Rocco Reseller (Dec 3, 2026, Praveen approved)
**$99 a month, or $990 a year (2 months free, ~$83/mo billed yearly).** For Amazon arbitrage (online and retail) and wholesale sellers, who mostly don't run ads and don't own the brand. Same 14-day money-back guarantee (`GUARANTEE_DAYS`). Page: `/reseller`; second, smaller card on `/pricing` ("For arbitrage and wholesale sellers"); help answer `/help/rocco-reseller`.
- **Included:** Buy Box lost alerts with a one-tap price match inside the seller's min/max, aged stock before storage fees (one-tap price drop or removal), one-tap restock, out of stock / stranded alerts, first look, profit per SKU, sourcing ROI check (`/w/<token>/sourcing`), a daily text, Account and Settings.
- **Not included (Hire Rocco only):** ad jobs and approving ad proposals, ad goals / strategy / autopilot levels, listing copy edits and A+ on the Products tab, the Images tab, Tidy campaigns, the Actions studio. Reseller teams see a small "Included in Hire Rocco: Upgrade" note; the server routes answer 402 `{error: "This is part of Hire Rocco. Upgrade to use it."}`.
- **Code:** contract in `lib/tier.ts` (`RESELLER`, `tierOf`, `can`, `FULL_ONLY`); gates in `lib/plan-gate.ts`; copy constant `RESELLER_PRICE` in `lib/pricing.ts`; checkout in `lib/payments.ts` (`reseller_annual` / `reseller_monthly` plan ids, `metadata_tier=reseller`); `lib/billing.ts` sets `ws.tier` from the product paid for. Paying for Hire Rocco upgrades a reseller team to "full"; an old or overlapping reseller payment never downgrades a running Hire Rocco period.
- **Dodo:** two new subscription products, env `DODO_PRODUCT_ID_RESELLER_ANNUAL` and `DODO_PRODUCT_ID_RESELLER_MONTHLY` (docs/DODO-SETUP.md). Until both are set, /reseller says "Opening very soon, email human@rocco.works" instead of a checkout button.
- Hire Rocco is unchanged: $2,790/yr or $279/mo.

## Third product: Rocco Agency (Dec 3, 2026, Praveen approved)
**Per Amazon account per month, billed yearly; minimum 10 accounts.** Monthly = yearly-per-month × 1.2, rounded to whole dollars.

| Accounts | Per account/mo, billed yearly | Per account/yr | Per account/mo, billed monthly |
|---|---|---|---|
| 10+ | $149 | $1,788 | $179 |
| 25+ | $119 | $1,428 | $143 |
| 50+ | $99 | $1,188 | $119 |

The tier comes from how many accounts are paid for, and every account is charged at that tier (30 accounts yearly = 30 × $1,428 = $42,840). Each Seller Central account in each marketplace counts as one. Same 14-day money-back guarantee.
- **For:** Amazon ads freelancers and agencies running 10+ client accounts. Page `/agency` (indexable, Product + FAQ JSON-LD), third card on `/pricing`, link from `/partners/agencies`, footer "For agencies", help `/help/rocco-agency`, llms.txt.
- **Included:** everything in Hire Rocco on every account (ad jobs, listings/A+ text, restock, out-of-stock pauses) plus the Reseller jobs (Buy Box match, aged stock, morning Buy Box check), one agency login across client accounts (account tabs on the dashboard), teammates with named approvals ("approved by …"), a client report per account (`/w/<token>/report?brand=…`) with the agency's name ("Prepared by", set on the Account page).
- **Honest "not for":** no white-glove service, no onboarding or strategy calls; ad changes are Sponsored Products only; live changes verified in the US so far; every change waits for an approval.
- **Accounts:** limit = `ws.seats` (sum of active agency subscriptions' quantities), not 3 + $49 extras. Account page shows "N of M accounts used"; when full, Add 5 / 10 / 25 accounts = a second agency subscription for the added accounts only, same billing period, priced at the band of the new total (the first subscription keeps its price). The connect route answers 402 with that link. The 30-day slot hold on removed accounts still applies.
- **Code:** `lib/tier.ts` (`AGENCY`, `agencyBand`, `agencyPrice`, `cleanSeats`; `can()` = everything for "agency"); `lib/payments.ts` (`agency_annual` / `agency_monthly`, `checkoutUrl({ quantity, addon })`, `planOfProduct` → band); `lib/paywall.ts` (`hireUrl(ws, plan, seats)`, `agencyAddUrl`); `lib/billing.ts` (tier "agency", `ws.seats`, `ws.agencySubs`, `paidQuantity`); `lib/accounts.ts` (`accountLimit`, `activeAgencySeats`). An agency payment always sets "agency"; a Hire Rocco or Reseller payment never downgrades a running agency plan.
- **Dodo:** six subscription products, env `DODO_PRODUCT_ID_AGENCY_{10,25,50}_{ANNUAL,MONTHLY}` (docs/DODO-SETUP.md). Until all six are set, /agency says "Opening very soon".

**Guarantee 7 → 14 days (Nov 25, Praveen):** Rocco measures each change about a week after it is made, so two weeks covers at least one measured result before a seller decides. Partner payouts wait for the same 14 days.

**No price ladder (Nov 25, Praveen):** the "prices go up every 5 hires (+$10/mo, +$100/yr)" line and its "hires left at this price" count are gone from the site, help and marketing. Prices stay flat; no rising-price urgency.

**Praveen, in Dodo:** if the product descriptions say "7-day guarantee", change them to "14-day guarantee" (Dodo → Products → Rocco · Yearly / Rocco · Monthly → Description).

**Team:** the owner adds teammates by email from the dashboard (they sign in with Google), can remove them, hand the Rocco over, and reset the private link. Billing stays on the card that paid.

---

Older history below.

# Pricing model: CURRENT (Nov 19, 2026): quarterly, $199 first 3 months, then $249 every 3 months

- One plan, "Hire Rocco", whole team, unlimited brands. No free plan, no trial. No price ladder any more.
- Dodo: one subscription product at **$249 every 3 months** + discount code **$50 off the first cycle** (env `DODO_DISCOUNT_CODE`, added to checkout links as `discount_code=`; param name still to be verified with one live checkout).
- Contest math: profit counts payments made by Dec 16, so a new team is worth $199 (first quarter); renewals land after the contest. 50 teams = ~$9,950, 100 = ~$19,900, 250 = ~$49,750 (minus Dodo fees). Yearly upfront would book more per team; Praveen chose quarterly (Nov 19).
- Homepage no longer compares against a manager's salary: Amazon managers are buyers too.

---
(History below.)

# Pricing model (Nov 17, 2026) — APPROVED: one plan named **"Hire Rocco"** (renamed from Founding Lifetime), $99, +$10 every 5 sales, cap $499 — LIVE

## Praveen's idea
One plan, everything lifetime, price goes up every 5 sales.

## Claude's view: yes, for the contest
- One decision instead of four → higher conversion. Real, verifiable urgency ("price goes up in 3 sales"). Lifetime upfront counts fully toward contest profit. Early buyers feel rewarded.
- Gives up: agencies pay the same as solo sellers. Accept for 29 days; add per-brand subscription after Dec 16.

## Proposed ladder
"Rocco Founding Lifetime": everything, unlimited brands, client reports. Start $99, +$10 every 5 sales, cap $499.

| Sales | Last price | Revenue |
|---|---|---|
| 50 | $189 | ~$7.2K |
| 100 | $289 | ~$19.4K |
| 150 | $389 | ~$36.6K |
| 180 | $449 | ~$49.3K |
| 200 | $489 | ~$58.8K |
(minus ~5% Dodo fees). Current 4-tier plan needed ~220 sales for ~$52.8K.

## What people are buying (the pitch)
Not "analysis" (Claude + Amazon's connector can analyze). They buy:
1. A senior Amazon manager's judgment, consistently (thresholds, ±20% caps, protected terms).
2. Memory + proof: change log, measured results, savings.
3. Safety: approval codes, undo, guardrails before AI touches live ads.
4. Time: "morning check" replaces an hour of reports.
5. Agencies: white-label proof for clients.
Line: "Hire Rocco once. Your Amazon teammate who remembers everything, for life."

## Ceiling
Contest: $15–50K realistic, gated by distribution. Long term: the AI operating layer on top of Amazon's connectors (judgment + memory + cross-account benchmarks + approve-from-phone autopilot), sold per brand/month; agencies at scale. $1M+ ARR niche is plausible.

## Build needed if approved (~1 hour)
Dodo webhook (payment.succeeded) → count sales → update product price via Dodo API; live counter on pricing page + MCP paywall text; replace 4 products with 1 (archive others). Needs DODO_API_KEY + webhook secret in Vercel.


## Paywall timing (Nov 17, 2026)
Free forever: demo, setup, first numbers, the top 3 fixes per report, result checks. Rocco asks for money only at value moments (lib/paywall.ts), each throttled:
| Moment | When | Throttle |
|---|---|---|
| found | a check found money and some fixes are locked ("I found ~$1,240/mo; top 3 free; 4 more (~$890/mo) unlock when you hire me") | every 3 days max |
| worked | a proposed change was measured as working | once per win |
| locked | someone replies YES to a locked code | always |
| team | a second teammate joins | once |
Shown in: texts (pitch bubble + checkout link alone), morning text, Claude/ChatGPT (rocco_brief, analyze_report), dashboard (locked row with $ value). Urgency is real: "Goes to $109 after N more hires" from the live ladder.
Unlock: Rocco's checkout links carry metadata_ref = workspace id. The Dodo webhook fetches the payment from Dodo's API (body untrusted), and if it succeeded, unlocks that workspace and texts the team "You hired me 🎉". Pricing-page buyers text "activate <key>" or tell Rocco in Claude.


## Nov 18, 2026 change (approved by Praveen): yearly plan with a 3-day card trial, no free plan
- **Price:** $99/year for the whole team after a **3-day free trial** (card required, charged automatically on day 4). Dodo subscription product (DODO_PRODUCT_ID).
- **Ladder stays:** +$10 every 5 hires, cap $499, counting **only paid charges** = unique paying customers (trials and renewals don't move it). Legacy one-time buyers keep lifetime access and count as hires.
- **No free plan.** Without a trial/paid plan: the demo, setup steps, and a teaser total ("I found ~$X/mo across N fixes") with the trial link. Numbers, fixes, approvals, morning texts, Slack posts, analytics all need access.
- **Trial moments:** closable trial sheet after the setup steps (at "Now just ask"); trial banner + sheet on the dashboard when data exists; teaser after the first check (text/Slack/Claude); max 3 teaser texts, 2+ days apart.
- **Reminder:** ~1 day before the trial ends: "⏰ Your free trial ends tomorrow… Reply CANCEL." CANCEL text cancels the Dodo subscription.
- **Billing sync:** lib/billing.ts verifies every webhook with Dodo's API (subscription active → trial; payment succeeded → paid for a year; failed/expired/on_hold → access ends; cancelled → runs to period end).
- **To verify in Dodo test mode:** trial field + card collection, metadata_ref carried onto subscriptions, PATCH status=cancelled, and whether renewals keep the original price after the ladder raises the product price (don't promise a locked price until confirmed).


## Nov 18, 2026 (later, approved by Praveen): no trial, +$10 with every hire, email before checkout
- **$99/year, paid up front** (no trial, no free plan). Dodo subscription product without a trial period.
- **Ladder: +$10 after every single hire** (was every 5), cap $499 (reached at hire #41). Counts paying customers only.
  | Hires | Last price | Revenue |
  |---|---|---|
  | 40 | $489 | $11,760 |
  | 100 | $499 | $41,700 |
  | 200 | $499 | $91,600 |
- **Flow (like localseo.to):** Hire Rocco → sheet asks work email (the account) → Dodo checkout prefilled + tagged with the team → /welcome → their Rocco page → setup. Email confirmation link comes when Resend is added; until then the Dodo receipt confirms it.
- Copy everywhere: "$99/year for your whole team · +$10 with every hire".

## Local prices (Dodo purchasing power parity), Nov 23
Dodo charges each buyer in their own currency at a PPP-adjusted price; the site's list price stays **$1,190/yr or $119/mo**.
- **Default (nothing to set):** visitors outside the US see "In India? Checkout shows your price in your own currency, often lower than USD." (country from Vercel's geo header). No mismatch possible because the site never claims a local number.
- **Exact local prices (optional, recommended for big markets):** copy the amounts Dodo shows for each country into the Vercel env var `LOCAL_PRICES`, e.g.
  `{"IN":{"currency":"INR","symbol":"₹","annual":39900,"monthly":3990}}` → the pricing page and plan picker show "₹39,900/year", "Continue · ₹39,900 a year", with "List price $1,190 / $119" underneath.
- **Drift alarm:** every payment is compared with `LOCAL_PRICES` (2% tolerance). A mismatch logs `[pricing] local price drift` in Vercel and sends a `price_mismatch` event to PostHog, so a stale entry is caught on the first sale. Fix: update the env var (or remove that country to fall back to the note).
- How to read Dodo's local price: open the checkout link from a browser/VPN in that country, or check the PPP table on each product in the Dodo dashboard. If Dodo's PPP is automatic (changes over time), prefer fixed per-currency prices in Dodo where possible, or only list your top 2-3 countries.
- The "prices go up" line is about the USD list price; local prices follow only when Praveen raises the Dodo product price.
- Contest: TrustMRR counts revenue at what Dodo actually charged, so PPP sales count at their lower value.

## Nov 24, 2026 (Praveen): $279/mo or $2,790/yr, "just a little below Dr. PPC"
- Was $119 / $1,190. Dr. PPC launched at $299/mo + 2% of ad spend (docs/COMPETITOR-DRPPC.md); Praveen felt Rocco was underpriced.
- New: **$279/month or $2,790/year** (2 months free, ~$233/mo billed yearly). Extra Amazon account still +$49/mo. 7-day guarantee (14 days since Nov 25), then said as "Try it 7 days on your own account. Not useful? Every cent back, one email."
- Flat at any ad spend: at $10k/mo ads Dr. PPC is $5,988/yr, at $50k $15,588/yr; Rocco $2,790.
- **Before this deploy takes effect, update Dodo:** set the yearly product to $2,790 and the monthly to $279 (or create new products and swap DODO_PRODUCT_ID_ANNUAL / _MONTHLY in Vercel). Until then the site shows $279 but Dodo charges the old price. If PPP local prices are listed in LOCAL_PRICES, update those too.
- Code: lib/pricing.ts (PLAN), tests updated.


## Listings, Logs, Launch kit (Dec 21, 2026, approved by Praveen "if we have 80%+ margin")

Proposed in docs/PLAN-3-PRODUCTS.md §4 at $29/mo Listings, $49 kit, ~$9–19/account Logs. **$29 and $9–19 failed the 80% rule**, so the prices went up to the lowest round numbers that clear it. Live in code (lib/tier.ts `LISTINGS`, `LOGS`, `LAUNCH_KIT`); checkout opens once the Dodo products exist (docs/DODO-SETUP.md).

| Plan | Price | Cost per customer per month (middle / worst storage estimate) | Margin |
|---|---|---|---|
| Rocco Listings | $49/mo or $490/yr | $7.96 / $9.21 monthly; $7.27 / $8.52 yearly | 84% / 81% monthly, 82% / 79% yearly |
| Rocco Logs | $39 per account/mo or $390/yr, min 5 | ~$5.9 / $7.1 monthly; ~$5.5 / $6.8 yearly | 85% / 82% monthly, 83% / 79% yearly |
| Launch kit | $49 once | $7.42 (17 images each made twice + planning + Dodo) | 85% |

Cost lines (docs/COSTS.md prices: DataDoe token ~$0.04, Gemini image $0.134, Dodo ~4% + $0.40 per charge; shared base costs $97 DataDoe + ~$48 Vercel/Supabase spread over 100 customers = $1.45):
- **Listings:** calendar exports ~$0.40, Claude for 3 products ~$0.30, AI checks on demand ~$0.60, approved writes ~$0.60, DataDoe storage $1.00–3.50 (middle $2.25), shared $1.45, Dodo. **No makeovers included** ($19 each): 10 included would add ~$2.30/mo and drop it below 80%.
- **Logs:** exports per group of 10 accounts ~9 tokens/day after the Dec 21 feeds = ~$1.10/account, weekly A+ read $0.08, monthly report ~$0.10, storage $1.00–3.50, shared $1.45, Dodo (one charge for all accounts).
- **Launch kit:** listing + A+ images (17 × $0.134), each re-made once, ~$4.56 + Opus planning $0.50 + Dodo $2.36. One product only (one makeover credit).
- Worst case is the top DataDoe storage estimate; it falls as tables go off and retention shortens (docs/COSTS.md fixes). Hackathon profit doesn't deduct any of these (AI/API/software), only Dodo fees.
- Not covered by the rule: the free AI shopping check on the public page (≤150 a day site-wide, ~$0.15 each, up to ~$22/day if fully used). Watch it in docs/ROUTINE.md.
- Test: `lib/small-plans.test.ts` re-does the sums and fails if a price change drops a plan under 80% (middle estimate).

## Dec 21, 2026 (night 5): Rocco Listings covers 3 listings + extras
- $49/mo ($490/yr) = 3 listings planned every month + **1 makeover a month** (listing images + A+). Makeover costs ~$5.06 (17 images × $0.134 × 2 tries + $0.50), so margin ≈ 73% monthly, ≈ 70% yearly. Praveen accepted 73% (below the 80% rule, for this plan only).
- **More listings: $2 per listing per month** (any number). Cost per extra listing ≈ $0.63 (SQP/BA read + Claude bullet + DataDoe write), so ~65% after Dodo's fee: a small markup on cost, the margin lives in the base price. Separate Dodo subscription, quantity = listings.
