# LinkedIn content engine (Dec 17, 2026)

**What it is:** one LinkedIn post a weekday, mostly "comment WORD to get X" posts where X is a free Rocco lead magnet. Claude writes the posts and the reply texts, Praveen approves them, and Claude schedules them in Zernio as **drafts only**. Praveen posts as **Veen** (founder voice, `lib/founder.ts`); a **Rocco** page/account is being added.

Posts live in `content/linkedin/<date>-<slug>.md` (ready to paste, one file per post, with the keyword, link, reply text and UTM).

**Status (Dec 17):** plan + first 10 posts written. Zernio has **no LinkedIn account connected** (`accounts_list` platform=linkedin → none). Waiting on: Praveen's Grok `.md` file, the LinkedIn account(s) connected in Zernio, his OK on week 1.

---

## 1. Positioning (what every post must be true to)

**One line:** Rocco is an AI Amazon manager. Every morning it checks your ads, stock and listings, lists what to fix with the reason, and makes the change in Amazon only after you approve it. Every change is logged and can be undone.

**Who it's for (in post order):** brand owners doing their own PPC (main), agencies (Rocco Agency), resellers (Rocco Reseller), new brands needing a listing (A+ skill).

**What we can say (true today, checked Dec 17):**
| Claim | Source |
|---|---|
| Hire Rocco $2,790/yr or $279/mo, flat at any ad spend, whole team | `lib/pricing.ts` |
| 14-day money-back guarantee | `lib/guarantee.ts` |
| Rocco Reseller $990/yr or $99/mo | `lib/tier.ts`, `lib/pricing.ts` |
| Rocco Agency $149–$99 per account/mo billed yearly ($179–$119 monthly), from 10 accounts | `lib/tier.ts` AGENCY |
| A+ / listing images $19 per listing; first listing's images free to preview; 10 included in Hire Rocco | `lib/makeover.ts`, /aplus-skill |
| Connect free, read-only first look; pay at the first approved change | STATUS Dec 7, `lib/home-personas.ts` |
| Changes go through official Amazon APIs via DataDoe; no Seller Central login or scraping | `lib/home-personas.ts` EVERYONE |
| Bid moves capped at ±20%; each change measured a week later | `lib/home-personas.ts` |
| 10 free tools at /free; files read in the browser, never uploaded (except pasted advice text for #04 and summary numbers for the AI roast) | docs/LEAD-MAGNETS.md |
| Veen manages Amazon ad accounts every day and automated the repetitive part | `lib/founder.ts` |

**What we never say:** customer results, savings numbers, "X sellers use Rocco", testimonials, income claims, "guaranteed lower ACoS". Rocco is new: when proof matters, say so ("Rocco is new, so no case studies yet; the proof is your own account"). Sample-account numbers must be labelled "sample account". No ShelfPilot / FBAmz / agency names (hard rule 1). No "done for you" or call booking (hard rule 2). Amazon is named as the marketplace, never as part of our brand (hard rule 7).

## 2. Five content pillars (from docs/GTM-PLAYBOOK.md §5, updated)

| # | Pillar | Angle on LinkedIn | Share of posts |
|---|---|---|---|
| 1 | Paying for ads you didn't choose (Rufus / Sponsored Prompts, auto campaigns, broad match) | how to check, what to block | 20% |
| 2 | Ad waste teardowns | sample-account or reader-submitted numbers, labelled | 30% |
| 3 | Amazon changes explained (January reset, returns window, Agent Policy, listing rules) | short, dated, sourced | 20% |
| 4 | AI runs my Amazon ads (with guardrails) | Claude/MCP workflows, approvals, undo, what AI gets wrong | 20% |
| 5 | Building in public | what shipped, what broke, what we won't claim | 10% |

## 3. Post types

| Type | Shape | Used for |
|---|---|---|
| **Comment-to-get** (main, ~60%) | Hook (1 line) → the problem in 3–5 short lines → what the free thing does → "Comment WORD and I'll send it" → one honest note (free, no sign-up / files stay in your browser) | every magnet |
| **Teardown** | "Ran X on a sample account. Here's what it found" → 3 findings with numbers (labelled sample) → the lesson → comment-to-get | Roast, Leak, Health |
| **Build-in-public** | What I shipped this week, one screenshot, one thing that didn't work, no revenue claims unless real | pillar 5 |
| **Myth vs fact** | "Myth: … Fact: …" × 3–4, each fact checkable, ends with the answer page | answer pages |
| **Carousel outline** | 6–8 slides, one idea per slide, last slide = comment-to-get. Text in the post file; Praveen or the image studio makes the PDF | calendar, checklists |

**Format rules:** under 1,300 characters; first 2 lines must work alone (LinkedIn cuts at ~210 chars); short lines; no hashtags walls (max 3); no emoji walls; no links in the post body when the post is comment-to-get (the link goes in the reply). Plain English, no hype words ("game-changer", "revolutionary", "🚀").

**Reach risk:** LinkedIn may show "comment to get" posts to fewer people if replies are all one word. Mitigation: ask a second question in the post ("…and tell me your category") so comments carry real words; reply to every comment with a sentence, not just a link. If reach falls for 2 weeks running, switch half the posts to "link in the first comment".

## 4. Lead-magnet map

Every link: `?utm_source=linkedin&utm_medium=social&utm_campaign=<post_slug>` (post slug = the file name without the date, e.g. `roast-my-account`). Base `https://rocco.works`.

| Magnet | Path | Keyword | Gated? | Reply text (public comment reply) |
|---|---|---|---|---|
| Roast My Amazon Account | /free/roast-my-amazon-account | ROAST | first 3 findings free, rest by email | "Here you go, {first}: {link} Drop in your search term report (it's read in your browser, never uploaded). Savage about the numbers, never about you." |
| Money Leak Detector | /free/amazon-money-leak-detector | LEAK | same | "Sent, {first}: {link} One search term report is enough. It prices each leak per month." |
| Agency Audit | /free/amazon-agency-audit | AUDIT | same | "Here it is: {link} Upload the same report for two periods. It shows what moved, not why, so take it to your agency as a question, not a verdict." |
| Second Opinion on AI advice | /free/ai-ad-advice-second-opinion | CHECK | same | "Here you go: {link} Paste the advice, add your search term report, and it marks each move agree / careful / don't." |
| Amazon Seller Wrapped | /free/amazon-seller-wrapped | WRAPPED | free slides + 8 by email | "Your Wrapped: {link} Pick Jan 1 to today in Business Reports. Sales can stay hidden on the share card." |
| Am I Overpaying? | /free/am-i-overpaying-amazon | FEES | same | "Here: {link} Typed numbers work too, no reports needed." |
| Financial Health Check | /free/amazon-health-check | HEALTH | same | "Here's the check-up: {link} Add your margin and it works out your break-even ACoS." |
| What Actually Worked? | /free/what-actually-worked-amazon | WORKED | same | "Here: {link} Campaign report for the month before and after your changes." |
| Could I Fire My Agency? | /free/could-i-fire-my-amazon-agency | (brand owners only; never to agencies) | same | "Here: {link} It's honest about what needs people: creative, DSP and calls." |
| Rocco Watches Your Business | /free/rocco-watches-your-business | WATCH | same | "Here: {link} Upload this week's search term report and see the alerts you'd have got." |
| A+ skill for Claude | /aplus-skill | APLUS | first listing's images free to preview; $19 per listing to publish | "Here's the setup (3 minutes): {link} Your first listing's images are free to preview. It only goes on Amazon after you say yes, and Undo puts the old page back." |
| Seller calendar | /amazon-seller-calendar | CALENDAR | open | "Here's the calendar: {link} Pick your marketplace; each date says what to change and when." |
| Answer: find wasted ad spend | /answers/how-to-find-wasted-ad-spend-amazon | WASTE | open | "Step by step here: {link}" |
| Answer: break-even ACoS | /answers/how-to-calculate-break-even-acos | BREAKEVEN | open | "Here's the formula with a worked example: {link}" |
| Answer: when to negate a keyword | /answers/how-many-clicks-before-negating-a-keyword | NEGATIVE | open | "Here: {link}" |
| Answer: brand defense | /answers/amazon-brand-defense | BRAND | open | "Here: {link}" |
| Answer: can AI tools get you suspended? | /answers/can-ai-tools-get-amazon-account-suspended | SAFE | open | "Here: {link}" |
| AI shopping check (added Dec 22, feature posts) | /tools/ai-shopping-check | AISHOP | open (3 checks a day) | "Here it is, {first}: {link} Paste your product link. Every \"answered\" comes with the exact words from your listing." |
| 90-day launch plan (added Dec 22, feature posts) | /launch | LAUNCH | open | "Here's the 90-day plan, {first}: {link} Type your price and launch day. The bid ceiling comes from your own price." |

Only link answer pages with `published: true` (checked Dec 17 for the ones above). Not used now: /free/black-friday-checklist (out of season until Oct 2027).

**DM text (only to 1st-degree connections, sent by Praveen or by Claude after his yes for that exact text):**
> Hi {first}, saw your comment on my post. Here's the {magnet} link: {link}
> If anything in the result looks off, reply here and I'll look at it with you.
> Veen

No follow-up DM unless they reply. No pitch in the first DM.

## 5. 4-week calendar

**Time:** Tue–Thu are LinkedIn's strongest days for B2B; posts go out at **8:30 AM ET** (5:30 AM PT, 7:00 PM IST), so US sellers see them at the start of the day and Praveen is awake in India to answer comments in the first hour, which is when LinkedIn decides reach. Starting guess only: after 3 weeks of posts, replace it with Zernio `analytics_get_best_time_to_post` for the account.

**Holidays:** no posts Dec 24, 25, 31 or Jan 1 (dead days). Christmas week is quiet; use it for low-stakes year-end posts (Wrapped, calendar).

| Date | Account | Pillar | Type | Post / magnet | File |
|---|---|---|---|---|---|
| Mon Dec 21 | Veen | 5 | build-in-public / intro | Why I built Rocco → CALENDAR (January reset) | 2026-12-21-why-i-built-rocco.md |
| Tue Dec 22 | Rocco | 5 | comment-to-get | Seller Wrapped → WRAPPED | 2026-12-22-seller-wrapped.md |
| Wed Dec 23 | Veen | 2 | teardown | Roast of a sample account → ROAST | 2026-12-23-roast-sample-account.md |
| Mon Dec 28 | Veen | 3 | carousel | January reset checklist → CALENDAR | 2026-12-28-january-reset.md |
| Tue Dec 29 | Rocco | 2 | comment-to-get | Money leaks → LEAK | 2026-12-29-money-leak.md |
| Wed Dec 30 | Veen | 4 | myth vs fact | AI ad advice → CHECK | 2026-12-30-ai-advice-myths.md |
| Mon Jan 4 | Veen | 2 | comment-to-get | Break-even ACoS → BREAKEVEN | 2027-01-04-break-even-acos.md |
| Tue Jan 5 | Veen | 2 | comment-to-get | Agency audit → AUDIT | 2027-01-05-agency-audit.md |
| Wed Jan 6 | Rocco | 4 | comment-to-get | A+ page in Claude → APLUS | 2027-01-06-aplus-in-claude.md |
| Thu Jan 7 | Veen | 4 | myth vs fact | AI and suspension risk → SAFE | 2027-01-07-ai-safe-myths.md |
| Fri Jan 8 | Rocco | 1 | comment-to-get | Am I overpaying → FEES | to write (week 3) |
| Mon Jan 11 | Veen | 5 | build-in-public | What shipped in December, what didn't | to write |
| Tue Jan 12 | Veen | 2 | teardown | Health check on a sample account → HEALTH | to write |
| Wed Jan 13 | Rocco | 1 | comment-to-get | Negatives: when to block a search → NEGATIVE | to write |
| Thu Jan 14 | Veen | 3 | carousel | Valentine's Day prep (Feb 14) → CALENDAR | to write |
| Fri Jan 15 | Rocco | 2 | comment-to-get | What actually worked → WORKED | to write |

Weeks 3–4 get written after week 1's numbers (which types got comments), and after the Grok file is merged.

### Feature series: 4 weeks, one post per feature (written Dec 22)

Inventory and status: docs/FEATURES.md. Each post's front matter has `feature_status` from lib/status.ts and a `hold:` line where a live test has to come first. Order: what works today first, then dry-run features framed as building in public (each says "checked with Amazon, not yet run on a customer account"), the ones waiting on a live test last so the test can land first. Starts after the calendar above; Mon Jan 18 is a US holiday (MLK Day), so week 1 starts Tuesday.

| Date | Account | Feature (status) | Type | Keyword | File |
|---|---|---|---|---|---|
| Tue Jan 19 | Veen | Today's jobs (live: bids + negatives) | comment-to-get | WATCH | 2027-01-19-todays-jobs.md |
| Wed Jan 20 | Rocco | AI shopping check (free, works) | comment-to-get | AISHOP | 2027-01-20-ai-shopping-check.md |
| Thu Jan 21 | Rocco | 10 free tools (works) | comment-to-get | ROAST | 2027-01-21-free-tools-roast.md |
| Fri Jan 22 | Veen | Free first look (read-only, works) | build-in-public | link | 2027-01-22-free-first-look.md |
| Mon Jan 25 | Veen | Rocco Logs (read-only) | comment-to-get | WORKED | 2027-01-25-rocco-logs.md |
| Tue Jan 26 | Rocco | Launch kit (free plan works) | comment-to-get | LAUNCH | 2027-01-26-launch-kit.md |
| Wed Jan 27 | Veen | Listing calendar (plans work; writes dry-run) | comment-to-get | CALENDAR | 2027-01-27-listing-calendar.md |
| Thu Jan 28 | Rocco | Image studio (make + download work; publish built) | build-in-public | link | 2027-01-28-image-studio.md |
| Fri Jan 29 | Veen | Rocco Agency (queue works; jobs by status) | comment-to-get | AUDIT | 2027-01-29-agency.md |
| Mon Feb 1 | Veen | New campaigns (dry-run) | comment-to-get | LEAK | 2027-02-01-new-campaigns.md |
| Tue Feb 2 | Rocco | Rocco Reseller (reads live; price changes dry-run) | build-in-public | link | 2027-02-02-reseller.md |
| Wed Feb 3 | Veen | Budgets, placements, pro checks (dry-run) | comment-to-get | BREAKEVEN | 2027-02-03-ad-depth.md |
| Thu Feb 4 | Veen | Connector in Claude (reads work; no live chat change yet) | comment-to-get | CHECK | 2027-02-04-connector-claude.md (hold) |
| Fri Feb 5 | Rocco | Keyword watch + rewrite (watch works; rewrite dry-run) | build-in-public | link | 2027-02-05-keyword-watch-rewrite.md |
| Mon Feb 8 | Rocco | Brand ads, product image (dry-run; video off) | comment-to-get | BRAND | 2027-02-08-brand-ads.md |
| Tue Feb 9 | Rocco | A+ skill in Claude (publish built) | comment-to-get | APLUS | 2027-02-09-aplus-skill.md |
| Wed Feb 10 | Veen | Restock plan (not yet run live) | comment-to-get | HEALTH | 2027-02-10-restock.md |
| Thu Feb 11 | Rocco | Ask Rocco + texts (live text test first) | build-in-public | link | 2027-02-11-texting.md (hold) |

Rules for this series: when a feature's line in lib/status.ts flips to live, rewrite its status sentence before posting (and drop the "not yet run" line). Dated lines to re-check if a slot moves: "Valentine's Day is 18 days away" (Jan 27). Answer pages (BREAKEVEN, BRAND) must still be `published: true` on the day.

## 6. Daily routine

| When (IST) | Who | What |
|---|---|---|
| 7:00 PM | Zernio (scheduled by Praveen's approval) | post goes out (8:30 AM ET) |
| 7:00–8:30 PM | Praveen | reply to every comment in the first 90 minutes: the approved reply text + one real sentence. Send DMs to connections (approved text). |
| next morning | Claude | read new comments in Zernio (`comments_list_inbox_comments`), draft replies for anyone not answered yet, add commenters to `data/leads/linkedin-<date>.txt` (gitignored; same file as docs/LEAD-ENGINE.md §5c) |
| 10 min | Praveen | approve the batch of replies/DMs (exact text), 10 personal connection requests to commenters who fit (by hand; no automation) |

**Never, without Praveen's yes on the exact text:** publish a post, reply to a comment, send a DM, send a connection request. No tool that scrapes LinkedIn or mass-messages (accounts get restricted; GTM-PLAYBOOK §7).

## 7. Weekly (Mondays)

1. Zernio: post analytics (impressions, comments, clicks) per post; comments per post.
2. Table: post type × impressions × comments × link clicks (UTM in PostHog: `utm_source=linkedin`, by `utm_campaign`) × emails captured (`/admin/leads`, `lead_magnet`).
3. **Commenters → lead engine** (docs/LEAD-ENGINE.md, signal 2 "engaging on LinkedIn"): name, headline, company, post, comment text, date, appended to `data/leads/linkedin-<date>.txt`, the same input as docs/LEAD-ENGINE.md §5c, so Claude scores them as `engaged` (signal 2, 30 points, `facts.topic` = the post's magnet) and finds emails with Smart Prospect. A comment on our own post is a stronger signal than a post found by search; the first line can name the magnet they asked for. Only what's visible on our own post; no profile scraping. Agencies go to the AGENCY offer, brands to HIRE or APLUS, by what they commented on.
4. Tell Praveen: which 2 post types won, which to drop, next week's 5 posts for approval.
5. Log any money spent (boosts, tools) in `marketing_costs` + docs/PROGRESS.md. Today: $0.

## 8. Zernio setup (once the account is connected)

1. `accounts_list` (platform `linkedin`) → note the account id for Veen and for Rocco (a company page shows as its own account).
2. For each approved post: `posts_create` with the account id, the post text, `scheduledFor` the slot above, **as a draft** (not published, not queued to publish). Praveen opens Zernio and presses schedule, or says "schedule post X" for that exact post.
3. Never `posts_publish_now`, `comments_reply_to_inbox_post` or `messages_send_inbox_message` without his yes on the exact text.
4. Zernio's API v1 (what its MCP uses) ends Mar 7, 2027; move to the v2 MCP before then.
