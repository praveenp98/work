# AEO audit: rocco.works (Dec 9, 2026)

Method: OpenAEO's (github.com/wespreadjam/openaeo): discovery questions that never name Rocco, asked from an empty folder, then scored on mention / recommendation / citation. The plugin itself runs only in Praveen's local Claude Code; this audit follows its steps by hand. Raw answers: `docs/aeo/2026-12-09/`. Prompts: `docs/aeo/prompts.txt`. Rerun: `docs/aeo/run-claude.sh` (2-4 weeks after fixes, compare).

## Verdict
**Rocco is not in the running yet.** Claude (with web search) named Rocco in 0 of 12 discovery answers and cited rocco.works 0 times. Cause: the site is about 3 weeks old and Google had indexed 65 of ~150 pages (Search Console, Dec 4); Bing/ChatGPT likely fewer. Nothing on the site is blocking AI engines (checks below). This is a reach problem, not a page problem.

## Scoreboard (Claude + web search, 12 discovery prompts)
| Measure | Rocco |
|---|---|
| Mentioned | 0 / 12 |
| Recommended | 0 / 12 |
| Cited rocco.works | 0 / 12 |
| Why lost (all 12) | "Not in the running": not named, not cited |

Not yet measured: ChatGPT, Gemini, Perplexity, Google AI Mode, Copilot (by hand; paste-pack below).

## Who AI recommends instead (named in how many of 12 answers)
Teikametrics 11 · Scale Insights 10 · Perpetua 10 · Helium 10 / Adtomic 10 · Ad Badger 9 · SellerApp 6 · Pacvue 6 · Skai, Quartile, Jungle Scout, Intentwise, Dr. PPC, Atom11, Amazon Ads Agent 3 each · DataDoe 1.

Also named for "AI that checks my account every morning": **Amazon Seller Assistant (automations, Sept 2026)** and **Amazon's Selling Partner plugin for Claude**, both free. Rocco has no comparison page for either yet.

## Where the answers come from (cited domains, top)
adbadger.com 27 · g2.com 17 · capterra.com 13 · sellerapp.com 10 · scaleinsights.com 10 · revenuegeeks.com 9 · helium10.com 8 · advertising.amazon.com 7 · theretailexec.com 6 · salesduo.com 6 · ecommercefastlane.com 6 · drppc.ai 6 · webtonic.io 5 · designrush.com 4 · jarvio.io 4 · amalytix.com 4.

So: **G2 and Capterra listings** and **third-party "best Amazon PPC tools" lists** decide most answers. Small tools with their own clear pages (SellerPilot AI, SellerQI, AMALYTIX) do get cited once indexed, so Rocco's own answer pages will matter after indexing.

## Site checks (all pass)
- 16 crawlers (OAI-SearchBot, ChatGPT-User, GPTBot, PerplexityBot, Perplexity-User, ClaudeBot, Claude-User, Claude-SearchBot, Googlebot, Bingbot, DuckAssistBot, MistralAI-User, Meta-ExternalAgent, Amazonbot, Applebot): 200 on /, /pricing and an answer page. No bot challenge.
- robots.txt allows all; sitemap 152 URLs with real lastmod (fixed Dec 9); canonical correct on all; no stray noindex (help articles noindex on purpose).
- Prices are plain text on /pricing; schema: Organization + SoftwareApplication + Offer on home, Product + AggregateOffer on pricing.
- llms.txt / llms-full.txt live and match the site (prices, plans; no self-identification claim).
- Wrong facts: none found in our own pages after the Dec 8 trust fixes.

## Fix list (ranked by questions moved)
1. **Get indexed** (blocks everything): Search Console → resubmit sitemap + Request indexing for ~10 key pages a day; add the site to **Bing Webmaster Tools** (import from Search Console; Bing feeds ChatGPT search and Copilot); run `node scripts/indexnow.mjs` from your laptop (this cloud session's proxy blocks the IndexNow API). *Praveen.*
2. **G2 + Capterra listings** (cited in 17 and 13 of 12 answers' links): free vendor profiles, category "Amazon PPC software" / "Amazon seller tools". Then ask the first customers for reviews. *Praveen; listing text in docs/LAUNCH-KIT.md.*
3. **Third-party lists**: ask to be added to "best Amazon PPC tools 2026" posts that AI cites: revenuegeeks.com, theretailexec.com, ecommercefastlane.com, designrush.com, salesduo.com, webtonic.io, junglescout.com/blog, influencermarketinghub.com. One personal email each with the 3 facts (flat $279/mo, approve-every-change, ads + stock + Buy Box). *Praveen (ask before emailing: CLAUDE.md rule).*
4. **Directories the category uses**: Product Hunt, MCP registries (Claude Connectors Directory, ChatGPT apps: docs/DIRECTORY-LISTINGS.md), Amazon Selling Partner Appstore is not possible (DataDoe holds the app), SaaS directories in LAUNCH-KIT.
5. **Reddit and YouTube** (OpenAEO's two most-cited sources in their data): Praveen-written replies on threads asking for PPC tools (rules in marketing/copy/reddit-posts.md), and one YouTube walk-through of a real morning.
6. **New comparison pages** for what AI now recommends for "daily account check": Rocco vs Amazon Seller Assistant, Rocco vs Amazon's Selling Partner plugin for Claude (sourced, with "pick them if"). *Claude can build; needs facts checked.*
7. **Measure**: PostHog referrals from chatgpt.com, perplexity.ai, gemini.google.com, claude.ai, copilot.microsoft.com; add "An AI assistant (ChatGPT, Claude…)" to any "how did you hear" field. Rerun `docs/aeo/run-claude.sh` on Dec 23 and Jan 6.

## Paste-pack: ask these by hand in ChatGPT, Gemini, Perplexity, Google AI Mode, Copilot
Use a temporary/incognito chat, copy each answer with the copy button (keeps links), save as `docs/aeo/2026-12-09/<engine>/<id>.md`.
1. What's the best AI tool to manage Amazon PPC in 2026?
2. best AI Amazon advertising manager for a small brand
3. I spend every night fixing my Amazon ads and my ACoS is still bad. What software can just handle this for me?
4. my Amazon ads keep spending money on searches that never sell, how do I stop that automatically?
5. alternatives to Perpetua for Amazon ads
6. cheaper alternative to an Amazon PPC agency
7. Dr. PPC alternatives
8. best Amazon PPC tool for agencies managing many client accounts
9. Amazon repricing and Buy Box tool for online arbitrage resellers
10. can Claude or ChatGPT manage my Amazon ads for me?
11. Amazon PPC software that doesn't charge a percentage of ad spend
12. is there an AI that checks my Amazon account every morning and tells me what to fix?

Branded checks (not scored): "what is Rocco for Amazon sellers", "how much does Rocco Amazon manager cost", "rocco.works vs Dr. PPC". Watch for name collision with other "Rocco"s.

## Honest expectation
No one can make every engine recommend Rocco by Dec 16. Indexing takes days to weeks; listicle and directory placement takes weeks. Realistic near-term win: rocco.works cited for its own pages (answers, compare) once indexed, and Rocco named in answers that cite G2/Capterra after listings go live.
