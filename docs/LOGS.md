# Rocco Logs: one change log for every tool

Product 4 of `docs/PLAN-3-PRODUCTS.md` (section 8). Every change to a connected Amazon account, whichever tool made it, in one log people and AI can read: filters, sorts, groups, search, downloads, alerts, an agency rollup and a monthly client report.

## Sources

| Source | `source` | What it is | Who / why known? |
|---|---|---|---|
| Rocco | `rocco` | Rocco's own changes: approved jobs (`store.listActions`), listing edits (`ws.amazon.listingEdits`), other gateway writes (`store.listWrites`: Actions page, tidy, undo). Built on the fly by `roccoEntries`, never copied. | Yes |
| Reported | `reported` | Another tool says what it changed: connector tool `log_change` (Claude / ChatGPT project instructions) or the Claude Code hook (`POST /api/log/ingest`). Stored in `log_entries`. | Tool yes, who/why if given |
| Amazon's ads change history | `amazon_history` | DataDoe `amazon_ads_entity_history` (Sponsored Products + Sponsored Brands: campaigns, ad groups, ads, keywords, targets; bids, budgets, on/off, created). Pulled daily. | No (Amazon doesn't say) |
| Listing snapshot | `snapshot_diff` | DataDoe `amazon_listings_with_cogs` (current listing per SKU) exported daily; title, bullets, backend search terms, description, price, status compared with the last snapshot. | No |
| Ads settings history (Dec 21) | `snapshot_diff`, `raw.feed: "ads_settings"` | DataDoe `amazon_ads_campaigns_history`, `amazon_ads_ad_groups_history`, `amazon_ads_targets_history`: Amazon's full settings, observed about every 48 h (large target lists weekly). Consecutive observations per entity are compared: budget, on/off, bid (ad group default + target), name, bid strategy, placement adjustments. **The only source for Sponsored Display**; also catches SP / SB settings the change history misses. Row time = the observation that first showed it, `raw.seenFrom` = the one before ("seen between"). `lib/rules/log-settings.ts`. | No |
| Promotion versions (Dec 21) | `snapshot_diff`, `raw.feed: "promotions"`, area `promo` | DataDoe `amazon_promotion_versions`: a new version each time a coupon / promotion's discount, dates, budget or product list changes. Each new version = one row with only what changed. The first `seed` version is the starting point (not logged); a first `poll` version = "created". `lib/rules/log-feeds.ts` `promoEntries`. | No |
| Listing change notices (Dec 21) | `amazon_history`, `raw.feed: "branded_content"` | DataDoe `amazon_notifications_branded_item_content_change` (SP-API BRANDED_ITEM_CONTENT_CHANGE, about 2 h): which of title / bullets / description / images changed on a Brand Registry ASIN, with the exact time. Names of what changed, not the text. **Off by default in DataDoe**: used once switched on (`findSource` reports `enabled: false` → skipped). `brandedEntries`. | No |
| Weekly A+ check (Dec 21) | `snapshot_diff`, `raw.feed: "aplus"`, area `aplus` | One read Action a week per account, `AMAZON_APLUS_CONTENT_PUBLISH_RECORDS_FIND` for up to 50 ASINs from the listing snapshot (active first), through `runAction` (gateway: reads pass, never recorded as writes). The live A+ document key per ASIN is kept in `ws.amazon.logSync[acct].aplus` and compared week over week: A+ changed / added / removed. `aplusKeys`, `diffAplus`, `readAplus`. | No |

**Two Amazon sources, one change** (`dedupeObserved`, run inside `mergeLog` and before the ingest matching): an ads settings diff is dropped when the change history has the same entity id, kind of change and new value inside its "seen between" window (±1 h), so SP / SB changes show once, with the history's exact time. SD has no history rows, so its diffs always stay. A listing change notice for a field the daily snapshot also caught is dropped and its exact time goes on the snapshot row (`raw.changedAt`).

**Merging** (`lib/rules/log-merge.ts`, pure): a claimed entry (rocco / reported) and an observed one (history / snapshot) are the same change when they are in the same account, the same kind of change, within ±6 h (snapshot: claim up to 26 h before the snapshot; when the observation has `raw.seenFrom`, anywhere from 6 h before that check to 6 h after the next), and nothing contradicts them (ids, campaign, new value). A+ and promotion claims match an observation of the same kind in that window even without an id (Rocco's A+ publish writes carry none). The merged row keeps who/why from the claim and Amazon's ids + old value from the observation (`confirmed: true`). An observed change nobody claimed is **outside Rocco** (`outside: true`), except Amazon budget rules, which Amazon names.

Matches between reports and observations are also saved on both rows (`match_id`) during the daily ingest, so the pairing survives.

## Limits (say these, they're true)
- Sponsored Display is not in Amazon's change history. SD changes come from the ads settings history, so they show **"seen between" two checks about 48 h apart** (large target lists weekly), not the exact time; two changes between checks show as one (only the net change), and a change undone before the next check doesn't show at all.
- The same 48 h granularity applies to SP / SB settings the change history missed. Read every ~2 days with a 10-day window, so a row can appear up to ~2 days after the check that saw it.
- The listing snapshot is daily: two changes on the same day show as one, and the time shown is when Rocco saw it ("seen …"), not when it was made.
- Images: only from Amazon's listing change notices, which need the table **switched on in DataDoe Settings → Data** (Praveen, per DataDoe organization) and cover **Brand Registry ASINs only**. They say *that* the title / bullets / description / images changed, not to what. Until switched on, image changes by other tools come only from reports.
- Promotions: a change to **status alone doesn't make a new version** (DataDoe stores the status first seen), so "paused" / "ended" isn't logged. Configurations from before DataDoe added the table aren't available. A version whose earlier one is outside the 10-day window is logged without a "from".
- A+: checked **once a week**, up to 50 ASINs per account. It shows the week the live A+ page changed (new document), not what changed on the page, and not A+ edits that are waiting for Amazon's review.
- Put it back works on Sponsored Products only; SD / SB settings diffs, promotions, A+ and notices say so and point to the Amazon console / Seller Central.
- Self-reports are best effort: the AI reports when the project instructions tell it to; the hook only sees Claude Code tool calls.
- "Got worse after" / impact is the whole account's sales and ACoS 7 days after vs 7 days before (both windows complete), not proof about one change.
- The first daily pull asks Amazon for a full year of ads history; until then the page uses the "Before Rocco" history read at connect (`ws.history`).

## Code map
| File | What |
|---|---|
| `lib/rules/log-types.ts` | `LogEntry`, areas, results |
| `lib/rules/log-history.ts` | history rows → entries (`historyEntries`), stable ids (`logId`) |
| `lib/rules/log-diff.ts` | listing snapshot rows (`snapRows`, max 200 SKUs, active first) and `diffListings` |
| `lib/rules/log-merge.ts` | `roccoEntries`, `matchScore`, `matchEntries`, `dedupeObserved`, `mergeLog`, `reportId` |
| `lib/rules/log-settings.ts` | ads settings history → changes (`settingsEntries`, `budgetOf`, `placementsOf`) |
| `lib/rules/log-feeds.ts` | promotions (`promoEntries`), listing change notices (`brandFields`, `brandedEntries`), A+ (`aplusKeys`, `diffAplus`) |
| `lib/rules/log-view.ts` | labels, `isBig`, night (marketplace time zone), `impactOf`, filters/sorts/groups, `alertsOf`, `summarize`, `toCsv`, `toMarkdown` |
| `lib/change-log.ts` | I/O: `logExports` + `ingestLog` (daily sync; pulls `SETTINGS_PULLS`, `PROMO_PULL`, `BRANDED_PULL`; `extrasDue`, `aplusAsins`, `readAplus`), `loadLog` (merged log), `reportEntry` / `reportChange` (validation: account, area, entity, tool, no secrets, at within 7 days) |
| `lib/log-putback.ts` | `putBackPlan`: the reverse DataDoe Action for an outside change (budget, campaign on/off, SP keyword/target bid or on/off, price, title, search terms, bullets) |
| `lib/log-query.ts`, `lib/log-download.ts` | URL parameters (shared by page + downloads), the CSV / JSON / Markdown files |
| `lib/mcp/logTools.ts` | connector tools `log_change`, `account_log`, `account_log_summary` |
| `app/api/log/ingest/route.ts` | Claude Code hook endpoint |
| `app/api/w/log/route.ts` | Put it back: builds + dry-runs the plan, saves it to `ws.amazon.actionPlans` |
| `components/logs/LogTimeline.tsx`, `components/dash/PutBackButton.tsx` | the log page section |
| `app/w/[token]/log/page.tsx` | change log page (old sections kept below the new timeline) |
| `app/w/[token]/log.csv`, `log.json`, `log.md` | downloads, same filters as the page |
| `app/w/[token]/log/report/page.tsx` | client report, `?account=<id>&month=YYYY-MM`, print-friendly |
| `app/logs/setup/page.tsx`, `lib/log-setup.ts` | public setup: project instructions (copy) + Claude Code hook |
| `public/logs/rocco-log-hook.mjs`, `public/logs/claude-settings.json` | the hook and its settings snippet |
| `app/logs.css` | styles (theme tokens only) |

Tests: `lib/rules/log.test.ts`, `lib/rules/log-feeds.test.ts`, `lib/change-log.test.ts`, `lib/mcp/logTools.test.ts`, `lib/log-routes.test.ts`, `lib/log-page.test.ts`. Fixtures: `fixtures/amazon-ads-entity-history.csv`, `fixtures/amazon-listings-snapshot.csv`, `fixtures/amazon-ads-campaigns-history.csv`, `fixtures/amazon-ads-ad-groups-history.csv`, `fixtures/amazon-ads-targets-history.csv`, `fixtures/amazon-promotion-versions.csv`, `fixtures/amazon-branded-content-change.csv` (column names checked against DataDoe's export schema on Dec 21, metadata only).

## Daily pull (lib/datadoe-sync.ts)
Per group of accounts, after the usual exports: `logExports` makes **two read-only exports**: the ads history (365 days the first time any account in the group has no `amazon.logSync[acct].historyFrom`, else the last 3 days, overlapping; ids dedupe) and the listing snapshot. Both are `optional`: a missing table or a failed export never breaks the sync. Per account, `ingestLog` saves history entries, diffs the snapshot against the last one (snapshots table, `kind: "listings"`, `brand: "log:<account>"`; a new snapshot is stored only when something changed or none exists), saves the diffs, and matches the last 2 days of reports. Status per account in `ws.amazon.logSync`.

**Extra feeds (Dec 21)**, for accounts whose `logSync[acct].extraAt` is older than 44 h (so about every 2 days), with a 10-day window: the three settings history tables (accounts with Ads), promotion versions and branded content notices (every account). Each is optional on its own (a failed or switched-off table leaves the others, `src.enabled === false` → skipped quietly). **Weekly A+**: when `logSync[acct].aplus.at` is older than ~7 days, one read Action. A failure anywhere is caught: the sync and the rest of the log carry on.

**Cost (DataDoe AI tokens; an export is 2 tokens at any size, a read Action 0.5 per 100 items):**
| What | When | Tokens |
|---|---|---|
| Ads history + listing snapshot | daily, per group of accounts | 4 a day |
| 3 settings tables + promotions + notices | every ~2 days, per group | 10 per run ≈ 5 a day (notices skipped, so 8 ≈ 4 a day, while that table is off) |
| A+ publish records (≤ 50 ASINs, one Action) | weekly, per account | 0.5 a week ≈ 0.07 a day |

So about 9 tokens a day per group plus 0.5 a week per account. No writes.

**DataDoe tables to switch on (Settings → Data, https://app.datadoe.com/settings?tab=data):**
- `amazon_notifications_branded_item_content_change`: **off today** (checked Dec 21 on the connected account). Switch it on for image + exact-time listing changes (Brand Registry ASINs).
- Keep on (on today): `amazon_ads_campaigns_history`, `amazon_ads_ad_groups_history`, `amazon_ads_targets_history` (retention 180 days), `amazon_promotion_versions`, plus the existing `amazon_ads_entity_history` and `amazon_listings_with_cogs`.
- Action type `AMAZON_APLUS_CONTENT_PUBLISH_RECORDS_FIND` is enabled (checked Dec 21; Rocco's A+ studio already reads it).

## Put it back
Only for changes Amazon recorded (old value known), paid teams (`hasAccess`), not resellers (`refusal(ws, "actions_studio")`), approvers (`permit(ws, "approve")`). `POST /api/w/log { op: "putback", id }` builds the reverse Action, runs DataDoe's free validation (dry run, never reaches Amazon) and saves it as a normal Actions plan. Nothing changes until the person clicks Approve, which calls the existing `POST /api/w/actions { op: "run" }` (fresh check again, 30-minute expiry, `spend writes`, gateway, logged as Rocco with the approver). Optional note: `{ op: "note", id: planId, note }` before running. Rocco's own changes keep their own Undo.

## Free vs paid
- Free connect (audit) and every plan: the log (last year of Amazon's history straight away), filters, downloads, alerts, agency rollup, `account_log`, `account_log_summary`, `log_change`, the hook.
- Paid (`hasAccess`): Put it back, the client report.

## Limits and safety
- `log_change` and the hook share `spend(…, "logReports")`: 300 a day per workspace (`lib/security.ts`). The hook endpoint also allows 60 a minute (`allow`), 8 KB bodies, Amazon-tool names only, skips read-only calls (get/list/find/search…) and Rocco's own tools, masks emails, and refuses anything that looks like a key or password (`SECRET` in lib/change-log.ts).
- The hook script sends only the tool name and whitelisted input fields (ids, bids, budgets, prices, names, states); never keys, emails, phones, addresses or buyer data. It never blocks Claude Code (exits 0, 3 s timeout).

## Env
- Server: nothing new. Uses the existing DataDoe key and Supabase.
- Claude Code hook (on the seller's computer): `ROCCO_TOKEN` = the workspace link token (part after `/w/`). Optional `ROCCO_LOG_URL` to point at a preview deploy.

## Migration to apply (not applied yet)
`supabase/migrations/011_log_entries.sql` (also appended to `supabase/setup.sql`): table `log_entries` (one row per change, `id` text primary key, `ws_id` → workspaces on delete cascade, `account_id`, `at`, `area`, `entity`, `entity_id`, `campaign`, `from_value`, `to_value`, `source` check, `tool`, `who`, `why`, `result`, `match_id`, `raw` jsonb), indexes on `(ws_id, at desc)` and `(ws_id, account_id, at desc)`, RLS on (service role only, like the other tables). Apply it before deploying: until then, saving log entries on Supabase fails (the sync catches it and records `logSync[acct].errors`; reports through `log_change` / the hook would return an error).

## Setup for sellers
`/logs/setup`: connect Rocco, one Claude/ChatGPT project called "Amazon" with the instructions (copy button), and optionally the Claude Code hook (download + `ROCCO_TOKEN` + settings snippet).

## Not done
- Landing section for Logs (the theme pass covers it).
- Promotion status changes alone (not versioned by DataDoe).
- What changed inside an A+ page (the weekly check only sees a new document).
- None of the Dec 21 feeds has been run against a live account yet: column names come from DataDoe's schema, the A+ result shape is read defensively (`aplusKeys` returns null on an unknown shape, so nothing is logged rather than a false "removed"). Check the first live run's `logSync[acct]` counts.
- `/logs/setup` is not in the sitemap yet (`app/sitemap.ts` is a shared file).
