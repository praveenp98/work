# Build plan: Agent Policy, controls, modes, agency/brand/reseller/vendor, trust, billing, answer pages

Written Dec 7, 2026, after reading the repo. **Status (Dec 7, end of day): Phases 1–8 built and pushed on `claude/compassionate-babbage-rmf5ud`, except what section 12 lists as not built or held. 621 tests pass; `next build` passes.**
Order follows the brief: Agent Policy → Controls → Modes → Agency → Brand/Reseller/Vendor → Trust → Billing → Answer pages.

---

## 0. Decisions needed before I build (blockers)

These either clash with CLAUDE.md hard rules, change pricing, or depend on something only DataDoe or Praveen can confirm. Per the brief ("stop and tell me rather than working around it"), I won't build them until each is answered.

| # | Question | Why it blocks | My recommendation |
|---|---|---|---|
| D1 | **Self-identification: how does DataDoe pass "this is an automated agent" to Amazon?** DataDoe's API (docs/DATADOE.md, `lib/datadoe.ts`) has no documented field or header for it. | Agent Policy item 1. Anything I send to DataDoe (a User-Agent, say) may stop at DataDoe and never reach Amazon. | Praveen asks DataDoe this week (I'll draft the email: header name, whether they forward it to SP-API/Ads API, and whether they already identify as an agent app). Meanwhile I build one place that adds the identity to every call (`x-rocco-agent` + User-Agent `Rocco/1.0 (automated agent; +https://rocco.works/agent)`), and mark the item "pending DataDoe confirmation". |
| D2 | **Global stop also has to stop DataDoe's own scheduled exports.** Rocco creates recurring exports in DataDoe (`ws.amazon.schedules`). Those keep reading Amazon even if Rocco stops calling. | "Halts all Amazon access within one minute." Rocco's side I can stop in under a minute. DataDoe's side I can only stop if their API lets us pause or delete schedules and connections. | The stop pauses every Rocco call right away (DB flag, read on every call, cached ≤ 30 s) and then deletes or pauses the DataDoe schedules for the accounts in scope. Need DataDoe to confirm (a) a pause-connection endpoint or (b) that deleting schedules stops their syncing. |
| D3 | **"Ask Veen" is a human expert answering strategy questions.** CLAUDE.md hard rule 2: "Self-serve software only. No services, consulting, done-for-you." Hard rule 1: no agency branding. | Could disqualify the hackathon entry. Also: who is Veen? If it's Praveen under a name tied to his agency, rule 1 applies. | Hold Build 7's Ask Veen until Praveen confirms it's allowed. A self-serve alternative within the rules: "Ask Rocco" (exists) plus Veen's written playbooks as answer pages. Person schema for Veen as author (Build 9) has the same question. |
| D4 | **Pricing changes (Build 8).** CLAUDE.md: ask before changing pricing. | Needs exact numbers. | See section 8 for the bug and options; Praveen picks. |
| D5 | **INR/UPI and wire.** Hard rule 5: payments only via TrustMRR-supported providers (Dodo for USD, Razorpay for INR). | UPI means adding Razorpay (new provider + webhook). A wire sent outside Dodo/Razorpay won't count toward contest revenue. | UPI via Razorpay after Dec 16 unless an Indian buyer is waiting. Wire: only through Dodo invoices if Dodo offers it. Otherwise no wire before Dec 16. |
| D6 | **GST/VAT invoices.** Dodo is merchant of record and issues tax invoices itself. | Building our own GST invoices would duplicate (and contradict) Dodo's invoices. | Confirm with Dodo that its invoices carry GSTIN/VAT number fields for B2B buyers; then Rocco just links to them. |
| D7 | **The "Rocco objections doc", "Answer pages" tab.** I don't have a link and can't see it in the repo. | Build 9's content source. | Praveen pastes the link (or exports the tab). I'll convert each row to `content/answers/*.md`. |
| D8 | **New dependencies.** PDF generation (weekly client PDF, export) and email sending (auto-emailed PDF): the repo has neither (reports today = print page via `PrintButton`; email is inbound only). | Brief: "Don't add a framework or database without asking." | PDF: render the existing server HTML report and print it to PDF with a tiny library (`pdf-lib` is too low-level; I'd use `@react-pdf/renderer`, or keep browser print + a headless render on Vercel). Email: Resend (one API key, ~$0 at our volume). Need a yes on both. |
| D9 | **Vendor data.** DataDoe invites are hard-coded to `tenantType: "SELLER"`. Chargebacks and retail readiness: not in DataDoe's 103 Action types (`lib/doe-actions-data.ts` has POs, shipments, transactions only). Unknown whether their export tables have them. | Build 6 may not be buildable as described. | Before Build 6, I list DataDoe's vendor export tables with one API call. If chargebacks/readiness aren't there, I stop and report. POs and Sponsored ads look possible. |
| D10 | **Account health (IP complaints, inauthenticity), brand defense (competitors on branded terms).** Need data DataDoe may not expose (account health; Brand Analytics / Search Query Performance). | Builds 4 and 5. | Same as D9: check DataDoe's export catalog first and report before building. |
| D11 | **Scope vs. Dec 16.** This is 9 builds. 9 days left in the contest. | Revenue counts until Dec 16. | Ship 1 → 2 → 3 (policy, controls, modes) before Dec 16 since they're the "will it break my account?" objection. Agency PDF + roles and the billing fix next. Vendor and answer-page migration after. Praveen to confirm. |

---

## 1. What exists today (read from the code)

**Stack:** Next.js 16 App Router + TypeScript on Vercel, Supabase (Postgres, service-role from the server, RLS on), Vitest (534 tests), Dodo Payments, DataDoe for Amazon, Claude via `@anthropic-ai/sdk`, PostHog, LoopMessage (iMessage/WhatsApp), Slack.

**Data model** (`lib/store/types.ts`, `supabase/setup.sql`):
- `workspaces` (JSON `data` column) = the **organisation** (a "team"). Holds owner, members, plan/tier/seats, `brands` (per-account settings keyed by account *name*), `amazon.accounts[]` (DataDoe `sellerOrVendorId`, name, country), and many feature states (listing edits, launches, restocks, tidy, A+, creatives, action plans).
- `snapshots`, `runs` (proposal runs = today's jobs), `actions` (= the change log). All keyed by `workspace_id` + `brand` (the account **name**, not its ID).
- Access by private link token (`/w/<token>`, hashed) or Google sign-in.

**Jobs, approvals, change log:**
- Rules engine (`lib/rules/*`) makes `Proposal`s with a code (N1, B3…), `current`/`proposed` values, reason, undo text, `valueMonthly` ($ impact). Bid steps already capped at ±20% in the rules.
- `app/api/w/approve` → `applyMany()` (`lib/apply.ts`): dry run, then live DataDoe Action with an idempotency key → `applyChanges()` logs an `Action` with `followUpAt` (7 days; 14 for harvest) and "approved by Sam".
- Measurement: `runAnalysis()` grades open actions (`worked` / `no_effect` / `worse` / `not_enough_data`) with $ saved (`lib/rules/results.ts`, `lib/savings.ts`). Opt-in `autoUndo`.
- Undo (`lib/undo.ts`): bids, budgets, placements, schedule rules, out-of-stock ad pauses, prices. **Not** negatives or new campaigns.
- Autonomy ladder (`lib/autopilot.ts`): approve / guardrails / auto, max 25 auto changes a day.
- Limits (`lib/security.ts`): 300 writes per team per day; `ROCCO_WRITES_OFF=1` env kill switch (needs a redeploy, so not "within one minute").
- Free audit is read-only (402 on every write).

**Amazon writes: 15 separate call sites of `runAction()`** (apply, undo, budget-rules, create-campaign, launch, listings, aplus, reseller-amazon, restock, stock-ads, tidy-apply, action-agent, and three API routes). Each does its own checks. Several log to the workspace JSON (listing edits, launches, restocks, tidy) instead of the `actions` table, so the "one change log" is really five.

**People:** owner + members (`lib/team.ts`), named approvals. No approver/proposer/viewer roles.

**Products** (`lib/tier.ts`): `full` (Hire Rocco $2,790/yr, $279/mo, 3 accounts + $49/mo each extra), `reseller` ($990/yr, $99/mo), `agency` (per account: 10+ $149, 25+ $119, 50+ $99 a month billed yearly; monthly $179/$143/$119). `can(ws, feature)` gates features.

**Already built that the brief asks for (to reuse, not rebuild):** profit per SKU + COGS (`lib/profit.ts`, DataDoe `/cogs`), per-product goals (`brands[].goals`), stock-aware ad pause (`lib/stock-ads.ts`), Buy Box check + min/max price + repricer detection (`lib/reseller*.ts`, `lib/repricer.ts`), aged stock (`lib/reseller.ts`), listing issues + edits with undo (`lib/listings.ts`), weekly client report page (`app/w/[token]/report`, `agencyName`), delete account (`lib/account.ts`), text/Slack approve ("YES N1"), CSV export of proposals (`lib/rules/export.ts`), answers + compare pages with JSON-LD, sitemap and llms.txt (`lib/answers.ts`, `lib/compare.ts`), 14-day guarantee.

**Gaps that matter for the policy rules:**
1. No single write gateway (15 call sites).
2. Change log keyed by account *name*: two accounts with the same name (one brand in US and UK) share a log. Cross-account bug risk.
3. Kill switch is an env var (minutes, not seconds), all-or-nothing, and doesn't stop reads.
4. No per-account pause.
5. No self-identification on DataDoe calls.
6. No isolation tests.
7. `peerStats()` reads other teams' snapshot stats for benchmarks. Numbers only, but I'll prove it with a test and strip anything identifying.

---

## 2. Phase 1: Agent Policy rules

**1a. One Amazon gateway: `lib/amazon/gateway.ts`**
- `amazonWrite(ctx, { accountId, type, details, proposal?, kind, previous, next, approval })` is the only function allowed to call DataDoe's `POST /actions` live. `amazonRead(ctx, …)` wraps every read.
- Order of checks: global stop → org stop → account stop → per-account pause → approval present (human ID or matching auto-approve rule ID) → server hard caps → daily caps → dry run → live (idempotency key) → log old/new values in `actions` → schedule measurement.
- Moves the 15 `runAction` callers onto it. A test fails if any file other than the gateway imports `runAction` (grep-style test).
- Adds `accountId` to `Action` and to the log query; keeps `brand` for display. Migration `010_account_ids.sql` backfills from `ws.amazon.accounts` by name.

**1b. Self-identify:** every DataDoe request gets the agent headers from one function (`agentHeaders()`). Final header/field per DataDoe's answer (D1). Documented in `docs/data-policy.md`.

**1c. Global stop: `lib/amazon/stop.ts`**
- New table `amazon_stops (scope: 'all'|'org'|'account', target_id, reason, requested_by, created_at, lifted_at)` (migration `011_stops.sql`).
- Gateway reads active stops with a 30 s in-memory cache, so a stop applies within one minute on every server instance, for reads and writes. Cron jobs check it before each account.
- Admin route `POST /api/admin/stop` (CRON_SECRET) + a button in /admin. Every stop and lift is logged (events table + `docs/PROGRESS.md` note).
- Then pauses or deletes DataDoe schedules for the scope (D2).
- `ROCCO_WRITES_OFF` stays as a backup.

**1d. No training on Amazon data**
- `docs/data-policy.md`: what we read, why, retention, never used to train or fine-tune models; Claude API calls are inference only (Anthropic API doesn't train on API data by default); "Rocco improves" = aggregate rule stats.
- `lib/memory.ts` priors and `peerStats` get the policy comment and a type that carries counts and rates only (no names, terms, ASINs, IDs). Tests assert that.

**1e. Cross-account isolation tests: `lib/isolation.test.ts`**
- Two orgs, and two accounts inside one org with the **same name**: snapshots, runs, actions, brief, manager prompt input, Ask Rocco prompt context, client report, CSV export, benchmarks. Assert nothing from account B shows in A's output.
- Prompt builders (`lib/prompts/*`, `lib/manager.ts`, `lib/brain.ts`) take one account's data only; test it by planting a unique marker string in account B.

---

## 3. Phase 2: Control features (Build 2)

| Item | Exists | Work |
|---|---|---|
| Approval by default | Yes (autonomy default "approve") | Gateway refuses a live write without an approval record. |
| Auto-approve rules | Partly (3-level ladder) | Replace the ladder with rules per account: `{ jobTypes[], maxBidChangePct, maxBudgetIncreasePerDay, maxChangesPerDay, enabled }` in `ws.autoRules[accountId]`. Ladder levels become presets. UI on the Account page: list, create, edit, and "what this rule approved" (log filtered by rule ID). |
| Hard caps in code | Bid ±20% in rules only | `lib/amazon/caps.ts`, enforced in the gateway regardless of UI or rule: bid change ≤ 20% a step, budget increase ≤ max($50, 50%)/day per campaign, ≤ 300 changes per account per day, price changes only inside min/max. Numbers in one constant, tested. |
| Reason on every job | Mostly (reason + value) | Add `expectedEffect` and `capApplied` to `Proposal`; job card shows all three. Test that every proposal kind fills them. |
| Undo | Bids, budgets, placements, schedules, prices, stock pauses | Add negatives (store the created target ID from the Action result → archive it) and pauses (store prior state). Show a "can't be undone" list on the log page: new campaigns (pause instead), listing text already indexed, removal orders, restock shipments once shipped. |
| Per-client pause | No | `ws.amazon.accounts[].pausedAt/pausedBy`; switch on the dashboard; the gateway refuses; logged. |
| Measurement | Yes (worked/no_effect/worse/not_enough_data) | Map to **kept / reversed / inconclusive** in the UI (data unchanged); show $ impact per change in the log and report; daily cron grades every change at day 7 (today it only grades when new data is analysed). |

---

## 4. Phase 3: Modes and first screens (Build 1)

- `ws.accountMode` (org) + `ws.amazon.accounts[].mode` (override): `agency | brand | reseller | vendor`.
- Onboarding: one question "What best describes you?" on the connect card (`components/start/ConnectAmazon.tsx`), prefilled from the plan they picked.
- Hints (`lib/modes.ts`, pure, tested): Vendor Central connection → vendor; no ad campaigns + many non-brand ASINs → reseller; ≥ 2 accounts with different brand names → agency. Shown as "Looks like you're a reseller. Right?" never applied silently.
- Mode ≠ plan. Mode picks the first screen and default jobs; plan (`tier`) still decides what's allowed. If mode wants something the plan lacks, the job shows the upgrade sheet.
- Default jobs per mode as in the brief's table (`MODE_DEFAULTS`), editable per account.
- First screens: Agency = all clients + one queue (Phase 4); Brand = profit today, TACoS, top 5 jobs; Reseller = Buy Box share, stock at risk, aged stock + fees coming, account health; Vendor = POs, chargebacks, readiness, ads (Phase 5, if D9 clears).

---

## 5. Phase 4: Agency features (Build 3)

- **Multi-account dashboard:** one queue across accounts, filters (client, teammate, job type, $). Built on the per-account runs already stored; data stays per account, only job cards are merged.
- **Roles:** owner / approver / proposer / viewer replaces owner/member (members → approver). Gateway needs an approver or owner. Proposers can stage jobs ("Tell Rocco what to change"). Log lines: "proposed by Rocco · approved by Sam".
- **Per-client strategy:** growth / profit / launch / seasonal + TACoS target + ACoS ceiling per account. Rules engine already reads `mainGoal`, `targetAcos`; add launch, seasonal, TACoS, ceiling; test that a job breaking the ceiling isn't proposed.
- **White-label:** agency name, logo (Supabase storage), colours on the client portal and PDF. A client portal route (`/c/<token>`) that is per-account and shows no Rocco branding. Test: no "Rocco" string in the rendered portal/PDF.
- **Weekly client PDF:** changes, approver, measured result, headline metrics. Download + email on a schedule (needs D8).
- **Client invite link:** exists (DataDoe invite). Add a per-client link the agency sends; lands on a white-label connect page.
- **Channel protection:** accounts connected inside an agency org are flagged; the leads table and every outbound path (`lib/leads.ts`, partner pages, Smartlead/Apollo pushes) check the seller ID, email domain and brand name against the list before sending. Test it.

---

## 6. Phase 5: Brand, reseller, vendor (Builds 4–6)

**Brand:** profit view exists → add TACoS/ACoS per product and CSV COGS upload UI check; per-product strategy (extend `goals` with launch/seasonal); stock-aware ads: warn N days before stockout (setting) and ease bids, not just pause at zero; brand defense (D10); listing issues exist → add a compliance check before every listing write (claims list per category, `lib/listing-compliance.ts`) and force approval for listing writes even under auto rules.

**Reseller:** Buy Box diagnosis exists → name the likely cause (price / fulfilment / stock / seller metrics) per ASIN; aged stock ranked by upcoming storage fees; pricing off by default (already gated) + min/max enforced in the gateway + repricer check; account health texts (D10); ad suggestions only where the seller has > 50% Buy Box share.

**Vendor:** only after D9. Invite with `tenantType: "VENDOR"`; POs (accept rate, shortages); chargebacks + dispute suggestions; readiness; Sponsored ads (works with the existing ad engine).

---

## 7. Phase 6: Trust and data (Build 7)

- Export everything: change log CSV (all kinds, from the unified log) + PDF (D8).
- Disconnect: one click per account → gateway stop for that account, DataDoe disconnect, and a screen saying what's deleted and when (30 days, matching `lib/account.ts`).
- `/data-policy` page rendered from `docs/data-policy.md`.
- Ask Veen: only if D3 clears.
- Messaging: iMessage/WhatsApp (LoopMessage) and Slack exist with "YES N1". Add "reply 1 to approve" for a single pending job, and route urgent alerts (stop, account health, stockout) there. SMS only if LoopMessage covers it; else ask.

---

## 8. Phase 7: Billing (Build 8)

**The pricing bug I found** (needs Praveen's call, D4):
1. **Hire Rocco is far cheaper per account than Agency.** 10 accounts on Hire Rocco monthly = $279 + 7 × $49 = $622/mo ($62 per account). The same 10 on Agency monthly = 10 × $179 = $1,790/mo ($179 per account). An agency just buys Hire Rocco plus extras.
2. **Band cliff:** 24 accounts × $149 = $3,576/mo; 25 × $119 = $2,975/mo. Buying more accounts costs less in total.

Options (Praveen picks):
- (a) Graduated agency pricing (first 24 at the 10+ rate, 25–49 at the 25+ rate…), which removes the cliff; and cap Hire Rocco extras at 2 (5 accounts max), so anyone over 5 accounts moves to Agency.
- (b) Price each total as "never more than the next band's minimum" (24 accounts costs min(24 × 149, 25 × 119)); same extras cap.
- Also: Hire Rocco extras at $49 sit well under the cheapest agency rate ($99). Raise to $99 or keep for brands only (extras for one brand's marketplaces).

Then: starter plan (price TBD by Praveen), no % of ad spend (already true), GBP/CAD via Dodo's local pricing (exists), INR/UPI (D5), GST/VAT (D6), wire (D5), 14-day refund (exists).

---

## 9. Phase 8: Answer pages (Build 9)

Today: answers live in TypeScript (`lib/answers.ts`, `lib/answers-more.ts`), rendered at `/answers/[slug]` with FAQPage + HowTo JSON-LD, in the sitemap and llms.txt; `/compare/*` exists.

Work:
- `content/answers/*.md` with front matter (question, slug, buyer type, answer, updated, related, `published`, `mustBeTrue`). Small front-matter parser of our own (no new dependency); body through the existing `components/Md.tsx`.
- Move current TS answers into Markdown files (one-off script), keep the URLs.
- Hub `/answers/` grouped by buyer type (every buyer, agency, brand, reseller, vendor, versus).
- H1 = question, first paragraph = 40–60-word answer (test enforces word count), "Updated" date, FAQPage/QAPage JSON-LD, Organization schema sitewide, Person schema for Veen (D3).
- `published: false` blocks a page from the route, sitemap and llms.txt; a page whose `mustBeTrue` feature flag isn't shipped stays unpublished (`lib/shipped.ts` lists shipped features).
- robots.txt: explicit allow for GPTBot, ClaudeBot, PerplexityBot, Google-Extended (already allowed via `*`; made explicit).
- Content from the objections doc (D7).

---

## 10. Definition of done (every item)

- Tests: happy path, the cap/limit, cross-account isolation.
- Every Amazon write goes through `amazonWrite()` (checks approval, caps, per-account pause, global stop; logs old + new values; schedules measurement).
- `CHANGELOG.md` entry (new file; created in Phase 1).
- `docs/PROGRESS.md` + `docs/DECISIONS.md` updated, pushed.

## 11. Rough sizing

| Phase | Size | Before Dec 16? |
|---|---|---|
| 1 Agent Policy (gateway, stop, isolation tests, data policy) | Large: touches 15 write paths + a migration | Yes |
| 2 Controls | Medium | Yes |
| 3 Modes | Medium | Yes |
| 4 Agency | Large | Roles + queue + white-label portal yes; PDF/email after D8 |
| 5 Brand / reseller / vendor | Large | Brand + reseller pieces that use data we already have; vendor after D9 |
| 6 Trust | Medium | Export + disconnect + data policy page |
| 7 Billing | Small–medium once D4 is decided | The pricing fix yes |
| 8 Answer pages | Medium | As features ship |

## 12. What was built, and what wasn't (Dec 7)
Built: every phase, as in CHANGELOG.md (2026-12-07). Not built as described, and why:
- **Self-identification reaching Amazon (D1).** Rocco sends `User-Agent: Rocco/1.0 (automated agent)` and `x-rocco-agent` on every DataDoe call; whether DataDoe passes that on to Amazon is DataDoe's to confirm (email drafted: docs/DATADOE-AGENT-POLICY-EMAIL.md, not sent).
- **Stopping DataDoe's own syncing (D2).** The global stop halts every Rocco read and write and deletes Rocco's export schedules; DataDoe's own sync of the seller's data can't be paused by API.
- **Ask Veen (D3).** Held: a person answering sellers' questions reads as a service (hard rule 2). Needs Praveen's call.
- **Pricing (D4).** Agency cliffs shown, prices unchanged; Hire Rocco + $49 extras is still far cheaper per account than Agency at 10 accounts. A starter plan, GBP/CAD prices, UPI (Razorpay) and wire need Praveen's decisions and new products (D5, D6). GST/VAT: Dodo is the merchant of record and handles it.
- **Vendor chargebacks.** DataDoe's vendor data has no chargeback reason codes or dispute status: Rocco lists deductions with a dispute suggestion; it can't file disputes.
- **Account health** needs Seller Performance switched on in DataDoe per account (it's off on Habit Nest).
- **Per-product ACoS.** The profit table has ad spend per product but not ad-attributed sales, so Products shows per-product TACoS; ACoS stays account-level.
- **Custom domains for client portals.** Portals live on rocco.works/c/…, agency-branded, no Rocco name.
- **Weekly client emails** need `RESEND_API_KEY` and `EMAIL_FROM` in Vercel.
- **Objections doc (D7).** Received later on Dec 7 (docs/OBJECTIONS.md). 42 answer pages written; 25 live, 17 drafts waiting on their "Must be true" (list in docs/PROGRESS.md). Versus pages built the same day (5 new, URLs from the doc redirect to /compare/<slug>).

