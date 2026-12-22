# Rocco data policy

Updated: 2026-12-08

This page says what Rocco does with Amazon data, and what it never does. It follows Amazon's Agent Policy (Business Solutions Agreement, Section 19, in force since 4 March 2026). The same text is published at rocco.works/data-policy.

## Rocco is an automated agent
- Rocco is software, not a person. It never calls Amazon directly: every read and change goes through DataDoe, an Amazon-approved developer, which calls Amazon with its own registered application under the authorization you gave it. Amazon's records show DataDoe's application, not the name Rocco.
- Rocco's own requests to DataDoe say they come from an automated system (`Rocco/1.0 (automated agent; +https://rocco.works/agent)`). DataDoe sends its own identification to Amazon; Rocco's is not passed on.
- Rocco uses official access only: Amazon's Selling Partner API and Amazon Ads API through DataDoe. No scraping of Seller Central, no browser automation of Amazon, no stored Amazon passwords. You sign in on Amazon's own page; Rocco never sees your password.

## What Rocco reads, and why
- Ads (campaigns, search terms, placements), sales and traffic, inventory, listings, fees, account health, and (for vendors) purchase orders and payments. Only what the jobs on your dashboard need.
- Each account's data is used for that account only. One account's data, bids, search terms and products never appear in another account's view, AI prompt or report, including between the client accounts of one agency. Automated tests check this on every change to Rocco's code (`lib/isolation.test.ts`).

## What Rocco changes
- Nothing reaches Amazon until a person approves it, or an auto-approve rule the account owner set matches it (job type, maximum size, daily cap).
- Listing and A+ changes always need a person's approval, after a compliance check.
- Hard caps on the server apply whatever the screen or a rule says: bids move at most 20% a step, daily budgets rise at most +100% or +$200 a step, prices at most 30% a step (inside your own min/max), and at most 300 changes per account per day.
- Every change is logged with the old and new value, who proposed it and who approved it. Most can be undone in one tap. Once the data is in (7 days for a blocked search, 14 for bids, budgets and new campaigns), Rocco measures it against the period before and marks it kept, reversed or inconclusive.
- Any account can be paused with one switch. Rocco's stop switch blocks every read and change Rocco asks for, for one account, one organisation or everyone, within one minute, and deletes Rocco's scheduled data exports. DataDoe's own regular data fetch keeps running until the account is disconnected (DataDoe has no pause); disconnecting stops it.

## No model training on Amazon data
- Rocco never uses Amazon data or materials to train or fine-tune any AI model.
- Rocco's AI (Anthropic's Claude, through the API) reads an account's numbers to rank jobs and answer questions about that account. That is inference only; Anthropic does not train on API data. Listing images are drawn by Google's Gemini API, which gets only a scene description and your product photos.
- DataDoe confirms in writing (its Terms, Privacy Policy and Data Processing Agreement, effective 3 December 2026) that it does not train or fine-tune any model on seller data. Its own AI features use Anthropic, OpenAI and Google for inference only.
- "Rocco improves with every account" means better rules, thresholds and playbooks, learned from measured outcomes and stored as aggregate statistics with no account identifiers: for example, "negative keywords with 20+ clicks and no orders were kept 82% of the time across 40 accounts". No names, keywords, ASINs, products or prices ever leave an account. Benchmarks across teams use numbers only (`lib/store/merge.ts numbersOnly`).

## Keeping and deleting
- Uploaded report files are deleted after 24 hours.
- Disconnecting an account stops Rocco's access at once and deletes Rocco's cached copy of its data. Rocco also disconnects it at DataDoe, which stops fetching it and purges its rows and files after 30 days (DataDoe keeps its security and audit logs for 12 months). The change log stays so you keep the record of what was changed.
- Amazon's authorization for DataDoe stays until you remove it: Seller Central (or Vendor Central) → Settings → User Permissions → Manage Your Apps, and Amazon Ads → Settings → Manage API access.
- Closing your Rocco deletes your organisation's data within 30 days.
- Export everything (change log and reports, CSV or PDF) anytime from the Log page.

## Contact
Questions or deletion requests: human@rocco.works.
