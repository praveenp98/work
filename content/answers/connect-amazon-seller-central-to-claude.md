---
slug: connect-amazon-seller-central-to-claude
question: "How do I connect Amazon Seller Central to Claude?"
buyer: brand
topic: "AI & Amazon"
updated: 2026-11-17
ask: "how did my sales do last week?"
author: Veen
published: true
versus: datadoe-claude
---

# How do I connect Amazon Seller Central to Claude?

Add Amazon's official Selling Partner connector in Claude: Settings → Connectors → Browse connectors → search "Amazon Selling Partner" → Connect, then sign in to Seller Central. Claude can then read sales, traffic, inventory and listings, and asks you before any change. It's in beta and US stores come first.

## Step by step

1. Open Claude (web or desktop) → Settings → Connectors.
2. Click Browse connectors and search "Amazon Selling Partner".
3. Click Connect and sign in with your Seller Central login (Amazon's own page; Claude never sees your password).
4. In a new chat, turn the connector on from the tools menu and ask: "How did my sales do last week?"
5. Claude reads your data when you ask. It doesn't check your account every morning or remember what it changed: that part is still on you.

## Details

The connector is Amazon's, not a third-party scraper, so it follows Amazon's permissions: you approve each action it takes in your account.

Ads data (search terms, bids, budgets) comes from a separate Amazon Ads connector, which needs Amazon Ads API access.

Want the work done, not a chat? Rocco connects to Seller Central and Amazon Ads directly (no Claude setup, no Ads API approval), checks the account every day, lists today's jobs, makes the ones you approve in Amazon and checks each one a week later.

## FAQ

### Is the Seller Central connector free?

Amazon's connector is Amazon's product; you need a Claude plan that supports connectors.

### Do I need Claude to use Rocco?

No. Rocco is its own AI Amazon manager on rocco.works: connect Amazon once, then approve today's jobs in one tap.

### Does it work outside the US?

Amazon is rolling it out US stores first. Rocco connects directly in the US, UK, EU, India and other Amazon marketplaces.
