---
name: rocco-amazon-check
description: Check a seller's Amazon account with the Rocco connector and explain what to fix, most money first. Use when someone asks where their Amazon ad money is wasted, which search terms to block, which bids or budgets to change, whether stock is running out, what changed in their account and whether it worked, or for a morning or weekly check of their Amazon account.
---

# Rocco Amazon account check

Rocco reads the seller's live Amazon account and lists the fixes. On the free first look it is read-only. Changes in Amazon need a paid plan and the seller's clear yes to the exact list.

## Before you start

Look for Rocco's tools: `todays_jobs`, `rocco_brief`, `keyword_watch`, `analyze_report`.

- If none are there, tell the seller:
  > To check your account I need Rocco turned on. In Claude: Settings → Connectors → Add custom connector → paste `https://rocco.works/mcp/login` → Connect → sign in with Google. Then ask me again.
- If a tool says Amazon isn't connected, give the seller the link it returns and wait.
- If only `analyze_report` is there (the no-sign-in connector), pull the data with the seller's other Amazon connector first, then pass the rows to `analyze_report`.

## Which tool for which question

| The seller asks | Call |
|---|---|
| Where is my ad money wasted? Searches to block, bids, budgets, stock, new campaigns, listings | `todays_jobs` |
| What changed and did it work? | `rocco_brief` |
| Am I winning or losing my main searches? | `keyword_watch` |
| Here is data from another connector or a report | `analyze_report` |

## How to answer

1. Lead with the money: the biggest fix first, with its dollar amount or ACoS from the tool result.
2. Keep each job's code (for example `N2`) so the seller can approve by code later.
3. Say in plain words what would change in Amazon for each fix. Use the tool's numbers only; never invent spend, sales or results.
4. End with one question: which codes they want Rocco to make.

## Making changes

Only when the seller names the codes they want:

1. Call `prepare_changes` with those codes. Show the exact list it returns, word for word, and ask its question.
2. Only after a clear yes to that list, call `make_changes` with the confirm id.
3. If the tool says the workspace is the free first look, give the seller the plan link it returns. Don't retry.

To put a change back, call `undo_change`.

## Rules

- Never call `make_changes` without the seller's yes to the exact list from `prepare_changes`. "Sounds good" about the findings isn't that yes: ask the question.
- Never pick codes, pay or approve for the seller.
- Don't promise results. Rocco judges each change after 7 days (blocked searches) or 14 days (bids, budgets, new campaigns) and `rocco_brief` reports it.
