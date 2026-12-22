# Demo: Rocco in Claude (the connector)

- **Status:** reads work (OAuth and tool listing checked Dec 22). **No live change has been made from a chat yet.** The write it would make (bids, negatives) is itself live from the dashboard.
- **Must be true:** `todays_jobs` → the seller picks codes → `prepare_changes` shows the exact list and a one-time id valid 15 minutes → `make_changes` only after the seller's yes → `undo_change` puts one back; the approver is logged as "the team in Claude (Rocco connector)". Connector URL https://rocco.works/mcp/login.
- **Plans:** every plan (tools follow the plan). **Length:** 45 s.
- **Hook:** "Claude gives advice. Rocco keeps the receipts."

## Script (record now, stop before the write)

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:04 | "Claude gives advice. Rocco keeps the receipts." | Claude, new chat |
| 0:04–0:14 | "I ask Claude: what are today's jobs on my Amazon account? Rocco answers from the account: ranked, with the reason for each." | "What are today's jobs?" → todays_jobs list (made-up workspace) |
| 0:14–0:26 | "I pick the ones I want. Rocco lists exactly what will change, in Amazon, before anything happens." | "Do G1 and G3" → prepare_changes: the exact list |
| 0:26–0:36 | "Only after I say yes does it make the change. Every change is logged, with who approved it, and any one can be undone." | The confirm prompt; cut to the change log on the dashboard |
| 0:36–0:45 | "Add Rocco to Claude in about three minutes. rocco.works slash connector." | /connector → end card |

**Until the first live chat change:** the voiceover at 0:26 stays in the future tense as written ("Only after I say yes does it make the change"). Don't show "Done in Amazon" from Claude.

## Later shot (after Praveen's first live change from Claude)
"yes" → make_changes → "Done in Amazon" → the log row "the team in Claude (Rocco connector)". Then flip the connector line in lib/status.ts and the changelog.

## Shot list
1. Claude account connected to the made-up workspace.
2. todays_jobs, prepare_changes, the confirm step.
3. Dashboard change log (made-up workspace).
4. /connector page.

## Don't
- Don't connect a real Amazon account for the recording.
- Don't say "Rocco is in Claude's directory" until it's approved there.
