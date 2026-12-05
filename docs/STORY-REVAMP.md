# Story revamp: proposed homepage (Dec 3, 2026)

Praveen: "Make the whole site so someone landing on rocco.works understands everything in 1 minute: the full story, what can happen, and goes directly to pay."

**Preview:** `/preview/home` (app/preview/home/page.tsx, app/preview/home/story.css, components/preview/StoryPlans.tsx). noindex/nofollow, not in the sitemap or llms.txt, nothing on the site links to it. The live homepage (app/page.tsx) is unchanged. Hackathon tracker is on it via the root layout.

Seven sections, one screen each on desktop, ~60 seconds of scrolling. Every price comes from `lib/pricing.ts` / `lib/tier.ts` (the same constants as /pricing, /reseller, /agency). Sample numbers are labelled "sample". No em dashes, no testimonials, no invented results.

## 1. Hero (0 to 5 s)
- **Kicker:** For brand owners spending $3,000+ a month on Sponsored Products
- **H1:** Your Amazon ads, managed every morning. You just tap approve.
- **Lede:** Rocco finds where your Amazon account leaks money, lines up the fixes each morning with a dollar estimate, and makes each one in Amazon when you approve it.
- **Price line:** $2,790/year or $279/month · 14-day money-back guarantee · cancel anytime
- **Buttons:** Hire Rocco → (HireButton, same checkout as today) · See my account free first → (AuditButton). Under: "Free first look: connect Amazon, see the jobs Rocco would do. Read-only, no card."
- **Routes:** Arbitrage or wholesale? Rocco Reseller, $99/mo → · Agency with 10+ client accounts? Rocco Agency →
- **Visual:** static "Today's work" board, 3 job cards (one done), tagged "sample account · made-up numbers".

Why: who it's for, what it does, what it costs and the two next steps fit in one glance. The price is in the hero so nobody has to hunt for it. Resellers and agencies get routed out in one line instead of reading a page that isn't for them. Static visual instead of the animated LiveHero: faster, and readable in the 5 seconds a visitor gives it.

## 2. The problem (5 to 15 s)
- **H2:** Every Amazon account leaks a little money every day.
- **Sub:** Nobody has time to check every search term, bid and stock level each morning. These are the usual leaks:
- Searches that click but never buy · Bids that overspend · Running out of stock · Losing the Buy Box. Each: what it looks like in plain words, then one green line on what Rocco does about it.

Why: the visitor has to recognise their own pain before a price makes sense. Framed as typical leaks, no statistics (we have none we can source honestly).

## 3. How it works (15 to 30 s)
- **H2:** Connect once. Approve each morning.
- 1 **Connect Amazon:** about 2 minutes on Amazon's own sign-in, official data only, nothing changes until you approve (visual: ✓ Seller Central ✓ Amazon Ads, via DataDoe).
- 2 **Rocco lines up the jobs:** every morning the few jobs worth doing, ranked by dollars, each with the reason (visual: one sample job card).
- 3 **You tap approve. Rocco makes the change:** made in Amazon, logged, undoable, measured a week later; autopilot inside your limits if you prefer (visual: "✓ Done in Amazon · You approved · logged · check in 7 days · Undo", sample).

Why: the whole mechanism in three steps, and the three safety facts (official, approval, undo) are inside the steps rather than in a separate wall of text.

## 4. What can happen: your first 14 days (30 to 40 s)
- **Day 0** Connect and set your goal (profit or growth, target ACoS, budget limit); a first look at listings and Amazon's issue flags right away while history loads.
- **Day 1** First jobs, usually within hours; reason + dollar estimate; approve or skip and say why.
- **Day 7** First measured results: each change checked a week later; undo or auto-undo if worse.
- **Day 14** Decide: keep going, or one email for every cent back.
- **Honest line:** Early access: Rocco is new and results vary by account. We'll show real, dated results here as soon as the first accounts have them.

Why: "what happens after I pay" is the biggest unknown for a $2,790 decision. A dated path ending in the guarantee removes the risk without promising results.

## 5. Choose your plan (40 to 55 s)
- **H2:** Pick the one that fits. Start today. One Yearly / Monthly switch (the only plan-specific client JS).
- **Rocco Reseller:** $83/mo billed yearly ($990) or $99/mo. Buy Box match, aged stock, restock + stranded + profit per SKU, sourcing check. Button → same path as /reseller (Google sign-up with `plan=reseller_annual|monthly`, or `/api/hire`).
- **Hire Rocco (centre, highlighted, first on phones):** $233/mo billed yearly ($2,790) or $279/mo. Button → HireButton (same as /pricing).
- **Rocco Agency:** from $149/account/mo yearly ($179 monthly), $99 at 50+. Button "Start with 10 accounts" → same path as /agency (`plan=agency_annual|monthly&seats=10`); "More accounts? Pick the number" → /agency.
- **Guarantee line:** Every plan: 14-day money-back guarantee. Not useful? Every cent back, one email, no call, no forms. Cancel anytime. Secure checkout by Dodo Payments.
- If a plan's Dodo products aren't set (`resellerOn()` / `agencyOn()` false), its card says "Opening very soon. Details →" instead of a broken button (seen locally, where the env vars aren't set; production has them).

Why: the visitor who now understands should be able to pay without leaving the page. All three products side by side so each reader self-selects.

## 6. Trust (55 to 60 s)
**H2:** Your account, your call. Six cards: Official Amazon data (DataDoe, no scraping, no password) · Nothing changes without you (autopilot off until you switch it on) · Logged and undoable (Rocco says before you approve anything that can't be undone) · 14-day money back, cancel anytime · Self-serve software (no sales or onboarding call, a human on email) · Early access, said plainly (US live changes verified so far, other marketplaces early access, results vary, not affiliated with Amazon).

Why: answers the last objections right after the price, in the words support already uses (lib/help.ts).

## 7. Footer CTA
**H2:** Put Rocco to work tomorrow morning. Sub with price + guarantee. One big Hire Rocco button, then "Not sure yet? See my account free first → Read-only, no card." and "Not affiliated with Amazon."

## What changes on the real homepage if approved
1. app/page.tsx becomes this page's content (keeping the homepage metadata, canonical "/", Organization / SoftwareApplication / FAQPage JSON-LD). story.css moves into connect.css (or stays a route-level import).
2. Removed from the homepage (each still lives elsewhere): animated LiveHero, demo video + "Try a demo" buttons (on /demo), "I learn how you work", the change-log demo, data tools vs Rocco table, texting section (/text, help), Dr. PPC price bars + ValueCalc (on /pricing, /compare), the long FAQ (on /pricing and /help). The FAQ JSON-LD for SEO would need a short FAQ kept at the bottom or moved.
3. Nav "How it works" (`/#how`) still works (section 3 has `id="how"`); `#price` is the plans section.
4. /pricing could reuse StoryPlans as its top block so pricing reads the same everywhere.
5. Remove /preview/home after the switch.

## Open questions for Praveen
1. Keep the demo video somewhere in the story (e.g. a small "Watch the 2-minute demo" link in the hero), or leave it on /demo only?
2. Keep a short FAQ (5 questions) under section 7 for SEO/AEO, or rely on /pricing and /help?
3. Sticky "Hire Rocco" pill on scroll (StickyHire): left out to keep the page light. Add it back?
4. Agency button starts at 10 accounts. OK, or send agencies to /agency to pick the number first?
5. Hero visual: static board (proposed) or the animated LiveHero from today's homepage?
6. Should the "$3,000+ a month" kicker stay, given the plans section now also serves resellers and agencies?
