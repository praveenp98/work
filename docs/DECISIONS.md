# Decisions log

| Date | Decision | Why | Alternatives considered |
|---|---|---|---|
| 2026-11-16 | Product = AI Junior Account Manager for Amazon brands (ads + listings/Rufus + account health) | Real money pain (fees, ad waste, suspensions), founder has agency know-how and a network, high-ticket annual plans fit profit scoring | Wrapped engine (parked), Desi AI Trend Studio, Launch Grade scanner, build-in-public autopilot |
| 2026-11-16 | Ads pillar is first-class, led by Ad Waste Finder + Rufus Sponsored Prompts Auditor | Sponsored Prompts auto-enrolled with CPC billing since Mar 25, 2026; most sellers haven't looked; Ads MCP Server (Feb 2026) means sellers want AI to run ads | Listings-only tool |
| 2026-11-16 | Upload-first MVP; API/MCP "Connect mode" later (v1.1) | Ads API approval takes days to weeks; uploads deliver value on day 1 | API-first |
| 2026-11-16 | Pricing leans on annual plans (Pro $299, Brand $1,499, Agency $2,499) + small one-off fixes | Annual counts in full for the hackathon; outbound targets $1M–15M brands | Monthly-only |
| 2026-11-16 | GTM = warm network + outbound email to a bought Amazon-brand lead DB + deep SEO/AEO; paid ads only to boost proven reels | Paid marketing reduces the score; brands are reachable by email; SEO compounds after the contest | Paid ads first |
| 2026-11-16 | Cold email only from separate warmed sending domains, never the main domain | 2–3 week warmup needed; protects the main domain | Send from the main domain |
| 2026-11-17 | Paid ads capped at ₹10–20K, boost-only, profit recycled | Praveen's budget; ad spend is deducted from contest profit | Big US ad push (ruled out) |
| 2026-11-17 | Amazon warm-network path ruled out | Praveen has no Amazon network; B2B trust takes too long for 29 days | Consumer AI gift + Meta ads (pending go-ahead) |
| 2026-11-17 | All previous ideas killed for selection (Praveen's instruction); docs kept as archive | Find genuinely viral, contest-winning plays instead | See `docs/EXPLOSIVE-IDEAS.md` (Play A Shaadi Party Kit, Play B Hackathon Launchpad + Throne) |
| 2026-11-17 | **Amazon AI account manager (PRD v2) put ON HOLD** | Kill review: weak Rufus-ads hook, AI/free tools replace it, B2B too slow for 29 days, can't use agency credibility, scope too large (see `docs/KILL-MEMO.md`) | Continue as planned |
| 2026-11-17 | MCP "PPC brain" pivot explored, not adopted | Category already crowded (DataDoe, PPC Prophet, Agent Central, Helium 10 MCP, etc.); only distribution could differentiate | Distribution play; other idea; non-PPC Amazon gap (pending decision) |
| 2026-11-17 | **Chosen: Amazon Brain MCP server + mascot + X distribution, $99–400 founding lifetime plans** | Praveen's call: crowded = money flowing; win on ease, personality and distribution; zero-setup CSV roast avoids API approval | Homebuyer Case Builder (killed: market too small), TrustMRR-for-ads (killed), Higgsfield wrapper (killed) |
| 2026-11-17 | Goal raised to $50K profit; two-lane product (works beside Amazon's official Ads MCP for API holders, no-setup report lane for everyone else); raccoon mascot for US brand owners; cold email with a bought lead list (pending purchase approval) | Amazon's MCP needs Ads API credentials most small sellers lack; raccoon = US meme culture + 'digs through trash for money'; email reaches buyers X doesn't | CSV-only positioning, dog/owl mascots |
| 2026-11-17 | Mascot approved: raccoon "Rocco"; brand = mascot name; email domains + lead list approved for planning (no purchase yet) | Praveen said yes to both | Dog/owl mascots; separate brand name |
| 2026-11-17 | Plan renamed **"Hire Rocco"** (Dodo product, site, chat/text copy); pricing page simplified to one centered card | Praveen disliked "Founding Lifetime"; "Hire" fits the teammate story | Rocco for Life, Rocco Unlimited, just "Rocco" |
| 2026-11-17 | **Homepage = Boardy-style one screen: "Text Rocco"**; Text Rocco over iMessage (LoopMessage) for the whole team, answering from memory until Amazon API access; approvals by text queue for the team's AI | Praveen loves Boardy's no-app simplicity; texting builds a daily habit and team-wide use; works now without Amazon API approval | Long multi-section homepage; waiting for Amazon API before any texting |
| 2026-11-17 | **One plan: Rocco Founding Lifetime, $99 +$10 every 5 sales, cap $499** (unlimited brands, client reports included); ladder automated from Dodo payment count | Praveen's call: simpler decision + honest, automatic urgency; ~$49K at 180 sales vs ~220 sales under tiers | 4 tiers (Holiday/Seller/Pro/Agency), date-based price steps |
| 2026-11-17 | Onboarding = `/setup` wizard + `setup_check` MCP tool pointing to Amazon's official connectors (Ads MCP by region, Selling Partner) next to Rocco; Claude Code gets one-line commands + `/morning-check` | Seamless setup is the activation bottleneck; official connectors keep it within Amazon policy and avoid storing Amazon tokens ourselves | Building our own Ads API / SP-API app and OAuth (slow approval, token custody) |
| 2026-11-17 | **Payments: Dodo Payments** (static payment links + Dodo license keys) instead of Polar | Polar/Stripe can't onboard an individual in India; Dodo is a merchant of record for individuals and TrustMRR verifies Dodo revenue | Polar (blocked), Razorpay-only (USD buyers), Lemon Squeezy |
| 2026-11-17 | **Connector-first:** Rocco orchestrates the seller's Amazon connectors (Amazon Ads MCP / Ads API, SP-API, other tools) via `rocco_plan`; data comes in as connector JSON; approved changes go back out through Amazon's connector. File uploads are only a fallback | Praveen: pros don't download/upload spreadsheets; Amazon's connector gives AI hands, Rocco gives judgment + memory | Report-upload-first UX |
| 2026-11-17 | **Rocco = AI Amazon teammate, MCP-first.** Homepage leads with the connector URL. Memory via personal capability URLs (`/mcp/<secret key>`, hashed in Supabase), not OAuth. Free tier = top 3 fixes per report (shown, tracked, briefed); license = all fixes + bulk exports | Praveen: lead with MCP, daily-use teammate that tracks actions; capability URL = zero-signup memory that works in both Claude and ChatGPT today; limiting free fixes keeps a reason to buy while the loop itself is free | OAuth login (slower to ship, more friction), web-first roast, memory only for paid users |
| 2026-11-17 | Mascot = original flat-cartoon raccoon in a green hoodie, drawn as code (SVG, 4 poses); MCP server is stateless, no-auth, read-only, with paid fixes gated by Polar license key passed as a tool argument | SVG = crisp at any size, no image costs, easy new poses; no-auth keeps 'add connector' to 1 step; license-in-argument avoids building OAuth before launch | Commissioned illustration (slow), OAuth for MCP (later if needed) |
| 2026-11-17 | Domain = **rocco.works** (purchased by Praveen). Build v1 as a Next.js site: Ad Roast runs fully in the browser (file never uploaded), paid unlock via Polar license key, bulk file built from the seller's own bulk export IDs | Keeps the mascot name; in-browser parsing = strongest privacy promise + no 24h-deletion job; bulk export IDs are the only way to make a truly upload-ready file without the Ads API | Server-side parsing (Vercel 4.5 MB body limit, storage/deletion burden); fix list only |
| 2026-11-16 | New brand; ShelfPilot/FBAmz kept fully separate | Hackathon requires a new business; agencies excluded | Rebrand the agency kit |

## 2026-11-17 · New numbers get their own Rocco on the first text
Boardy-style: no wall. Texting Rocco = signing up. Teammates still join an existing team with "link CODE". Reason: Praveen's first test hit a loop of identical onboarding replies.

## 2026-11-17 · Journey: demo first, one link, one action per screen
- New texters see a demo brand's morning before any setup (immediate value), then get one link to their Rocco page.
- Setup is a one-card-at-a-time flow; raw URLs/config are hidden under "All URLs & config".
- Teammates join by a one-tap invite link, not by typing codes.
- Contact card is only sent with the exact number the person texted (shared lines rotate).

## 2026-11-17 · Moat = senior manager in iMessage, works every tool
Other MCPs (Amazon Seller Central/Ads, Helium 10, SellerSprite) are inputs, not competitors. Homepage shows them as tools Rocco works. Only name tools with an official connector.

## 2026-11-17 · Paywall only at value moments
Never paywall the demo, setup, first numbers or top-3 fixes. Ask when money is found, when a fix worked, when a locked fix is approved, or when a 2nd teammate joins. Paying unlocks automatically (no key pasting).

## 2026-11-18 · Homepage orbit = channels, not tools; no Amazon/Helium 10 logos
The circle shows where Rocco lives (iMessage, Claude, ChatGPT, Claude Code, Cursor, Calendar) with real logos. Amazon and Helium 10 marks aren't used (Simple Icons removed Amazon at Amazon's request; avoids implying affiliation). Tools are listed by name below.

## 2026-11-18 · Headline and Slack
Headline "I can run your Amazon business, try me." (Praveen). Slack added as a full two-way channel (Praveen approved), sharing the iMessage brain and memory.

## 2026-11-18 · iMessage data via the Claude bridge first
Until Amazon approves Rocco's API apps (on hold, Praveen to submit), the team's AI pulls through Amazon's connectors and Rocco pushes to iMessage/Slack. Pull triggers push; a one-tap morning link covers apps without scheduled tasks.

## 2026-11-18 · One dashboard per team; approve from the web
One Rocco = one team (solo = team of one; agencies: one per client, brand tabs inside). Dashboard approvals use the same queue as texts. No site-wide cap on opt-in taps (contacts count on first message sent).

## 2026-11-18 · $99/year after a 3-day card trial; no free plan; ladder counts paid charges only
Praveen: "I don't want to offer free plan. Better stay offsite than not paying and using." Yearly $99 with 3-day trial, price hike ladder kept, only paid charges count. Supersedes the one-time 'Hire Rocco $99 once' model and the free top-3 tier.

## 2026-11-18 · Sign-in connector everywhere; target owner-operators first
The private-key URL triggers Claude's 'no sign-in' warning, so setup uses /mcp/login (OAuth) and recognises the team via cookie. Amazon's SP connector needs the primary user to enable agents: owner-operators connect directly; teams send the owner a one-time message.

## 2026-11-18 · Hire-first homepage
Praveen: main CTA = Hire Rocco → paywall (trial sheet) → checkout. Texting is secondary. Below the fold: animated approvals feed (sample brand, labeled; no fake customer data).

## 2026-11-18 · No trial; +$10 with every hire; email then pay then set up
Praveen: "Skip trial direct pay $99 and mention… prices go up $10 every hire" and the localseo.to flow (ask, sign in, pay, then set up). Ladder step changed from every 5 hires to every hire (confirm if he meant every 5).
| 2026-11-19 | Hold Sign in with Amazon / direct Ads API until Praveen sorts a clean (non-agency) Rocco business account for the Ads Partner application | The partner program ties access to a Seller Central + Ads account; agency accounts can't be used (hard rule 1) | Use the agency's approval (ruled out) |
| 2026-11-19 | No buying/borrowing API access and no logging into sellers' accounts with Praveen's own credentials to pull data | Sharing API access breaks Amazon's terms; using a human login programmatically is scraping (hard rule 6); Praveen as a user in every account is a service, not self-serve (hard rule 2) | Invite-as-user + scripted console pulls (ruled out); invite a Rocco user + official Ads API (allowed once API access exists) |
| 2026-11-19 | Sign up with Google before paying (Hire → Google → pay → set up) | Real accounts: the team's Rocco survives new browsers/devices; matches the localseo flow Praveen likes; Google is one tap for sellers | Email magic link (needs Resend + DNS), email field only (no verification) |
| 2026-11-19 | Claude stays the place where Amazon edits happen; dashboard/iMessage approvals hand off with a one-tap Apply in Claude link | Amazon's connectors require their own preview + typed confirm in Claude, which is also our approval guarantee | Rocco applying edits itself (needs our own Amazon API access) |
| 2026-11-19 | Pricing → quarterly: $199 first 3 months, then $249 every 3 months; ladder removed; no salary comparison on the site | Praveen: $99/yr priced too low; Amazon managers are buyers too, so don't compare against their pay | $99/yr + $10 ladder (replaced); yearly upfront (books more per team for the contest) |
| 2026-11-19 | One light theme on every device; homepage rebuilt Boardy-clean (two-column sections, numbered steps, Claude section like boardy.ai/agents, floating Hire bar) | Praveen: desktop looked bad vs Boardy; one angle, one CTA | Keep dark mode |
| 2026-11-19 | Two versions by visitor country: US = Claude + Amazon connectors; elsewhere = Amazon's scheduled report emails to a Rocco inbox | Amazon's connectors in Claude/Quick are a US beta; Praveen (India) can test the report flow himself | One version for all |
| 2026-11-19 | Negatives need statistical or economic proof (expected orders ≥2, or spend > AOV × break-even, or junk intent); lag days; protected campaigns | Buyer: 10 clicks/0 orders isn't judgment | Keep simple threshold |
| 2026-11-19 | First real finding free before paying (top fix per analysis, approvable) | Buyer: show me my first useful finding before $199 | Pay first (replaced) |
| 2026-11-21 | Rocco's main path = direct Amazon connection through DataDoe (connect once, daily pull, approve → Rocco makes the change); team features removed from the UI; Claude/report inbox become secondary | Praveen: competitors put data in chat; Rocco wins by deciding + doing + checking. DataDoe gives connect, data and writes in every marketplace | Claude-first (US only), report inbox |
| 2026-11-22 | Pay at signup (Hire → Google → checkout → connect); no free first fix | Connecting Amazon and pulling data costs real money (DataDoe rows/tokens, Claude); free connects may not convert. Same flow as localseo.to | First finding free before paying (Nov 19) |
| 2026-11-22 | AI layer: Claude (Opus 5.5) as senior manager over the rules engine (picks, groups, why-now, brief), per-account memory/tuning, anonymized cross-account priors, Ask Rocco box | Judgment and a daily one-line read are what a manager adds; the rules engine keeps every number, so Claude can't invent money (codes and numbers are checked) | Claude writing fixes itself (rejected: unverifiable numbers); Haiku for cost (offered, not chosen) |
| 2026-11-22 | Stay on DataDoe (not MarketplaceAdPros); target 80–90% margin via 6-month retention, unused tables off, one export per table for all accounts | DataDoe bills tokens per export (2 at any size), not per account; after the fixes ~$930–1,240/mo at 100 sellers (82–88% margin). MAP is ~$470–990/mo for 100 brands, a competitor, and would need a rebuild | MarketplaceAdPros Boost / AI Connect; own Amazon APIs (after the hackathon) |
| 2026-11-22 | Opus 5.5 for every AI call (no Haiku) | Quality: Rocco must not look dumb | Haiku 5.5 to save ~$240/mo |
| 2026-11-22 | Pricing: $119/month or $1,190/year (2 months free), yearly first; 30-day money-back guarantee | Sellers pay ~$100+/mo for tools that do the work (MAP Optimization $149–179); yearly counts in full for the contest; guarantee lowers the risk of paying a new product upfront | $99/mo + $950/yr; quarterly $199→$249 |
| 2026-11-22 | Look: calm notes-style base (Boardy) with small Duolingo-style moments (count-ups, approve pop, progress meter), not a full gamified UI | A daily money tool must feel trustworthy and fast; delight at the moments that matter (a fix made, money saved) keeps people coming back | Full Duolingo-style gamification (streaks, XP) |
| 2026-11-22 | Dashboard = a few jobs (grouped by how managers work) with one approve each; one-click exact campaign from winners; budgets applied directly | Nobody wants 10+ single bid cards; grouping also cuts DataDoe tokens (one Action per type per job) | One card per change (old) |
| 2026-11-22 | Paywall uses only real urgency (calendar), real proof (anonymized live account), the seller's own numbers (5% illustration, labeled) and the guarantee | Fake timers or invented stats would break trust on a money tool | Countdown timers, invented testimonials |
| 2026-11-22 | "Tidy your campaigns": naming convention SP \| Product \| Targeting \| Keyword, one portfolio per product, flag mixed + idle; preview, apply, undo | Readable structure is what lets top managers run hundreds of campaigns; it's a visible, one-tap win that shows Rocco works like a senior manager | Renaming only; auto-splitting mixed campaigns (later, riskier) |
| 2026-11-22 | Messaging only after payment; approve-by-text only after the team has seen its jobs on the dashboard; default morning message links to the dashboard | Nobody should approve Amazon changes they never looked at; the dashboard is where every fix is explained | Approve-by-text from day one |
| 2026-11-22 | Skip asks one-tap why; reasons tune Rocco (strategy ×2 → stop suggesting; done/not now don't count) | Rocco should learn each team's style, like a new hire being told how things are done | Silent skips only |
| 2026-11-22 | "Before Rocco" history read is included in the plan, run once at connect, not sold as an add-on | It costs ~$0.20 per account once (4 DataDoe tokens + one short Claude call), so an add-on would earn little and add a checkout step; it makes the first week smarter and the change log more complete, which helps keep sellers | Paid add-on (needs a Dodo product + pricing change); a full AI audit of every row (costlier, no better) |
| 2026-11-22 | Security model: access only from a succeeded Dodo payment fetched from Dodo; accounts bound to the DataDoe invite; ownership only from Google; per-team caps + kill switch on Amazon writes | Rocco can change real Amazon accounts; one hole means another seller's business gets hurt and trust is gone | Trusting webhook bodies/return URLs (simpler, unsafe); no caps (a leaked link could flood an account) |
| 2026-11-22 | Hire flow = sign up (no prices) → pick plan → pay → connect Amazon; value shown as agency cost vs Rocco | Prices in a sign-up sheet confused the step; managers judge Rocco against what they pay an agency/freelancer, not a 5% waste guess | Plan picker inside the sign-up sheet; % waste calculator |
| 2026-11-22 | Public price rise: +$10 every 5 hires (Praveen), shown with hires left at today's price | Honest urgency from real sales; applied by hand in Dodo + lib/pricing.ts so checkout always matches the site | Automatic Dodo price changes via API (risk to existing subscribers, not verified) |
| 2026-11-22 | Teams: owner + members by Google email, handover to a signed-in member, remove resets the private link | Sellers share accounts with staff/agencies; forwarding a secret link can't be revoked or attributed | Per-person passwords; unlimited link sharing |
| 2026-11-22 | Price rise every 5 hires = +$10/mo monthly, +$100/yr yearly (Praveen) | Keeps "2 months free" exact | +$10 on yearly |
| 2026-11-22 | Retire license keys; only the yearly/monthly Dodo products unlock Rocco; no checkout fallback to old products | One key unlocked unlimited teams forever; a fallback would sell the old $99 product as $1,190 | Keep keys with per-team binding |
| 2026-11-22 | Money-back guarantee 7 days (was 30) (Praveen) | Results are measured a week after each change; 7 days is enough to judge the fixes and limits refund exposure | 30 days |
| 2026-11-22 | AI is Amazon-only and can only refer to actions Rocco supports; new job types added one at a time from logged questions | Cost control and no promises Rocco can't keep | Open-ended assistant |
| 2026-11-22 | 3 Amazon accounts per plan, +$49/mo per extra (Praveen) | DataDoe rows grow per account; agencies pay for scale | Unlimited accounts |
| 2026-11-22 | Remove/swap allowed with a 30-day slot hold (instant if removed within a day) | Real need (wrong account, sold brand) without letting one plan rotate through unlimited clients | No removal; free swaps |
| 2026-11-22 | Money shown in each account's marketplace currency; Rocco's price in USD with Dodo PPP at checkout | Indian/UK/EU sellers saw "$" on rupee/pound numbers | Convert everything to USD |

## 2026-11-24 · Price up to $279/mo or $2,790/yr; battle Dr. PPC on flat pricing
- Why: Dr. PPC (Full Circle agency) launched at $299/mo + 2% of ad spend. Praveen: "just a little below Dr. PPC", felt underpriced. Flat pricing is the wedge: 2–5× cheaper for real spenders and no incentive to push spend.
- Comparison page /compare/dr-ppc + cost slider on /pricing + answer page; product gaps closed: goal per product, undo (manual + opt-in automatic) for bids/budgets, midday budget alert (US/CA/MX).
- White label (DataDoe: $3,000 setup + $300/mo + data plan): not now; ask for a milestone/deferred deal (docs/DATADOE-WHITELABEL-REPLY.md).
| 2026-11-23 | Funnel analytics are first-party: a Supabase events table and `/admin/funnel`, no third-party tool | Privacy-friendly (no cookies, no IP stored), nothing new to pay for or load on the page, and the numbers sit next to the Dodo count | PostHog, Plausible, Vercel Analytics |

## 2026-11-24 · Lead messaging with "text me like your Amazon manager"
- **Decision:** iMessage / WhatsApp / Slack is a headline feature (ask questions, get answers from your account, approve with YES), not a footnote about reminders.
- **Why:** it's what a real Amazon manager feels like and a clear edge over dashboard-only tools (Dr. PPC). Every claim maps to shipped code; LoopMessage keys and Slack env vars are still needed for it to work live.

## 2026-11-24 · Ask for the strategy during onboarding
- **Decision:** right after Amazon is connected, Rocco asks for the owner's strategy (goal, target, margin, budget limit, never-cut, product goals, autonomy, notes) and says the plan back. The dashboard nags until it's set.
- **Why:** Dr. PPC's pitch is "you set the strategy, goals and budget; it does the work". The 48h first load is dead time anyway; this fills it and makes the first diagnosis fit the owner. Budget limit and never-cut are enforced by the rules, not just shown.

## 2026-11-25 · List Rocco inside Claude and ChatGPT
- **Decision:** submit Rocco's MCP connector to Claude's Connectors Directory and ChatGPT's plugin directory, pitched as "your Amazon account's memory and watchdog".
- **Why:** sellers spend their day in those assistants; it's free distribution and the connector already exists. Homepage stays "Rocco runs your Amazon"; the listing uses "Claude gives advice. Rocco keeps the receipts."
- **Done to pass review:** tool hints fixed, server instructions rewritten to describe (not direct) behaviour, public docs page /connector, privacy section.

## 2026-11-25 · Profit per product, listing edits and A+ drafts
- **Decision:** show profit per product from DataDoe's profit table (seller enters product cost once); let Rocco edit backend keywords, title/bullets and fix listing issues (Amazon preview first, undo for text fields); A+ as "Rocco drafts, you approve", text-only, never replacing existing A+.
- **Why:** sellers' first worry is profit; listings drive conversion; DataDoe exposes the actions. Calm, manager-style notes instead of scary warnings.

## 2026-11-25 · Lead magnets are working tools, gated after a free teaser
- **Decision:** 10 free tools at /free/<slug> on one shared engine; reports read in the browser; first 3 findings free, full result for an email; benchmarks shown as labelled typical ranges; roast tone savage (numbers only, never the person).
- **Why:** Praveen will post them on Reddit, LinkedIn and X; a real result is what gets shared and earns the email. Shared base keeps quality even across all 10.

## 2026-11-25 · Agencies are both buyers and a question brand owners ask
- **Decision:** keep #03 Agency Audit and #09 Could I Fire My Agency? live, with a "No offence, agencies" note that frames it as the brand owner's own question, said out loud, and invites agencies to use #03 on their clients. Renamed #04 to "Second Opinion on Your AI's Ad Advice" (no other company's product name in a feature title).
- **Why:** Praveen: it's a genuine thought in a brand owner's head; Rocco calls it out. Agency channel stays open by leading with the other tools.

## 2026-11-25 · Wrapped share links carry numbers only
- **Decision:** the public Wrapped link is a short code of numbers (persona, units, pace, top share, conversion, period; sales only if shown). Product names and search terms appear only on the seller's own screen.
- **Why:** the old link was a long base64 blob that looked broken on X and exposed product names; no database table needed.

## 2026-11-25 · One seller calendar drives the dashboard, brief, feeds and public pages
- **Decision:** a single computed calendar (lib/season.ts) per marketplace with phased actions; Amazon-announced events shown as "expected"; beginner guides stay unpublished until fact-checked against official pages.
- **Why:** Praveen wants timely, relevant actions (Black Friday now); hard-coded dates go stale. Wrong fees on beginner pages would cost trust.

## 2026-11-25 · No AI-written text on Reddit
- Claude gives Reddit research briefs only; Praveen writes every post and comment himself. Why: r/FulfillmentByAmazon bans AI-generated text, Praveen got banned on r/AmazonSeller after posting AI-written copy, and passing AI text off as his own in subs that ban it would be deceptive. No second accounts; Rocco is mentioned only with mod approval or when asked, with disclosure.

## 2026-11-25 · Reddit is a slow channel; no agency before Dec 16
- No Reddit agency and no uncapped Reddit Ads before Dec 16: spend comes off contest profit and the published cases need 4 weeks to 12 months. Optional capped ads test only with Praveen's approval. Brand account is labelled and never used in a sub that banned Praveen (ban evasion). Dec 16 revenue comes from direct outreach Praveen sends, free tools, yearly plans, launch sites, agency partners and LinkedIn.
- **2026-11-25 · No best guesses tying searches to products.** A search counts for a product only via ad groups that advertise that ASIN alone; anything else is reported as shared and not used. Why: Praveen asked for exact data everywhere; account-wide terms suggested a sibling product's name.
| 2026-11-25 | Partner referrals pass to Dodo as checkout metadata key `partner` (cookie `rocco_partner`, 60 days, first partner wins, approved codes only); payouts at `PARTNER_SHARE` (0.30, pending Praveen) of the first payment, due after the 7-day guarantee, paid by hand | `metadata.ref` already holds the workspace id in lib/billing.ts; a separate key keeps billing untouched and lets the webhook store the code on the team and in `partner_referrals` | Dodo discount codes (change the price, harder to audit); reusing `ref` (would break unlocking) |
- **2026-11-25 · Partner share is 20%** of the seller's first payment (Praveen). `PARTNER_SHARE = 0.2` in lib/partners.ts; pages show it from the constant.
- **2026-11-25 · Money-back guarantee 14 days (was 7)** (Praveen). Pricing stays $2,790/yr or $279/mo. Why: Rocco measures each change about a week after it is made, so 14 days covers at least one measured result before a seller decides. One constant, `GUARANTEE_DAYS` in lib/guarantee.ts: pricing copy (`PLAN.guaranteeDays`) and partner payouts (`guarantee_ends_at` = paid_at + 14 days) both read it. Partner payouts now wait 14 days too.
- **2026-11-25 · Price ladder removed** (Praveen). No "prices go up every 5 hires (+$10/mo, +$100/yr)" line and no "hires left at this price" count anywhere; the price is flat for every team and at any ad spend. Why: we don't need rising-price urgency, and a flat price is the point of the Dr. PPC comparison. Supersedes the 2026-11-22 price-rise rows.
- **2026-11-25 · Compare pages show cost at $2k, $5k and $10k a month in ads** (was $10k / $30k / $50k), including Dr. PPC's Full Circle Partner price (cheaper than Rocco below about $11,600/mo in ads), plus a "Who Rocco isn't worth it for yet" section on every compare page. Why: most sellers spend less than $10k; showing only big accounts flattered Rocco.
- **2026-11-25 · Sample and demo accounts say "made-up numbers"** wherever they appear on the marketing site (home hero, change log, ROI card, chat thread, demo). No testimonials, results or logos until there are real customers who agree in writing.
| 2026-11-25 | **Free read-only audit before paying** (approved by Praveen): connect one Amazon account, one DataDoe pull, see the real jobs and values; every write opens the hire sheet / 402s. 14 days, then read-only view with no pulls. New access level `audit` (not `hasAccess`). Primary CTA stays Hire Rocco | Lets sellers see their own money before paying; costs one export set (~12 tokens) per audit; read-only keeps hard rule 6 | Free plan (too costly), trial with writes (risk + refunds), demo account only (not their money) |
| 2026-12-03 | **Second product "Rocco Reseller": $99/mo or $990/yr** (approved by Praveen) for arbitrage and wholesale sellers; same 14-day guarantee. Stock, Buy Box (one-tap match inside min/max), aged stock, restock, profit per SKU, sourcing ROI check, daily text. No ad jobs/autopilot, listing copy, A+, images, Tidy or Actions studio (402 + upgrade note). Tier set by billing from the Dodo product (`DODO_PRODUCT_ID_RESELLER_*`); paying for Hire Rocco upgrades. Hire Rocco unchanged at $2,790/$279 | $279/mo is too high for resellers who don't run ads; a cheaper plan reaches a large seller group without cutting the main price; yearly counts in full for the contest | Discount on Hire Rocco (weakens main plan), a third button on the main hire sheet (clutter; a "Reseller? $99/mo" link instead), usage-based pricing |
| 2026-12-03 | **Reseller features ship for both plans** (Buy Box job, aged stock, sourcing ROI, morning line; docs/RESELLER.md). Price changes only by the seller's tap, inside their own min/max, never without a min (break-even from cost + Amazon fees counts as the default min); only lowers prices; undoable. Removal orders need a confirm box and are marked not undoable. Morning Buy Box check for Rocco Reseller teams only; full-plan teams check from the dashboard (cached 6 h) | Arbitrage/wholesale sellers' #1 daily job is the Buy Box; a repricer that can't go below a floor the seller set is the safe version of it; official APIs only (hard rule 6) | Automatic repricing (writes without a tap: breaks the approval rule), Keepa / scraped sales rank for sourcing (hard rule 6), daily checks for every team (tokens spent on brand owners who own their Buy Box) |
