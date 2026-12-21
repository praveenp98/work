# Rocco Logs: one change log for every tool

Product 4 of `docs/PLAN-3-PRODUCTS.md` (section 8). Every change to a connected Amazon account, whichever tool made it, in one log people and AI can read: filters, sorts, groups, search, downloads, alerts, an agency rollup and a monthly client report.

## Sources

| Source | `source` | What it is | Who / why known? |
|---|---|---|---|
| Rocco | `rocco` | Rocco's own changes: approved jobs (`store.listActions`), listing edits (`ws.amazon.listingEdits`), other gateway writes (`store.listWrites`: Actions page, tidy, undo). Built on the fly by `roccoEntries`, never copied. | Yes |
| Reported | `reported` | Another tool says what it changed: connector tool `log_change` (Claude / ChatGPT project instructions) or the Claude Code hook (`POST /api/log/ingest`). Stored in `log_entries`. | Tool yes, who/why if given |
| Amazon's ads change history | `amazon_history` | DataDoe `amazon_ads_entity_history` (Sponsored Products + Sponsored Brands: campaigns, ad groups, ads, keywords, targets; bids, budgets, on/off, created). Pulled daily. | No (Amazon doesn't say) |
| Listing snapshot | `snapshot_diff` | DataDoe `amazon_listings_with_cogs` (current listing per SKU) exported daily; title, bullets, backend search terms, description, price, status compared with the last snapshot. | No |

**Merging** (`lib/rules/log-merge.ts`, pure): a claimed entry (rocco / reported) and an observed one (history / snapshot) are the same change when they are in the same account, the same kind of change, within ±6 h (snapshot: claim up to 26 h before the snapshot), and nothing contradicts them (ids, campaign, new value). The merged row keeps who/why from the claim and Amazon's ids + old value from the observation (`confirmed: true`). An observed change nobody claimed is **outside Rocco** (`outside: true`), except Amazon budget rules, which Amazon names.

Matches between reports and observations are also saved on both rows (`match_id`) during the daily ingest, so the pairing survives.

## Limits (say these, they're true)
- Sponsored Display is not in Amazon's change history, so SD changes appear only when Rocco makes them or a tool reports them.
- The listing snapshot is daily: two changes on the same day show as one, and the time shown is when Rocco saw it ("seen …"), not when it was made. It has no A+ or image columns.
- Self-reports are best effort: the AI reports when the project instructions tell it to; the hook only sees Claude Code tool calls.
- "Got worse after" / impact is the whole account's sales and ACoS 7 days after vs 7 days before (both windows complete), not proof about one change.
- The first daily pull asks Amazon for a full year of ads history; until then the page uses the "Before Rocco" history read at connect (`ws.history`).

## Code map
| File | What |
|---|---|
| `lib/rules/log-types.ts` | `LogEntry`, areas, results |
| `lib/rules/log-history.ts` | history rows → entries (`historyEntries`), stable ids (`logId`) |
| `lib/rules/log-diff.ts` | listing snapshot rows (`snapRows`, max 200 SKUs, active first) and `diffListings` |
| `lib/rules/log-merge.ts` | `roccoEntries`, `matchScore`, `matchEntries`, `mergeLog`, `reportId` |
| `lib/rules/log-view.ts` | labels, `isBig`, night (marketplace time zone), `impactOf`, filters/sorts/groups, `alertsOf`, `summarize`, `toCsv`, `toMarkdown` |
| `lib/change-log.ts` | I/O: `logExports` + `ingestLog` (daily sync), `loadLog` (merged log), `reportEntry` / `reportChange` (validation: account, area, entity, tool, no secrets, at within 7 days) |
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

Tests: `lib/rules/log.test.ts`, `lib/change-log.test.ts`, `lib/mcp/logTools.test.ts`, `lib/log-routes.test.ts`, `lib/log-page.test.ts`. Fixtures: `fixtures/amazon-ads-entity-history.csv`, `fixtures/amazon-listings-snapshot.csv`.

## Daily pull (lib/datadoe-sync.ts)
Per group of accounts, after the usual exports: `logExports` makes **two read-only exports**: the ads history (365 days the first time any account in the group has no `amazon.logSync[acct].historyFrom`, else the last 3 days, overlapping; ids dedupe) and the listing snapshot. Both are `optional`: a missing table or a failed export never breaks the sync. Per account, `ingestLog` saves history entries, diffs the snapshot against the last one (snapshots table, `kind: "listings"`, `brand: "log:<account>"`; a new snapshot is stored only when something changed or none exists), saves the diffs, and matches the last 2 days of reports. Status per account in `ws.amazon.logSync`.

Cost: two extra DataDoe exports per group per day (at the current export price, about 4 tokens a day per group). No Actions, no writes.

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
- Coupons / promotions in the snapshot diff: no read-only DataDoe export for them was checked, so promo changes come only from Rocco or reports.
- A+ and image changes by other tools: not in any snapshot export; only via reports.
- `/logs/setup` is not in the sitemap yet (`app/sitemap.ts` is a shared file).
