# Rocco data policy

Updated: 2026-12-07

This page says what Rocco does with Amazon data, and what it never does. It follows Amazon's Agent Policy (Business Solutions Agreement, Section 19, in force since 4 March 2026). The same text is published at rocco.works/data-policy.

## Rocco is an automated agent
- Rocco is software, not a person. Every request Rocco makes toward Amazon goes through DataDoe, an Amazon-approved developer, and says it comes from an automated system (`Rocco/1.0 (automated agent; +https://rocco.works/agent)`).
- Rocco uses official access only: Amazon's Selling Partner API and Amazon Ads API through DataDoe. No scraping of Seller Central, no browser automation of Amazon, no stored Amazon passwords. You sign in on Amazon's own page; Rocco never sees your password.

## What Rocco reads, and why
- Ads (campaigns, search terms, placements), sales and traffic, inventory, listings, fees, account health, and (for vendors) purchase orders and payments. Only what the jobs on your dashboard need.
- Each account's data is used for that account only. One account's data, bids, search terms and products never appear in another account's view, AI prompt or report, including between the client accounts of one agency. Automated tests check this on every change to Rocco's code (`lib/isolation.test.ts`).

## What Rocco changes
- Nothing reaches Amazon until a person approves it, or an auto-approve rule the account owner set matches it (job type, maximum size, daily cap).
- Listing and A+ changes always need a person's approval, after a compliance check.
- Hard caps on the server apply whatever the screen or a rule says: bids move at most 20% a step, daily budgets rise at most +100% or +$200 a step, prices at most 30% a step (inside your own min/max), and at most 300 changes per account per day.
- Every change is logged with the old and new value, who proposed it and who approved it. Most can be undone in one tap. Seven days later Rocco measures it against the period before and marks it kept, reversed or inconclusive.
- Any account can be paused with one switch. Rocco can stop all Amazon access for one account, one organisation or everyone within one minute, for example if Amazon asks.

## No model training on Amazon data
- Rocco never uses Amazon data or materials to train or fine-tune any AI model.
- Rocco's AI (Anthropic's Claude, through the API) reads an account's numbers to rank jobs and answer questions about that account. That is inference only; Anthropic does not train on API data.
- "Rocco improves with every account" means better rules, thresholds and playbooks, learned from measured outcomes and stored as aggregate statistics with no account identifiers: for example, "negative keywords with 20+ clicks and no orders were kept 82% of the time across 40 accounts". No names, keywords, ASINs, products or prices ever leave an account. Benchmarks across teams use numbers only (`lib/store/merge.ts numbersOnly`).

## Keeping and deleting
- Uploaded report files are deleted after 24 hours.
- Disconnecting an account stops all access to it at once. Its data is deleted within 30 days.
- Closing your Rocco deletes your organisation's data within 30 days.
- Export everything (change log and reports, CSV or PDF) anytime from the Log page.

## Contact
Questions or deletion requests: human@rocco.works.
