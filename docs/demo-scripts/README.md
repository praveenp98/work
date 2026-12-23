# Demo scripts, one per feature (Dec 22, 2026)

Inventory and status for every feature: `docs/FEATURES.md`. The 2-minute brand film is `docs/DEMO-SCRIPT.md`; the conversation-style videos are `docs/VIDEO-SCRIPTS.md`. These are short (30–60 s) single-feature demos for LinkedIn, X, the product pages and cold-email replies.

Each file has: status (from `lib/status.ts`), the **must be true** line (check it the day you record), the hook, the script word for word, the shot list, and what not to show.

## Record first (status live or works today)
| Order | Script | Why first |
|---|---|---|
| 1 | [today-jobs](today-jobs.md) | Bids and negatives are the only writes made live. The core of Rocco. |
| 2 | [free-tools](free-tools.md) | Works today, no account, sample data built in. |
| 3 | [ai-shopping](ai-shopping.md) (free part) | Works today, no account. Timely. |
| 4 | [free-first-look](free-first-look.md) | Read-only, works today. The main CTA. |
| 5 | [rocco-logs](rocco-logs.md) | Read-only, never changes Amazon. |
| 6 | [launch-kit](launch-kit.md) (free plan part) | The 90-day plan works with no account. |
| 7 | [image-studio](image-studio.md) (make + download part) | Making and downloading images works today. |

## Waiting on a live test (record the plan screens now, the "done" shot later)
| Script | Waiting for | Flip when |
|---|---|---|
| [connector](connector.md) | first live change made from a Claude chat | Praveen's first `make_changes` from Claude; then the connector line in lib/status.ts |
| [listing-calendar](listing-calendar.md), [listing-rewrite-keywords](listing-rewrite-keywords.md) | first live listing write | `listing_copy` → live in lib/status.ts |
| [ai-shopping](ai-shopping.md) (details fill) | first fill on a real product | same |
| [aplus-skill](aplus-skill.md), [image-studio](image-studio.md) (publish part) | first A+ publish / slot image on a real account | `aplus`, `listing_images` → live |
| [new-campaigns](new-campaigns.md), [ad-depth](ad-depth.md) | first live campaign, budget, placement, budget rule | `sp_other` → live |
| [brand-ads](brand-ads.md) | first live SB product image ad; video needs the video provider key | `brand_ads` → live; `brand_video` → on |
| [reseller](reseller.md) (price match, aged) | first live price change + Undo | `prices` → live |
| [restock](restock.md) | first live shipment plan, then cancel | add a restock line to lib/status.ts |
| [texting](texting.md) | one live text answered and one YES approval on a test phone | Praveen confirms |
| [agency](agency.md) | none for the queue and report; each job follows its own status | — |

## Where to record
- **/demo** (public): the demo account, made-up brand and numbers, labelled on the page. Has Today, Search terms, Change log, Autonomy, Messages.
- **Public pages:** /tools/ai-shopping-check, /free/*, /launch, /listings, /logs, /logs/setup, /brand-ads, /reseller, /agency, /connector, /aplus-skill, /pricing.
- **Dashboard pages** (`/w/<token>/…`): only on the made-up **Oakline Kitchen** workspace. On your laptop run `./scripts/demo.sh`, then open `http://localhost:3100/api/dev/demo`: it builds the workspace from `fixtures/` (bamboo cutting board, $29.99, 12 jobs, ACoS 30%) and opens Today. It runs on an in-memory store with Supabase, DataDoe, payments and texts blanked and Amazon writes off, so nothing real is read or changed; restart the script for a fresh copy. **Never Habit Nest or a client account.**
- **`/demo/brand-ads`**: rebuilt on the same made-up brand with drawn product images (Dec 22); fine to film.
- **Claude with the connector:** a Claude account connected to the made-up workspace, not to a real Amazon account, until the live tests are done.
- Recording setup: same as docs/DEMO-SCRIPT.md (Chrome 1440×900 at 110%, Do Not Disturb, voice recorded separately, captions burned in).
