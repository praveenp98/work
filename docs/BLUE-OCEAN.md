# Blue ocean brainstorm (Dec 21, 2026)

Praveen: make the landing page about the MCP so people start using Rocco, lower the price, and find a blue ocean. Brainstorm only; nothing decided.

Filters for each idea: nobody owns it yet · already built in Rocco · reachable with the leads we have · easy first yes.

| # | Idea | Who | Why it's open | Built? | Leads we have |
|---|---|---|---|---|---|
| 1 | **Safe hands for AI on Amazon:** any AI (Claude, ChatGPT, Grok Bot) works on the account, but every change is approved, logged, undoable, kill switch, Agent Policy built in | Sellers already letting AI touch Seller Central | Everyone sells "AI does it"; nobody sells "AI can't wreck it" | Yes (gateway, log, Undo, kill switch) | Sellers posting about Grok Bot / AI agents (reply board) |
| 2 | **Listing studio in Claude:** A+, images, title, bullets made in the chat and published to Amazon, pay per listing | New brands, brands with weak listings, agencies | Image AI tools don't publish; agencies charge hundreds per A+ page | Yes ($19 per listing, A+ skill) | 814 brands, 210 test brands |
| 3 | **Agency white-label:** the agency gives each client "a Claude that knows your account", under the agency's name | Amazon agencies | Agencies fear AI replacing them; this makes them the AI provider | Partly (agency plan, per account) | 1,011 agencies, 744 drafted emails |
| 4 | **Agency watchdog:** brand owners see every change their agency made and what it did | Brands paying an agency | Nobody sells oversight of agencies | Partly (change history import, log) | Brands; clashes with idea 3 |
| 5 | **Owner's brief:** the founder who never opens Seller Central asks Claude or gets a morning text: "how did we do, what needs a yes" | Founders, CEOs, family brands | Tools are built for operators, not owners | Partly (reminders, Ask Rocco, approve by text) | Brands |
| 6 | **Launch kit for products not on Amazon yet:** photos in, listing copy, images, A+ and first campaigns out | First-time sellers | Courses and freelancers, no self-serve tool that also publishes | Yes (link mode, write it for me, launch ads) | Reddit beginners |
| 7 | **Reseller safety:** invoice vault, Buy Box, aged stock; ready when Amazon asks for invoices | Resellers, wholesalers | Pain-heavy, few tools | Yes (invoice vault, reseller plan) | Reddit, X resellers |
| 8 | **Ready for AI shopping:** listings written so Amazon's AI shopping assistant and outside AI answers pick them | All brands | New in 2026, few tools; no Amazon trademarks in our name or claims | Partly (listing copy) | Brands |

Red ocean (avoid as the headline): "Amazon MCP", "AI PPC manager", "AI account manager": Amazon Ads MCP + free Ads Agent, DataDoe's own MCP, DataDive, Dr. PPC, Perpetua and others.

First pick to test: 1, with 2 as the first thing people try (visual, quick yes). Then 3.

## Idea 9 (Praveen, Dec 21): Listing calendar
Every month Rocco reads the account's own Search Query Performance and Brand Analytics plus the seller calendar (`lib/season.ts`), and refreshes each top listing for what shoppers search that month. The seller approves the month's plan; changes go live with Undo; Rocco measures search share before and after.

- **Why it's open:** listing tools (Helium 10, Jungle Scout, DataDive) write a listing once. Nobody keeps it current every month from the account's own search data and publishes it.
- **Already built:** listing writer fed by selling searches, title/bullets/backend saves with Undo, A+ and image studio with publish + Undo, SQP + Brand Analytics (on), seller calendar, keyword watch.
- **To build:** monthly planner per ASIN (searches rising this month vs last month, and vs last year where the history exists), a "this month's changes" approval card, after-change measurement and auto-Undo suggestion when share drops.
- **Do it safely:** keep the title's core words and the main image stable (frequent title changes can cost ranking); rotate the seasonal layer: bullet order and one seasonal bullet, backend search terms, one A+ module, secondary images. Every change needs the seller's yes (rule 6).
- **Who:** brand-registered sellers (A+, SQP and Brand Analytics need Brand Registry), and agencies doing this by hand.
- **Price idea:** per listing per month (e.g. $19–29) or a bundle (10 listings); recurring, unlike one-off A+.
