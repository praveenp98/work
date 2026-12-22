# Demo: Rocco Logs (every change from every tool, one log)

- **Status:** `logs` = **read-only**: reads and writes down, never changes Amazon. "Put it back" is a normal approved Action (dry-run checked, then the person approves). The Dec 21 extra feeds (ads settings history, promotions, weekly A+) haven't had their first live run yet.
- **Must be true:** Sponsored Display changes show as "seen between" two checks about 48 h apart, not an exact time; Amazon's history doesn't say who made a change ("outside Rocco" is all we know); images only once the listing-change table is on in DataDoe; the client report and Put it back are paid.
- **Plans:** Rocco Logs $39 per account/mo or $390/yr, minimum 5 accounts; also in every plan. **Length:** 50 s.
- **Hook:** "Your bid changed at 2 AM. Which tool did it?"

## Script

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "A bid changed at two in the morning. Was it you, your agency, your repricer, or an AI tool?" | Made-up workspace: Change log, one "Outside Rocco" row highlighted |
| 0:05–0:18 | "Rocco Logs puts every change to your Amazon account in one place. Rocco's own. Amazon's ads change history. A daily check of your listings. Promotions. And changes your other AI tools report." | Filter chips by source; scroll a mixed day |
| 0:18–0:28 | "When a change has a claim and Amazon saw it too, they're matched: who, why, and Amazon's old value. When nobody claimed it, it says so: outside Rocco." | Open a merged row (confirmed), then an outside row |
| 0:28–0:38 | "Filter by account, campaign or night-time changes. Download it. Send a client the monthly report." | Night filter → Export CSV → client report page |
| 0:38–0:45 | "Rocco Logs never changes your account. It only reads and writes it down." | The read-only line on /logs |
| 0:45–0:50 | "Thirty-nine dollars per account a month. rocco.works slash logs." | End card: rocco.works/logs |

## Shot list
1. Made-up workspace with fixture history (`fixtures/amazon-ads-entity-history.csv`, `fixtures/amazon-listings-snapshot.csv`) → /w/<token>/log.
2. Source filter, one merged row, one outside row.
3. Night filter, Export CSV, /w/<token>/log/report.
4. Public /logs and /logs/setup (the Claude Code hook and project instructions, 2 s).

## Don't
- Don't say Rocco knows *who* made an outside change: Amazon doesn't say.
- Don't promise exact times for Sponsored Display or settings changes ("seen between").
- Don't show Put it back being run on a real account.
