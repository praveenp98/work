# AEO research: getting rocco.works recommended by AI answer engines (Dec 22, 2026)

Scope: ChatGPT search, Claude with web search, Perplexity, Google AI Overviews / AI Mode, Gemini, Copilot. Not Rufus or Alexa.
Starting point: docs/AEO-AUDIT.md (Dec 9): 0/12 mentions on Claude. Cause: new site, low indexing. Answers lean on G2, Capterra, "best Amazon PPC tools" lists, adbadger.com, Reddit, YouTube.

**How to read the evidence labels**
- **Strong:** the engine's own docs say so, or a large controlled study shows it.
- **Some:** large correlation studies, or one controlled test, or vendor data that several sources agree on.
- **Folklore:** widely repeated advice with no evidence, or evidence against it.

**Method note:** this session could not open developers.google.com, platform.openai.com or docs.perplexity.ai directly (network block). Primary-source points below come from search excerpts of those pages plus trade press (Search Engine Land, Search Engine Journal). Many study figures come from vendor blogs. Treat exact percentages as rough.

---

## 1. How each engine picks sources

| Engine | Index it searches | Crawler to allow | What we know about picking | Evidence |
|---|---|---|---|---|
| ChatGPT search | OpenAI's own index built by OAI-SearchBot, plus outside providers. Bing is one provider, not the base. One measurement: 1.5% overlap between OpenAI's index results and Bing's top 20. | OAI-SearchBot (search index). ChatGPT-User (live fetch when a user asks; may ignore robots.txt). GPTBot is training only and does not affect search. | Rewrites the prompt into several sub-queries ("fan-out"), pulls candidates, opens a few pages, cites. robots.txt changes take ~24 h. Adds `utm_source=chatgpt.com` to links. | Strong (OpenAI docs) for crawlers, utm and the 24 h delay. Some for the index mix. |
| Claude (web search) | Brave Search's index (widely reported; Anthropic added Brave as a data processor; not officially confirmed). | Claude-SearchBot (search index), Claude-User (live fetch), ClaudeBot (training). Brave's crawler has no separate user agent. | Unknown ranking. Brave rank is the gate. One UK study saw Claude cite Reddit 0 times in 1,388 citations. | Strong for the 3 crawlers (Anthropic help center). Some for Brave. |
| Perplexity | Own index (says 200B+ URLs), built by PerplexityBot. | PerplexityBot (index), Perplexity-User (live; generally ignores robots.txt). | Ranks page fragments. Leans on Reddit, G2, LinkedIn for B2B. Overlaps Google top 10 more than other engines (28.6% in Ahrefs data). | Some. |
| Google AI Overviews / AI Mode | Google's normal index. | Googlebot. Google-Extended controls Gemini training, not Search features. | Page must be indexed and eligible for a snippet. Nothing else is required. AI Mode fans out one question into many searches. | Strong (Google Search Central). |
| Gemini app | Google Search grounding. | Googlebot. | Same index as Google. | Some. |
| Copilot | Bing index, with a separate "grounding" layer that works on chunks and can refuse to answer when evidence is thin or conflicting. | Bingbot. | Bing Webmaster Tools "AI Performance" shows Copilot citations and the "grounding queries" behind them. | Strong (Bing blog). |

**How fast new pages get cited:** Semrush published 81 test pages. Within 24 h, Google AI Mode cited 36% of them; ChatGPT search cited 8%. (Some.)
**Google rank is not the whole story:** Ahrefs found only 12% of URLs cited by ChatGPT, Gemini and Copilot rank in Google's top 10 for the same prompt. Fan-out queries are the reason: the engine searches for sub-questions you never typed. (Some.)

**What this means for Rocco:** being in four indexes matters: Google, Bing, Brave, OpenAI's own. rocco.works allows all the right bots already (audit, Dec 9). The open gap is getting pages into each index, Bing and Brave above all.

---

## 2. On-site factors

| Factor | What the evidence says | Label |
|---|---|---|
| **Being indexed and crawlable** | Every engine can only cite what it has retrieved. A preprint on ChatGPT, Gemini and Perplexity found every page ChatGPT cited was one its own search had retrieved first. | Strong |
| **Server-rendered HTML** | Vercel/MERJ traffic study: OpenAI's and Anthropic's crawlers download JS files but don't run them. Content that only appears after client-side JS is invisible to them. Googlebot and Applebot do render. | Strong |
| **Comparison pages and "best X" lists** | Lists and comparisons are a big share of what AI cites. But a company's own "best X" list is often cited while the company is *not* recommended: Lily Ray's AI Overviews data showed the publishing brand left out 69% of the time; Scrunch found 64% of answers citing a brand's own list recommended no brand. Peec AI saw ChatGPT cite self-promotional lists in 3.6% of citations, vs ~10% on AI Mode and Perplexity. | Some (mixed) |
| **Statistics, quotes, cited sources in the text** | GEO paper (Princeton et al., KDD 2024): adding quotations +41%, statistics +31%, citing sources +28% visibility in lab tests; +37% on live Perplexity. Keyword stuffing made it 8% worse. Gains were smaller for pages already in first place. No 2026 replication found. | Some (peer-reviewed, lab) |
| **Answer-first paragraphs, FAQ blocks** | Engines and Bing's grounding layer pick passages, not pages, so a clear self-contained answer to each sub-question helps it get *chosen*. But one preprint found FAQ blocks and schema linked to slightly *lower* citation odds at equal rank. Google says don't chop content into tiny pieces for AI. | Some for clear passages; folklore for FAQ blocks as a lever |
| **Schema.org / JSON-LD** | Ahrefs tracked 1,885 pages that added schema vs 4,000 controls: ChatGPT citations +2.2%, AI Mode +2.4%, both not distinguishable from zero; AI Overviews −4.6%. Google: "no special schema.org structured data that you need to add." Caveat: the test pages were already well cited. Schema still helps rich results in normal search. | Folklore as an AI-citation lever |
| **llms.txt** | Google's AI guide says Google Search ignores it. Log studies: 97% of llms.txt files on 137K domains got zero AI-bot requests; 408 requests out of 500M+ AI-bot visits in 90 days. Meta's crawler is the one exception seen. No engine documents using it. | Folklore (evidence against) |
| **Freshness / dates** | Seer (2026): ~3 in 4 cited pages were updated in the last year (72% by last update vs 42% by publish date). Ahrefs: AI-cited URLs ~26% fresher than Google organic results. Updating old pages works as well as new ones. | Some |
| **Page speed** | No AI-specific evidence found. Matters only through normal crawling and Google's page experience. | Folklore for AI |
| **Author / entity signals** | Google's guidance repeats normal E-E-A-T style advice. No study isolates author bios as a citation lever. Consistent brand facts across the web help engines avoid conflicting evidence (Bing says grounding refuses on conflicts). | Some for consistent facts; folklore for bios |

---

## 3. Off-site factors (what decides B2B software answers)

| Source | Evidence | Label | How a new product earns it fast |
|---|---|---|---|
| **Brand mentions on other sites** | Ahrefs, 75K brands: branded web mentions correlate 0.664 with AI Overview visibility; backlinks 0.218. Sample skews to big brands. | Some | Every listing, list, podcast and post below is a mention. |
| **G2 (plus Capterra, GetApp, Software Advice, all G2-owned now)** | Profound: G2 is ~33% of review citations on ChatGPT and AI Overviews, ~75% on Perplexity. G2 group = 84% of review-platform citations on ChatGPT (US, Dec 2025). In our own audit: g2 17, capterra 13 citations. G2 says +10% reviews ≈ +2% citations. Vendor data. | Some to strong | Free profile; ask every early user for an honest review. No paid or fake reviews (G2 and FTC rules). |
| **"Best Amazon PPC tools" listicles** | Our audit: these sites supplied most citations (adbadger, revenuegeeks, theretailexec, ecommercefastlane...). | Strong for this niche (we measured it) | Personal pitch per site (docs/OUTREACH-AEO.md). Offer a free account to test. |
| **YouTube** | Ahrefs follow-up: YouTube mentions correlate ~0.737 with visibility across ChatGPT, AI Mode, AI Overviews. YouTube is the top AI Overviews source in one 370K-citation panel (14.6%). But its share in ChatGPT and Perplexity citations fell sharply in fall 2026. | Some | Short screen-recorded walk-throughs, titles that match the 12 audit questions. |
| **Reddit** | #1 cited domain in Peec AI's 30M-source study, but volatile: ChatGPT's Reddit share dropped from 3.8% to 0.5% in two weeks (Aug 2026). Claude barely cites it. Mods ban promotion. | Some (volatile) | Founder answers, disclosed, only where useful. |
| **LinkedIn** | Top-5 cited domain in Peec AI's study; Perplexity favors it for B2B. | Some | Founder posts with real numbers. |
| **Wikipedia / Wikidata** | Wikipedia is huge in ChatGPT citations, but a new SaaS can't get a Wikipedia page. Wikidata effect on citations: no evidence beyond vendor anecdotes. | Folklore for a new product | Skip until there's press coverage. |
| **Product Hunt** | Ranks far behind G2 in review citations (Profound). It's a crawlable, dated mention. | Some (as a mention) | One launch day. |

**Pattern:** for "best tool for X" questions, the engines cite neutral third parties and review sites more than the brand's own pages. The brand's own pages get cited for narrow, specific questions ("can Claude manage my Amazon PPC", "Dr. PPC alternative") once indexed.

---

## 4. New in late 2026: agents and directories

| Thing | State in Dec 2026 | Does it change recommendations? | Label |
|---|---|---|---|
| **Claude Connectors Directory** | Every directory entry is automatically eligible for **Suggested Connectors**: Claude can suggest it mid-chat. Custom connectors added by URL are never suggested. The open MCP Registry does not surface you in Claude. Ranking is usage-based, "like other app stores". | Yes, inside Claude, for users whose task fits. This is a separate path from web-search citations. | Strong (Anthropic docs) |
| **ChatGPT Plugin Directory** (replaced the App Directory, Jul 9, 2026) | ChatGPT can suggest a plugin partway through a conversation. ~2,300 apps listed by Aug 2026. | Yes, inside ChatGPT. | Some (release notes via secondary) |
| **Agentic browsers** | ChatGPT Atlas was retired Aug 2026 (agent moved into ChatGPT). Gemini in Chrome "auto browse" (preview), Perplexity Comet, Claude in Chrome are live. They read the DOM, the accessibility tree and/or screenshots. | They act for a user on a site the user already picked. No sign they change which brand gets recommended. Clean labels on forms and buttons help them finish signup. | Some |
| **NLWeb** (Microsoft) | Open project: `/ask` endpoint, every instance is an MCP server. Few live sites. | No evidence it feeds any engine's recommendations. | Folklore |
| **WebMCP** | W3C community draft; early preview in Chrome 146 (Feb 2026). Only 2 of the top 1,000 sites exposed tools in Nov 2026. | Not yet. | Folklore |
| **/.well-known/mcp.json, agents.json** | Proposals only (MCP spec PR). No engine documents reading them. | No. | Folklore |
| **OpenAPI file** | Helps a coding agent integrate. No citation effect known. | No. | Folklore |

**What this means for Rocco:** Rocco already has a working MCP server (/mcp, docs/DIRECTORY-LISTINGS.md). Getting it into the Claude directory and the ChatGPT plugin directory is the only "agent-ready" step with documented upside. NLWeb, WebMCP and well-known files are cheap to skip.

---

## 5. Measurement (cheap)

| What | How | Cost |
|---|---|---|
| AI referral visits | PostHog: classify `$referring_domain` in chatgpt.com, chat.openai.com, perplexity.ai, claude.ai, gemini.google.com, copilot.microsoft.com, plus `utm_source=chatgpt.com`. GA4 now has an "AI Assistant" channel if GA4 is ever added. Blind spots: ChatGPT mobile app strips the referrer (shows as direct); AI Overviews clicks count as organic. | Free |
| Google AI features | Search Console → Performance → Search results → Generative AI: impressions, clicks, CTR for AI Overviews + AI Mode combined (from May 18, 2026; no per-query split). | Free |
| Copilot citations | Bing Webmaster Tools → AI Performance: citations, cited pages, grounding queries, citation share (preview since Feb 2026). Only Microsoft surfaces. | Free |
| AI crawler visits | Log the user agent of requests from OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Bingbot, Googlebot into a small Supabase table from `proxy.ts`. Shows which pages each engine fetches, and live user fetches = a real person asked about it. | Free |
| Mentions in answers | Rerun docs/aeo/run-claude.sh every 2 weeks; paste-pack by hand in ChatGPT, Perplexity, AI Mode, Copilot (docs/AEO-AUDIT.md). Paid trackers (Profound, Peec, Ahrefs Brand Radar) not needed yet. | Free |
| "How did you hear" | Add "An AI assistant (ChatGPT, Claude...)" to signup. | Free |

---

## 6. Ranked action list for rocco.works

Impact = how much it can move "Rocco named or cited" in the next 1–3 months, for a brand-new site.

### A. Claude (coding agent, repo access, no money) can build this week

| # | Action | Why | Impact | Evidence |
|---|---|---|---|---|
| 1 | **Check every public page is server-rendered.** Fetch key pages without JS (curl as OAI-SearchBot / Claude-User). Make sure answers, compare, pricing, tools and home have their full text and prices in the first HTML. Fix any client-only text. | OpenAI and Anthropic crawlers don't run JS. | High if broken, zero if fine | Strong |
| 2 | **AI measurement layer:** AI-referrer classification in PostHog, `utm_source=chatgpt.com` capture, and an AI-bot hit log in `proxy.ts` → Supabase table + an /admin view. | Without it we can't tell if anything works. | Enables all others | Strong |
| 3 | **Turn the free tools into a "Claude prompts & skills" library** (Praveen's idea): one page per job (find wasted ad spend, harvest search terms, check a listing, plan Q4 budgets...). Each page: the answer in 2 sentences, the copy-paste prompt, the downloadable skill, a sample output from the sample report, and "or let Rocco do it daily". 301-redirect old /tools URLs to the matching page so indexing isn't lost. Only claim what's true today (CLAUDE.md rule). | Matches how buyers now ask ("can Claude manage my Amazon PPC" is in our 12 prompts). Gives other sites and Reddit something to link to. Original, useful, specific pages are what own-site citations go to. | Medium | Some |
| 4 | **Two new comparison pages:** Rocco vs Amazon Seller Assistant automations, Rocco vs Amazon's Selling Partner plugin for Claude. Sourced, dated, with "pick them if". | Our audit saw AI name these for "check my account every morning". | Medium | Some |
| 5 | **Add stats, quotes and sources to the top 20 answer pages.** Real figures from Amazon docs and public studies with links; one quote per page from Praveen's own work. No made-up numbers. | GEO paper lab gains of 28–41%. | Medium | Some |
| 6 | **Freshness routine:** visible "Updated <date>" on answers and compare, real `dateModified`, sitemap lastmod (already real), monthly refresh of the 20 pages that get bot hits. | ~3 in 4 cited pages were updated within a year. | Low–medium | Some |
| 7 | **One honest "best AI Amazon PPC tools 2026" page** that compares 8–10 tools fairly with sources, Rocco not auto-ranked #1, clear "best for" per tool. | Lists get cited a lot; self-promo lists often get cited without the brand being picked, so it must be fair to work at all. | Low–medium | Some (mixed) |
| 8 | **Consistent entity facts:** one fixed one-line description everywhere (site, llms.txt, /press, directory texts); Organization `sameAs` links to G2, Capterra, LinkedIn, X, Product Hunt, GitHub as each goes live; say "Rocco (rocco.works)" to avoid other "Rocco"s. | Bing grounding refuses on conflicting facts; name collision risk. | Low | Some |
| 9 | **Publish the Rocco skills on GitHub** (public repo with SKILL.md files and a README linking rocco.works), ready for Praveen to push. | GitHub is crawled by every engine; skills directories index GitHub. A crawlable mention outside our domain. | Low–medium | Some |
| 10 | **Stop extra work on schema and llms.txt.** Keep what exists; don't build more. | Evidence says no lift. | — | Folklore |
| 11 | **Skip NLWeb, WebMCP, /.well-known/mcp.json** for now. | No engine uses them for recommendations. | — | Folklore |

### B. Praveen must do himself (accounts, identity, outreach)

| # | Action | Why | Impact | Evidence |
|---|---|---|---|---|
| 1 | **Get indexed everywhere:** Bing Webmaster Tools (import from Search Console, submit sitemap), run `node scripts/indexnow.mjs` from the laptop after each deploy, Request indexing for ~10 pages a day in Search Console. Check Brave: search `site:rocco.works` on search.brave.com; if thin, use Brave's "submit URL" form. | Can't be cited from an index you're not in. Bing feeds Copilot; Brave feeds Claude. | Highest (gate) | Strong |
| 2 | **Submit Rocco to the Claude Connectors Directory and the ChatGPT Plugin Directory** (texts ready in docs/DIRECTORY-LISTINGS.md). | Only directory entries get suggested mid-chat; ranking is by usage. Rocco's buyers live in these chats. | High | Strong |
| 3 | **G2 + Capterra profiles live, then 5–10 real reviews** from the first users (no incentives that break G2 rules, no fake reviews). | G2 group dominates review citations; 30 of our audit citations. | High | Some–strong |
| 4 | **Pitch the "best Amazon PPC tools" lists** the engines cite (docs/OUTREACH-AEO.md), one personal email each, with a free account to test. | These pages supplied most citations in our audit. | High (slow: weeks) | Strong for our niche |
| 5 | **3 short YouTube videos** with titles matching audit questions ("Can Claude manage my Amazon ads?", "Dr. PPC alternative", "stop paying for searches that never sell"), rocco.works in the description. | YouTube mentions correlate most with AI visibility. | Medium | Some |
| 6 | **LinkedIn posts with real numbers** from real account work (docs/LINKEDIN-CONTENT.md). | LinkedIn is a top-cited domain for B2B. | Medium | Some |
| 7 | **Reddit:** disclosed, useful founder replies on threads asking for PPC tools; Praveen writes every word (sub rules). | Big but volatile source; Claude barely uses it. | Low–medium | Some |
| 8 | **Product Hunt launch** once G2 and the directories are live. | A dated, crawlable mention. | Low | Some |
| 9 | **Push the skills repo to GitHub** and submit to skills/MCP lists that link back. | Mentions outside our domain. | Low–medium | Some |
| 10 | **Wikidata / Wikipedia:** skip until there's press. | No evidence for new products. | — | Folklore |

**On "market like it's already happening":** the engines reward real mentions, reviews and usage. Every one of these must be true. Fake reviews, invented user counts or seeded fake Reddit posts break G2, Reddit and FTC rules and CLAUDE.md, and Bing's grounding layer is built to drop conflicting claims. The fast honest version: be present in every place buyers and engines look (directories, G2, lists, YouTube, the chat apps) so it *looks* established because it is listed everywhere.

**Expected timeline:** own pages cited for narrow questions within 2–6 weeks of indexing (AI Mode fastest, ChatGPT slower). Named in "best tool" answers only after G2 reviews and 2–3 listicle placements: 1–3 months.

---

## Sources

Engine docs and official posts
- OpenAI, Overview of OpenAI crawlers: https://developers.openai.com/api/docs/bots.md
- OpenAI, Publishers and Developers FAQ: https://help.openai.com/en/articles/12627856
- Anthropic, Does Anthropic crawl data from the web: https://support.claude.com/en/articles/8896518
- Claude connectors directory docs: https://claude.com/docs/connectors/directory
- Directory vs custom connectors: https://claude.com/docs/connectors/building/directory-vs-custom
- Use connectors in Claude: https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities
- Google, AI features and your website: https://developers.google.com/search/docs/appearance/ai-features
- Google, optimization guide for generative AI features: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- Google, succeeding in AI search (May 2025): https://developers.google.com/search/blog/2025/05/succeeding-in-ai-search
- Google, Search generative AI performance reports: https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports
- Bing, Elevating the role of grounding (Feb 2026): https://blogs.bing.com/search/February-2026/Elevating-the-Role-of-Grounding-on-the-AI-Web
- Bing, Evolving role of the index (May 2026): https://blogs.bing.com/search/May-2026/Evolving-role-of-the-index-From-ranking-pages-to-supporting-answers
- Bing, New AI visibility insights (Jun 2026): https://blogs.bing.com/search/June-2026/New-AI-Visibility-Insights-in-Bing-Webmaster-Tools-Intents-Topics-Citation-Share-Compare
- Microsoft, Introducing NLWeb: https://news.microsoft.com/source/features/company-news/introducing-nlweb-bringing-conversational-interfaces-directly-to-the-web/

Studies and coverage
- Search Engine Land, Inside ChatGPT's retrieval stack: https://searchengineland.com/chatgpt-retrieval-stack-index-cache-pages-485036
- Does ChatGPT use Google or Bing (index overlap figures): https://nagent.ai/resources/blog/does-chatgpt-use-google-or-bing-for-search
- SEJ, AI crawler user-agents list (Nov 2026): https://www.searchenginejournal.com/ai-crawler-user-agents-list/558130/
- SEJ, OpenAI says robots.txt may not apply to ChatGPT-User: https://www.searchenginejournal.com/openai-says-robots-txt-may-not-apply-to-chatgpts-fetch-bot/585864/
- How Claude web search works (Brave): https://noetio.com/blog/how-claude-web-search-works
- Ahrefs, schema and AI citations (1,885 pages): https://ahrefs.com/blog/schema-ai-citations/
- Ahrefs, only 12% of AI-cited URLs rank in Google top 10: https://ahrefs.com/blog/ai-search-overlap/
- Ahrefs, query fan-out: https://ahrefs.com/blog/query-fan-out
- Ahrefs AI Overviews tracker (75K-brand mentions finding): https://ahrefs.com/ai-overviews-tracker
- Brand mentions vs backlinks summary: https://www.citeflow.io/blog/brand-mentions-vs-backlinks
- YouTube mentions correlation summary: https://brandmentions.link/ahrefs-brand-mentions/
- Seer, content recency and AI visibility 2026: https://www.seerinteractive.com/blog/study-content-recencys-impact-on-ai-visibility-in-2026
- Semrush, how fast AI search cites new content: https://www.semrush.com/blog/how-fast-do-ai-search-platforms-cite-new-content/
- GEO paper (Aggarwal et al., KDD 2024): https://arxiv.org/abs/2311.09735
- CXL on the GEO paper's per-tactic numbers: https://cxl.com/blog/generative-engine-optimization-geo-what-it-is-and-what-the-research-says-works/
- llms.txt request-log evidence: https://richdevtools.com/articles/web/llms-txt-evidence-2026 and https://lyxelandflamingo.com/blogs/seo/llms-txt-evidence-2026/
- Vercel AI crawler JS study explained: https://aivisibilitytrackingtool.com/research/vercel-ai-crawler-javascript-study
- Search Engine Land, AI engines cite Reddit, YouTube, LinkedIn most: https://searchengineland.com/ai-search-engines-cite-reddit-youtube-and-linkedin-most-study-473138
- Writesonic, 800K answers, citation shifts 2026: https://writesonic.com/blog/ai-citation-sources-shifted
- Profound, Reddit and AI search: https://www.tryprofound.com/blog/the-data-on-reddit-and-ai-search
- Conductor, Reddit citation decline: https://www.conductor.com/academy/reddit-ai-citation-decline/
- G2, 2026 AI search insight report: https://learn.g2.com/g2-2026-ai-search-insight-report
- G2, does G2 get ranked in AI search: https://learn.g2.com/tech-signals-does-g2-get-ranked-in-ai-llm-search
- Minuttia, self-promotional content study: https://minuttia.com/self-promotional-content-data-study/
- Self-ranking listicles and AEO: https://www.kaleighmoore.com/blog/2026/11/24/self-ranking-listicles-for-aeo
- Perplexity source selection (secondary): https://www.citeme.io/ressources/how-to-rank-on-perplexity-ai-in-2026-the-complete-seo-guide
- Agentic browser landscape 2026: https://nohacks.co/blog/agentic-browser-landscape-2026
- ChatGPT Atlas (retired): https://en.wikipedia.org/wiki/ChatGPT_Atlas
- Agentic web standards (WebMCP, NLWeb): https://nohacks.co/blog/agentic-web-protocols
- MCP apps census 2026: https://www.nicolassitter.com/research/mcp-apps-census-2026
- Wikidata for GEO, what works: https://eseospace.com/blog/wikidata-and-wikipedia-for-geo/
- Search Console AI clicks: https://www.seroundtable.com/google-search-console-counting-ai-mode-39599.html
- Tracking AI traffic in GA4: https://www.orbitmedia.com/blog/track-ai-traffic-ga4/ and https://martech.org/ga4-now-tracks-ai-chatbot-traffic-automatically/
