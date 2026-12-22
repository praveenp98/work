---
account: Veen
slot: 2027-02-04 08:30 America/New_York
pillar: 4
type: comment-to-get
feature: Rocco connector in Claude (docs/demo-scripts/connector.md)
feature_status: reads work; no live change made from a chat yet (fix plan Dec 22)
keyword: CHECK
link: https://rocco.works/free/ai-ad-advice-second-opinion?utm_source=linkedin&utm_medium=social&utm_campaign=connector-claude
status: draft
hold: until the first live change from a Claude chat; if it hasn't happened by Feb 3, post as written (the status line already says so)
---

## Post

Claude gives advice. Rocco keeps the receipts.

Ask Claude about your Amazon ads and you get a good answer. Then it's gone. Nobody checks tomorrow whether that change lost money.

With the Rocco connector, Claude works from your account:
1. "What are today's jobs?" Rocco answers from your account, ranked, with the reason for each
2. you pick the ones you want
3. Rocco lists exactly what will change in Amazon, before anything happens
4. only after your yes does it make the change
5. every change is logged with who approved it, and any one can be undone

Status, plainly: the connector reads and plans today. The changes it makes are the same ones the dashboard has made live, but a change hasn't been made from a chat on a customer account yet. That's this week's test.

Setup takes about 3 minutes.

Already got AI advice you're not sure about? Comment CHECK and I'll send the free second opinion: paste the advice, and it checks each move against your numbers.

## Reply

Here you go: {link}
Paste the advice, add your search term report, and it marks each move agree / careful / don't.

## DM

Hi {first}, here's the second opinion tool: {link}
If you want the connector setup too, reply and I'll send it.
Veen

## Checks
- lib/mcp/amazonTools.ts flow (todays_jobs → prepare_changes 15-min id → make_changes → undo_change). "No live change from a chat yet" = PROGRESS Dec 22 fix plan. Edit "That's this week's test" once it has run (then flip lib/status.ts + the changelog).
- CHECK reply from §4.
