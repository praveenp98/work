# Changelog

Newest first. One short entry per shipped item (see docs/build-plan.md for the plan, docs/PROGRESS.md for the log).

## 2026-12-07
- **Agency: all-clients queue** (`/w/<token>/queue`, in the menu for agency teams): every client's open changes, filters by client, kind, $/mo and "put forward by a proposer"; approve per client; paused clients can't be approved.
- **Agency: roles.** Owner sets each member to approver, proposer or viewer (Team card). A proposer's tap puts changes forward (`ws.proposed`); the approver's tap makes them and the change log names both. Owner can require sign-in so the bare link is view-only.
- **Agency: per-client strategy.** Strategy adds a TACoS target, an ACoS ceiling and a launch / seasonal phase with an end date (`respectStrategy` in lib/strategy.ts); held changes are listed with the reason. Applied on Today, in the queue and to auto-approve rules.
- **Agency: white-label client portal** `/c/<signed link>` (one client, read-only, agency name/logo/colour, no Rocco name or links; new link revokes old) with PDF download; in-house PDF writer (`lib/pdf.ts`).
- **Agency: weekly client report email** with the PDF attached, sent in the agency's name (`/api/cron/client-reports`, Resend via plain fetch; off until `RESEND_API_KEY` + `EMAIL_FROM` are set).
- **Agency: client invite link** `/i/<signed link>` (14 days): the client connects their Amazon into the agency's Rocco from an agency-branded page and lands on a neutral page.
- **Agency: channel protection** (`lib/agency/channel.ts`): an agency's client contacts and their company domain are stored without marketing consent and flagged if they ever sign up for a Rocco lead magnet; every client-facing surface is agency-branded.
- **Modes: brand, reseller, agency, vendor.** `lib/modes.ts`: one per team, override per account (vendor connections default to vendor). The one onboarding question (before connecting), a first-screen card per mode (focus, what it leads with, one hint), today's jobs ordered by mode with the ones it doesn't lead with under More, suggestions from the connection (vendor account, 3+ accounts, plan). `/api/w/mode` takes `accountMode` (+ `accountId`), owner/approver only, logged. Mode never widens what the plan allows.
- **Controls: auto-approve rules.** `lib/controls.ts` + `/api/w/rules` + Controls card on the account page: per account or all accounts, which kinds (negatives, bids, budgets, pacing, placement, out-of-stock ad pause), cuts only or raises within a size, a daily cap per rule; limits clamped to the hard caps. Listing, price, new-campaign and removal changes always need a person. Autopilot now runs on rules (the old autonomy ladder reads as equivalent rules); each change names the rule as approver.
- **Controls: per-client pause.** `/api/w/pause`; the gateway refuses every write for a paused account; logged with who and when (control log on the change log page).
- **Controls: every job says why, expected effect and cap** (job cards).
- **Controls: undo.** Negatives are now undoable (Amazon's target ID is kept, removed with `AMAZON_ADS_TARGETS_REMOVE`); a "What can't be undone" list on the change log.
- **Controls: 7-day measurement shown as Kept / Reversed / Inconclusive with $** on each change and as a tally.
- **Roles (start of agency roles).** `lib/roles.ts`: owner, approver, proposer, viewer (existing members = approver); approve, undo, rules and pause need approver or owner; "sign-in required" option makes the bare link view-only.
- **Agent Policy: one Amazon gateway.** Every DataDoe call goes through `runAction` / `call` / `ddFetch`, which run the gateway (`lib/amazon/gateway.ts`): stop check, own-account check, approval, per-account pause, listing changes need a person, 300 changes per account per day. Every live write is logged (`amazon_writes`: old + new values, approver, 7-day measure date). Test fails if another file posts to DataDoe's Actions endpoint.
- **Agent Policy: global stop.** `amazon_stops` table + `/api/admin/stop`: halts reads and writes for one account, one organisation or everyone within 30 s on every server; deletes Rocco's recurring DataDoe exports in scope; cron skips stopped accounts.
- **Agent Policy: self-identification.** Every DataDoe call sends `User-Agent: Rocco/1.0 (automated agent; +https://rocco.works/agent)` and `x-rocco-agent` (pending DataDoe's confirmation of how it reaches Amazon). New /agent page.
- **Agent Policy: no model training.** `docs/data-policy.md` → /data-policy; code comments; benchmarks across teams are numbers only.
- **Cross-account isolation.** Account names unique per team; Ask Rocco and the manager use one account's changes and skips only (was all accounts); approve-by-text uses the job's own account (was the first account); isolation tests.
- **Hard caps on the server** (`lib/amazon/caps.ts`): bid ±20%, budget +100% / +$200 a step, placement 50 points, price 30%; refused before Amazon.
