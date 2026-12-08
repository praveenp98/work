---
slug: is-rocco-amazon-compliant
question: "Is Rocco allowed by Amazon?"
buyer: all
topic: "Trust"
updated: 2026-12-07
author: Veen
must_be_true: "Agent self-identification and a stop switch built; lawyer review"
waiting_for: "DataDoe confirming the self-identification reaches Amazon; lawyer review of the wording"
published: false
source: docs/OBJECTIONS.md
---

# Is Rocco allowed by Amazon?

Rocco connects through DataDoe, which reports it has completed Amazon's SP-API Data Protection Policy assessment. Rocco identifies itself as an automated system on every request, stops at once if Amazon asks, and never trains AI models on Amazon data, as Amazon's 2026 Agent Policy requires.

## Details

A stop switch halts every read and write for one account, one team or everyone within a minute, and it is logged.

Rocco uses official APIs only: no logins, no scraping.

## FAQ

### What is Amazon's Agent Policy?

Rules in the Business Solutions Agreement (Section 19, from March 4, 2026) for AI agents: identify as automated, follow the policy, stop when asked, and don't use Amazon data to build AI models.
