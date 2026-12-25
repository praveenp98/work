# Tactics library

One place with the tactics good Amazon managers use, for brands, resellers, agencies and vendors. People read it on `/tactics`; Claude reads it through the Rocco connector (`amazon_tactics`).

## What makes it worth paying for
Generic Amazon SOPs and Claude skills are already free (Nexscope 52, AdLabs 13, Marketplace Ad Pros 13). So a list of tips won't sell. Each tactic here has things those mostly lack: when **not** to use it, the maths with real numbers, how strong the proof is, the source, and a prompt that runs it on the seller's own account.

The next step up is our own proof: run a tactic on a real account and publish before and after. Nobody can copy that.

## Funnel
1. Post one tactic on X, LinkedIn or Instagram: the surprising number and the idea, not the steps.
2. The post says: "Paste this post's link at rocco.works/tactics to open it."
3. That one tactic opens in full, free, with no email.
4. They see the other tactics, locked, with their one-line numbers. That is where the offer goes.

Copied from notostyn.com, which asks for the link and then for a follow. We leave the follow out: we can't check it.

**After posting:** add a line to `content/tactics/posts.json` and deploy. The paste box is hidden while the list is empty.
`[{ "url": "https://x.com/<account>/status/123", "tactic": "max-cpc-by-goal" }]`

## Who can open what
| Who | Opens |
|---|---|
| Everyone | The 13 free tactics, and the idea, number, proof and source of all others |
| Someone with a post's link | That post's tactic (signed link; it can be passed on) |
| Hire Rocco and Rocco Agency | Everything, on the site (in a browser that holds the team) and in the connector |
| Library buyers | Everything, on the site and in the connector, while paid |

## Price (approved Dec 24, 2026)
**$29 a month or $290 a year**, all tactics, on the site and in Claude, with new ones added. Included in Hire Rocco and Agency. 14-day money back.
- It's an add-on on the team (`ws.tactics`), not a plan: it never gives access to Rocco, and never counts as a hire.
- Flow: `/tactics` or a locked tactic, `POST /api/tactics/checkout`, Dodo, `/tactics/welcome` (asks Dodo's API, then opens the library). Code: `lib/billing.ts` `syncTactics`, `lib/tactics.ts` `hasLibrary`. Setup: `docs/DODO-SETUP.md`.
- The buyer's browser holds the access until they sign in with Google; the welcome page asks them to. Someone who pays in an in-app browser and never signs in has to email us.
- Partners get their 20% on it like on other plans.
- Raise the price at 60+ tactics or with our first own test results.

## Business model idea (not decided, nothing built)
Agency people lose work to AI software; sellers have AI and are afraid to break their account. Rocco can sit between them: managers bring the tactic, sellers run it with preview, approval and Undo.
- Managers get their name on the tactic, leads, and a share of the money. The existing 20% partner share is the starting point. Paying authors from library income needs Praveen's decision.
- The "party": a weekly live hour. One manager runs one tactic on a real account, everyone runs the same prompt on theirs, read only, and posts what they found. Results become proof on the tactic page.
- Test it before building: one manager, one tactic, one hour, 10 sellers. Worth repeating if 5 or more run it on their own account and 2 buy.

## Adding a tactic
Copy any file in `content/tactics`. `lib/tactics.test.ts` names what's missing. Rules:
- Read the original page. Write it in our own words and link it.
- Pick the honest proof level: Published by Amazon / Measured across accounts / One company's claim / Working method / Worked example.
- Mark our own example numbers as ours.
- Every prompt ends by changing nothing without approval.
- Nothing that breaks Amazon's rules, even if a well-known podcast teaches it.

## Weak spots
- None of these has been run on an account by us.
- Clusters: 4 of the 10 reseller tactics come from one Seller Assistant report, 3 of the agency ones from one Quickfire webinar, 9 of the 23 brand ones from Olifant Digital, and 9 of the 10 vendor ones from MerchantSpring pages (several different speakers). Most sell software or services.
- `bundle-letters-before-january-11` is dated: check Amazon's policy again after Jan 11, 2027 and rewrite it.
- Left out until a second source confirms them: ad prompts opt-out, the 75-character title change.
