# DataDive MCP: what it does, what sellers like, what Rocco can take (Dec 17, 2026)

Sources:
- [GitHub README](https://github.com/Data-Dive-Tools/datadive-mcp): read in full.
- DataDive's own posts: [connector live in Claude's directory](https://datadive.tools/data-dive-mcp-connector/) and [how agencies use Rank Radar + MCP](https://datadive.tools/amazon-agencies-use-rank-radar-and-mcp/). These are seen only through search summaries; the site doesn't resolve from our sandbox.
- Reviews: [Chrome store reviews](https://chromewebstore.google.com/detail/data-dive/mnjclpmbklnceaoeochkhckaphjhnpib/reviews) (4.8), [SellerSprite vs DataDive](https://www.sellersprite.com/en/blog/sellersprite-vs-datadive-2026), [RevenueGeeks MCP list](https://revenuegeeks.com/amazon/mcp-servers).

There are no independent user reviews of the MCP itself yet. The "what people love" list below comes from DataDive's own case studies and from reviews of DataDive the product.

## What it is
- About 57 tools, published as npm `@datadive-tools/mcp`. It is also listed in Claude's connector directory at `mcp.datadive.tools/mcp`.
- It needs an API key on the Standard plan or higher (about $124–149/mo). The connector is free on top of that plan.
- Tool groups:
  - Niches: dives, keywords, roots, outliers, competitors, "ranking juice".
  - Fast Keywords.
  - Rank Radar: organic rank, SQP and PPC per keyword, up to 90 days.
  - `generate_listing_copy`: writes copy but publishes nothing.
  - Seller data: catalog, listing changes, PPC campaigns, inventory spread across warehouses, indexing alerts, blind-spend alerts.
  - Quota and usage.
- Safety: six write tools (creating a dive or radar, writing copy, deleting) need `confirm: true`. The README warns that create calls are not safe to retry.

## What sellers and agencies like
1. **Rank Radar every morning in Claude.** Agencies ask "which keywords aren't moving?" and get the stuck ones back.
2. **Organic rank, PPC and SQP for each keyword in one view.** Sellers see, per keyword, whether ads are lifting organic rank. Reviewers say they dropped Helium 10's tracker for it.
3. **Blind Spend alerts.** Ad money going to searches nobody is tracking or optimising. Reviewers call it the standout feature.
4. **Listing change alerts.** "What price or content changes happened on my listings last week?", including changes someone else made.
5. **Indexing alerts.** Your listing isn't indexed for a keyword you rank or bid on.
6. **Niche Dive from a list of competitor ASINs.** Builds the master keyword list and "ranking juice" (which words matter most and where to put them).
7. **Copy drafted from that keyword research.** The seller still has to paste it into Seller Central.
8. **A free connector in Claude's directory.** No setup beyond the key.

## Where Rocco already wins
- Rocco **makes the change in Amazon** after a yes, with Undo: bids, negatives, campaigns, listing images, A+ pages and search terms. DataDive reads data and drafts copy; the seller does the work.
- One plan covers ads, listings, images, A+, stock and the Buy Box. DataDive is keyword and rank research.

## What Rocco can build (ranked by value ÷ effort)
| # | Build | Data source | Effort | Notes |
|---|---|---|---|---|
| 1 | ✅ **Built Dec 17.** **Write + put live listing copy for connected products.** Same writer as link mode, but fed by the account's real search terms, Brand Analytics and "ranking juice" placement. Approve → title, bullets and backend terms change in Amazon, with Undo. In Claude too (`listing_copy` → `prepare` → `make`). | Search-term report + BA (have) | S–M | DataDive can only draft; Rocco ships it. Uses `lib/listings.ts` writes plus compliance. |
| 2 | ✅ **Built Dec 17 (share of impressions/clicks/buys; cart adds not shown).** **Keyword funnel per keyword: market vs you** (impressions → clicks → cart adds → buys, your share), plus "searches you get shown for but nobody buys". | SQP (switch on in DataDoe) | M | Same data as their SQP tab. |
| 3 | **Blind Spend job:** searches with spend that aren't in the listing text, aren't in an exact campaign, or haven't been looked at in 30 days. Each one can be added to the listing, moved to exact, or made a negative. | Search-term report (have) | S | A new job in Today's work. |
| 4 | **Listing watch:** a daily diff of title, bullets, price, images and Buy Box per product. "What changed on my listings last week?", including changes by someone else. | DataDoe listing reads, snapshot daily | S–M | Also a connector tool. |
| 5 | ✅ **Already in `keywordPlan`.** **Indexing check:** keywords you get ad clicks or sales on that aren't in the title, bullets or backend terms. | Search terms + listing text (have) | S | A true "is it indexed" check needs a search page. We don't scrape; SQP impressions = 0 is the proxy. |
| 6 | ✅ **Built Dec 17 (`keyword_watch`, weekly data).** **Morning keyword watch in Claude:** `keyword_watch` shows, for your top searches, what moved up, what's stuck and what's falling, with the fix job attached. | SQP impression share + ads top-of-search share | M | **Organic rank position needs search results we can't scrape.** We say "share of impressions", not "rank #". |
| 7 | **Keyword dive from competitor ASINs** (pasted) → master list → rank job + listing copy. | Ads suggested keywords + BA (have); public pages only as the Dec 6 fallback | M | Builds on `lib/competitor-targets.ts`. |
| 8 | **Inventory spread across warehouses** (stock by fulfilment centre). | DataDoe inventory, if it returns FC-level data | S if available | Check DataDoe first. |
| 9 | ✅ **Built Dec 17 (`rocco_usage`).** **Usage tool in the connector:** makeovers left, image plans today, jobs approved. | Have | XS | Matches their `get_quota`. |

How Rank Radar gets organic rank (checked Dec 17): DataDive doesn't say. Their FAQ only admits gaps ("gathering vast amounts of data daily… sometimes our technology may falter"). Amazon has no official API that returns an organic rank position: SP-API, Ads API, Brand Analytics and SQP give shares and clicks, not "#7 for this search". So rank numbers come from collecting Amazon's search pages, either their own crawler or a data vendor. That is the industry norm (Helium 10, Jungle Scout, DataDive). We can't confirm which.

Not taking: a Rank Radar copy that shows organic rank numbers. That needs search-result scraping (Hard rule 6).

## Can DataDoe give us rank data? (Dec 17)
- DataDoe connects through the seller's own SP-API and Ads API. Nothing in its action list (`lib/doe-actions-data.ts`) returns organic rank, search results or other brands' catalog data. The nearest it gets is Brand Analytics search terms (top 3 clicked ASINs per search) and SQP once switched on.
- Worth one email asking: (1) do they offer keyword rank or search-result data, from their own crawler or a partner? (2) is SQP per ASIN available today? (3) a catalog-items read for any ASIN? Draft below; **not sent** (Praveen sends).
- If they say no, the options are (a) SQP share of impressions, clicks and buys plus the ads' top-of-search share: official data, no rule change; or (b) buy rank data from a third-party vendor that collects search pages. Option (b) breaks Hard rule 6 as written ("official Amazon APIs"), so only Praveen can change that rule.

Draft:
> Hi DataDoe team, quick product question from Rocco. Sellers keep asking us for daily keyword rank (organic and sponsored position per search term, like Rank Radar).
> 1. Do you offer keyword rank / search result data, yourselves or through a partner?
> 2. Is Search Query Performance (ASIN view, weekly) available through your actions/tables today, and what does it need switched on?
> 3. Is there a catalog lookup for ASINs outside the connected account (title, bullets, images)?
> If any of these are on your roadmap, we'd happily be a first user. Thanks, Praveen

## Does Amazon itself offer rank data? (Dec 17)
- Amazon runs a crawler, Amazonbot, but it crawls the web for Amazon's own products (Alexa, AI). Sellers get no data from it.
- Nothing official returns an organic rank position. The closest official signals:
  - Ads: top-of-search impression share per campaign.
  - Ads: the Sponsored Products "search term impression share / impression rank" report. It ranks your ads against other advertisers per search; it is not your organic position. Whether DataDoe exposes it is still to be checked.
  - SQP: your share of impressions, clicks and buys per search.
  - Brand Analytics: top 3 clicked ASINs per search.
