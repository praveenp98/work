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
| Everyone | The 8 free tactics, and the idea, number, proof and source of all others |
| Someone with a post's link | That post's tactic (signed link; it can be passed on) |
| Hire Rocco and Rocco Agency, in the connector | Everything |
| Library buyers | Everything. **Not built: needs a price first** |

## Price proposal (not approved, not live)
**$29 a month or $290 a year**, all tactics, on the site and in Claude, with new ones added. Included in Hire Rocco and Agency.
- My Amazon Guy sells 520+ SOPs for about $1,000 a year or $2,500 once (seen in search results, not on its page). We have 28, so we can't ask that yet.
- MKT1 gives its marketing skills in Claude to paid newsletter subscribers. Same model as this.
- A subscription, not a one-time file: copies of My Amazon Guy's library are resold for about $20 to $40.
- Raise it when we have 60+ tactics or our first own test results.

## Adding a tactic
Copy any file in `content/tactics`. `lib/tactics.test.ts` names what's missing. Rules:
- Read the original page. Write it in our own words and link it.
- Pick the honest proof level: Published by Amazon / Measured across accounts / One company's claim / Working method / Worked example.
- Mark our own example numbers as ours.
- Every prompt ends by changing nothing without approval.
- Nothing that breaks Amazon's rules, even if a well-known podcast teaches it.

## Weak spots
- Only 3 reseller tactics, and all come from one repricing company. Next research goes here.
- The agency tactics all come from one operator, who sells agency software.
- Nine of the 17 brand tactics come from two sources (Olifant Digital 5, Sponsored Profit 4); both report their own data.
- Left out until a second source confirms them: ad prompts opt-out, the 75-character title change.
