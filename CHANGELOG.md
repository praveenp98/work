# Changelog

Newest first. One short entry per shipped item (see docs/build-plan.md for the plan, docs/PROGRESS.md for the log).

## 2026-12-07
- **Agent Policy: one Amazon gateway.** Every DataDoe call goes through `runAction` / `call` / `ddFetch`, which run the gateway (`lib/amazon/gateway.ts`): stop check, own-account check, approval, per-account pause, listing changes need a person, 300 changes per account per day. Every live write is logged (`amazon_writes`: old + new values, approver, 7-day measure date). Test fails if another file posts to DataDoe's Actions endpoint.
- **Agent Policy: global stop.** `amazon_stops` table + `/api/admin/stop`: halts reads and writes for one account, one organisation or everyone within 30 s on every server; deletes Rocco's recurring DataDoe exports in scope; cron skips stopped accounts.
- **Agent Policy: self-identification.** Every DataDoe call sends `User-Agent: Rocco/1.0 (automated agent; +https://rocco.works/agent)` and `x-rocco-agent` (pending DataDoe's confirmation of how it reaches Amazon). New /agent page.
- **Agent Policy: no model training.** `docs/data-policy.md` → /data-policy; code comments; benchmarks across teams are numbers only.
- **Cross-account isolation.** Account names unique per team; Ask Rocco and the manager use one account's changes and skips only (was all accounts); approve-by-text uses the job's own account (was the first account); isolation tests.
- **Hard caps on the server** (`lib/amazon/caps.ts`): bid ±20%, budget +100% / +$200 a step, placement 50 points, price 30%; refused before Amazon.
