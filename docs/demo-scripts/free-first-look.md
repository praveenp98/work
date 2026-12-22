# Demo: connect free, see your own account first

- **Status:** works today, read-only. Writes are refused until the seller picks a plan (402 → hire sheet).
- **Must be true:** "Connect your Amazon · free" opens Amazon's own sign-in through DataDoe; sales and stock come in within hours; Amazon can take up to 48 hours to send ads history the first time; checkout opens at the first approved change.
- **Plans:** free; pay at the first approved change. **Length:** 40 s.
- **Hook:** "See every fix for your account before you pay a cent."

## Script

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "Every Amazon tool says it'll save you money. Rocco shows you on your own account first. Free." | Home page, the "Connect your Amazon · free" button |
| 0:05–0:15 | "You connect on Amazon's own sign-in page, through DataDoe, an Amazon-approved data partner. No password shared with us. Read-only until you hire Rocco." | Speed-ramped connect flow (Rocco side only; blur any account names) |
| 0:15–0:28 | "Then you see everything: the fixes it found, profit per product, and what's been changed in your ads before Rocco, from Amazon's own history." | Made-up workspace: Today jobs, the "Before Rocco" history line |
| 0:28–0:35 | "Like a fix? Hire Rocco and approve it. That's when you pay." | Tap Approve → the hire sheet |
| 0:35–0:40 | "Fourteen days to try it. Not useful, every cent back. rocco.works" | End card |

## Shot list
1. rocco.works home → the CTA.
2. Connect screen (`components/start/ConnectAmazon.tsx` checklist). Don't film Amazon's own pages with a real seller name.
3. Made-up workspace: Today (read-only jobs), Change log "Before Rocco".
4. Tap Approve → hire sheet.

## Don't
- Don't promise data "instantly": ads history can take up to 48 hours.
- Don't show a real account.
