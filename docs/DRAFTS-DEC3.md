# Drafts for Praveen (Dec 3, 2026)

Everything here started as a proposal. **Published Dec 3 (approved by Praveen): §16, §22, §23 and the repricer copy.** §24 and §21 are still drafts.

## 16. Making Rocco Reseller findable (published Dec 3)

**Line under the homepage hero** (small, under the main buttons):
> Arbitrage or wholesale? **Rocco Reseller, $99/mo →** Buy Box, aged stock and sourcing checks for resellers.

**Top menu:** add "Reseller" after "Pricing" (desktop and phone menu).

**Footer:** under Product: "Rocco Reseller ($99/mo)" linking to /reseller.

## 22. Homepage hero for brand owners (published Dec 3)

**Kicker:** For brand owners spending $3,000+ a month on Sponsored Products

**H1:** Your Amazon ads, managed every morning. You just tap approve.

**Sub:** Rocco reads your ads, stock and listings daily, finds the money leaks, and makes each fix in Amazon when you approve it. Every change is logged and can be undone. $2,790/year or $279/month, 14-day money-back guarantee.

**Buttons:** Hire Rocco · See my account free first

**Who it's not for (one line):** Spending under ~$2,000 a month on ads, or reselling other brands? Start with the free tools or **Rocco Reseller, $99/mo**.

## 23. "Saved" numbers: honest until a real case exists (published Dec 3)

Until one live account has a measured before/after:
- Replace every made-up "saved" figure on the homepage with a clearly labelled sample, and add one line: **"Early access: Rocco is new. We'll show real, dated results here as soon as the first accounts have them."**
- The first case study will be a customer account, shared with that customer's permission: date range, what changed, the measured before → after, and how Rocco measured it (a week after each change). Never Praveen's own or client accounts (no case studies, showcases or public tools on them). Nothing else until then.

## 24. Agency plan (pricing draft, Praveen decides)

Per Amazon account, per month, billed yearly (monthly +20%):

| Accounts | Per account | Monthly total | vs Hire Rocco ($233/mo yearly) |
|---|---|---|---|
| 10 | $149 | $1,490 | −36% |
| 25 | $119 | $2,975 | −49% |
| 50 | $99 | $4,950 | −58% |

Includes: everything in Hire Rocco per account, one agency login across all clients, a white-label weekly report per client, teammates with approval names. Self-serve only (hard rule 2): no onboarding calls or done-for-you. Would need: a Dodo product per tier (or quantity pricing), an agency switcher in the dashboard (multi-account already exists per team), and per-client report branding.

## Reseller repricer copy

Published Dec 3 on /reseller: see docs/RESELLER.md, "Published Dec 3 (repricer copy)".

## 21. Recommendations (not built)

| Feature | Official API? | Doable via DataDoe today? | Effort |
|---|---|---|---|
| FBA reimbursements (lost/damaged units) | Yes for detection: FBA Inventory Ledger + Reimbursements reports (SP-API Reports). Filing a claim: no API, it's a Seller Support case. | Unknown: needs DataDoe to expose the ledger and reimbursements tables (check their Data tables list). | 1 to 2 weeks: reconcile lost/damaged units against reimbursements, then show "claimable" units with a pre-written case text the seller pastes into Seller Support. |
| Ungating status | Yes: Listings Restrictions API (per ASIN: approved / needs approval, with the apply link). | Not in DataDoe's action list today. | 2 to 3 days if DataDoe adds it (or a Rocco SP-API app); great inside the sourcing check ("gated? apply here"). |
| Account health / IP complaints | Partly: notifications for account status changes and listing issue changes exist; the Account Health dashboard and IP complaints are not in the public API. | DataDoe lists "Listings Item Issues Change Notifications" (switched off today). | 2 to 3 days for listing-issue and status alerts. IP complaints: not possible via official APIs, so don't promise them. |

Recommendation: ungating inside the sourcing check first (highest value for resellers, small), then listing-issue alerts, then reimbursements once the data is confirmed available.
