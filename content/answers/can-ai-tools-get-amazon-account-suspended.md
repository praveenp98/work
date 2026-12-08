---
slug: can-ai-tools-get-amazon-account-suspended
question: "Can Rocco get my Amazon account suspended?"
buyer: all
topic: "Trust"
updated: 2026-12-07
author: Veen
must_be_true: "Caps enforced in code; listing compliance check before any listing write"
published: true
source: docs/OBJECTIONS.md
---

# Can Rocco get my Amazon account suspended?

Very unlikely. Rocco only uses Amazon's official APIs, never your login or scraping. Bid, budget and price changes are normal seller actions, capped in code (bids move at most 20% a step), logged and undoable. Listing text passes a compliance check for banned claims before it goes to Amazon, and always needs your approval.

## Details

Suspensions come from policy breaks: banned claims, review manipulation, IP complaints, poor order metrics. Rocco blocks the listing claims Amazon removes most (disease and FDA claims, germ-killing claims, links, promotions) and flags risky ones.

At most 300 changes per account per day, and every change records who approved it and the old value.

## FAQ

### Does Rocco log in to Seller Central?

No. It works through Amazon's official APIs via DataDoe. You connect with Amazon's own sign-in page and Rocco never sees your password.

### What if I want everything stopped?

Pause one account from the Account page, or disconnect it. Nothing is changed while paused. Disconnecting also stops DataDoe fetching the account's data.
