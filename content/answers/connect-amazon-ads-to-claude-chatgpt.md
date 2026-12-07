---
slug: connect-amazon-ads-to-claude-chatgpt
question: "How do I connect Amazon Ads to Claude or ChatGPT?"
buyer: brand
topic: "AI & Amazon"
updated: 2026-11-17
ask: "which search terms are wasting money?"
author: Veen
published: true
versus: datadoe-claude
---

# How do I connect Amazon Ads to Claude or ChatGPT?

Add Amazon's Ads MCP server as a custom connector: https://advertising-ai.amazon.com/mcp for North America (-eu or -fe for Europe and Far East). Sign in with your Amazon Ads account. It needs Amazon Ads API access, which you apply for in the Amazon Ads developer console.

## Step by step

1. In Claude: Settings → Connectors → Add custom connector. In ChatGPT: Settings → Apps & Connectors → Advanced → Developer mode → Create.
2. Paste your region's URL: advertising-ai.amazon.com/mcp (NA), advertising-ai-eu.amazon.com/mcp (EU, UK, India, Middle East), advertising-ai-fe.amazon.com/mcp (Japan, Australia, Singapore).
3. Sign in with the Amazon Ads account that has API access.
4. Ask: "show me search terms with spend and no sales".

## Details

Amazon's Ads connector gives the AI access; you still decide what to change and remember to do it.

Rocco skips the setup: it connects to Amazon Ads directly (no Ads API approval needed), decides which terms to negate and harvest, moves bids at most ±20%, makes the changes you approve and checks each one a week later.

## FAQ

### What if I don't have Amazon Ads API access?

Apply in the Amazon Ads developer console. Approval can take weeks. Rocco connects without it: you sign in to Amazon Ads once and Rocco reads the search terms itself.

### Can ChatGPT apply changes to my ads?

Only through a connector that can write, and only what you approve. Rocco works the same way: nothing changes in your account until you approve it.
