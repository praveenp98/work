# AI shopping check (built Dec 21, 2026)

Plan: docs/PLAN-3-PRODUCTS.md §3 and §7. Question: **does the listing answer the questions shoppers ask AI shopping
assistants about this kind of product?** Rocco checks the listing's words. It never claims a rank in any AI and never
names Amazon's assistant (rule 7).

## What it does
1. **20 questions.** Claude writes the questions shoppers ask before buying this kind of product (fit, use, materials,
   care, what's in the box, comparisons). For a connected product, they start from the **full-sentence searches real
   shoppers typed for that ASIN** (Search Query Performance: 5+ words or starting with a question word; Brand Analytics
   rows are accepted by `shopperSearches()` too, but the connected path only reads SQP today).
2. **Coverage.** Each question is answered / partly / not answered, with the exact words from the listing.
   `validateChecks()` drops any "answered" or "partly" whose quote isn't literally in the listing text (after
   normalising spaces, case and quote marks). The score can be low; it's never inflated.
3. **Fixes**, each tagged with the question numbers it answers: up to 5 bullets, one "questions answered" A+ module
   (up to 6 Q&As), up to 6 image lines. Facts Rocco can't know are left as `[fill in: …]` gaps. Listing rules and the
   health-claim filter (`complianceIssues`, `HEALTH`) drop bad lines.
4. **Competitor** (optional): the same 20 questions against one pasted competitor page (the Dec 6 public-page fallback:
   one request, nothing kept).
5. **"Does Claude name your brand?"** (optional button): Claude answers the 3 shopper prompts Rocco wrote ("best … for
   …", no brand in them) from what it knows, without browsing; `brandNamed()` checks for the brand as a whole word.
   Labelled "what Claude said today", never a ranking or guarantee. Other AI engines: not checked (no keys).

## Where it lives
| Piece | File |
|---|---|
| Pure helpers + Claude calls | `lib/ai-ready.ts` (tests: `lib/ai-ready.test.ts`) |
| Prompts (versioned `ai-ready-v1`) | `lib/prompts/ai-ready.ts` |
| Connected product: live listing + SQP → check → saved | `lib/ai-ready-account.ts` (`ws.amazon.aiReady[account][asin]`) |
| Free tool page (SEO + JSON-LD + FAQ, in `lib/tools.ts`) | `app/tools/ai-shopping-check/` (+ OG/Twitter images) |
| Free API | `app/api/free/ai-check/route.ts` (tests: `lib/ai-check-route.test.ts`) |
| Connected API | `app/api/w/ai-check/route.ts` |
| UI | `components/ai-ready/` (`AiResult`, `AiCheckFree`, `AiShoppingCard`), `app/ai-ready.css` |
| Products page card | `app/w/[token]/products/page.tsx` |
| Connector tool `ai_shopping_check` (read) | `lib/mcp/aiReadyTools.ts` (tests: `lib/mcp/aiReadyTools.test.ts`), row on /connector |

## Fix all
- **Free tool:** "Fix all N" opens the free first look (connect Amazon, `AuditButton`).
- **Products page (paid, Hire Rocco or Agency):** "Review the new bullets" → 5 editable bullets (Rocco's first, then the
  current ones that fit) → **Put these bullets live** is disabled until every `[fill in]` gap is filled → the normal
  listing write (`/api/w/products` op `bullets` → `writeListingField`: checks, Amazon's validation, old value saved) →
  **Undo** puts the old bullets back. The A+ module and image lines are copy-out for now (the A+ studio and image studio
  publish them).
- **In Claude:** the tool points to `listing_copy_draft` → `listing_copy_publish` (seller's yes, Undo).

## Limits and abuse
- Free: a real tap from rocco.works (`x-rocco-tap`, Origin, no bot user agent), **3 checks + 3 brand checks a day per
  IP, 150 checks a day for the whole site** (`FREE_AI`, `allowShared`). Nothing is saved.
- Connected: `aiChecks` limit, 10 a day per team (checks + brand checks). Open to paying teams and the free first look.
- A saved check is reused for 30 days (`aiReadyDue`); after that the card says so and offers a fresh one.

## Claude cost per check (estimate)
One check = one Opus 5.5 call, effort low, cached system prompt: about 2–4K input tokens (listing + up to 25 searches)
and 3–5K output tokens (20 questions, 20 judgements, fixes). Competitor = one more call (~2K in, ~1.5K out). Brand check
= one small call (~0.3K in, ~0.5K out). Rough cost: **a few cents per check**, under ~$0.15 with the competitor and
brand check. Worst case for the free tool at the global cap: 150 checks a day. Real token counts are logged as
`[ai] ai-ready-v1 check in=… out=…` in Vercel; check them in the first week and update this line. AI costs don't count
against hackathon profit.

## Not done (and why)
- **Automatic monthly re-check** of every product: not wired into the cron (one Claude call per product per month adds
  up with no one looking). The card and the connector tool re-check on demand once a check is 30 days old. Decided Dec 21 (Praveen): re-runs happen only when the customer asks, never on a schedule.
- **A+ text in the check:** the listing read doesn't include A+ text yet; `listingText()` takes it when we pass it.
- **Share image of the score** (per result): the page has the tool's OG image; a per-score card needs storing results,
  which the free tool deliberately doesn't do.
- **Brand Analytics questions on the connected path:** the BA export is huge; SQP covers the product's own searches.

## Product details AI reads (Dec 22, 2026)
AI shopping assistants answer from a product's catalog details (material, special features, recommended uses, number
of items…), not only the title and bullets. Lives on the new **AI shopping** page (`/w/<token>/ai-shopping`, menu
item for Hire Rocco, Agency and Rocco Listings), above the questions check, which moved there from Products.

| Step | How |
|---|---|
| Field list | `AMAZON_LISTINGS_PRODUCT_TYPE_DEFINITION_FIND` (read) → `detailFields()` keeps the plain fields in `AI_FIELDS` order, max 12; nested ones (weight + unit, language + type, cover) skipped. Kept 30 days per `country:productType` in `ws.amazon.ptdFields`. |
| What Amazon shows | DataDoe **"Product Catalog by ASIN (Raw JSON)"** (`amazon_products_raw`, one export). **Off by default: the seller switches it on in DataDoe → Settings → Data (on for Praveen's org since Dec 22).** Without it the check stops and says so. Why not the listing: `AMAZON_LISTINGS_FIND` returns only what this account sent; on Habit Nest's Bodyweight journal (ISBN ASIN, another contributor's catalog) it came back with empty bullets while the page has bullets, so a listing-only check would call everything empty. |
| Suggestions | One Claude call (`ai-details-v1`, effort low, ~2K in / ~0.5K out). `cleanSuggestion()` keeps a value only when its quote is literally in the catalog text, a number appears in its quote, and a list value is one Amazon accepts (code or display name → code). |
| Fill | Seller ticks / edits → `fillDetails()`: every value checked (`checkValue`), a field Amazon already has is refused (never overwrites), one `AMAZON_LISTINGS_DETAILS_UPDATE` (dry run → VERIFY → write), one log entry per field with `sent` = exactly what went to Amazon. |
| Undo | `undoDetail()`: `DELETE` with the sent instances. Also reachable through the normal listing undo (`undoListingEdit`). |

Limits and costs: check = `aiChecks` (10/day/team); fill = `writes`. DataDoe: PTD read 0.5 AI tokens (once per type per
30 days), catalog export 2 tokens per check, listing read 0.5, write 3. Code: `lib/ai-details.ts` (pure, tests with a
real PLANNER definition in `fixtures/ptd/planner-us.json`), `lib/ai-details-account.ts`, `lib/prompts/ai-details.ts`,
`/api/w/ai-check` ops `details` / `fill` / `undo_detail`, `components/ai-ready/AiDetailsCard.tsx`.

Not done: run live on a real account (dry/read only so far: the PTD and listing reads above); a connector tool for it;
books (ISBN ASINs) may not take seller contributions; Amazon's VERIFY will say so.
