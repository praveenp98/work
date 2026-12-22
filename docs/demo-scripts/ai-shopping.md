# Demo: AI shopping check (free) + product details AI reads

- **Status:** the free check works today (no account, no change to Amazon). The connected "product details" check has run read-only only; filling an empty field is a listing write = `listing_copy` **dry-run**. Needs the DataDoe "Product Catalog by ASIN (Raw JSON)" table on.
- **Must be true:** the score only counts an answer when the exact words are in the listing (quotes shown); no rank in any AI is claimed; Amazon's shopping assistant is not named. The "Does Claude name your brand?" part is labelled "what Claude said today".
- **Plans:** free check: everyone (3 a day). Details: Hire Rocco, Agency, Rocco Listings. **Length:** 45 s (A), 30 s (B, record later).
- **Hook:** "Shoppers ask AI 20 questions about your product. Your listing answers 7."  (Use the number the tool actually shows for the product you film.)

## A. Free check (record now)

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "More shoppers ask an AI assistant before they buy. So the question is: does your listing answer them?" | /tools/ai-shopping-check hero |
| 0:05–0:15 | "Paste your product. Rocco writes the twenty questions shoppers ask about this kind of product. Fit, materials, care, what's in the box." | Paste a public listing of a generic product (not Habit Nest, not a client) → the questions list |
| 0:15–0:28 | "Each one is answered, partly answered, or not answered. And it shows the exact words from your listing. No quote, no point. The score is never padded." | The result: one "answered" with its quote highlighted, one "not answered" |
| 0:28–0:38 | "Then the fixes: bullets that answer the missing questions, with gaps you fill in, because Rocco won't invent your facts." | Fixes, zoom on a "[fill in: …]" gap |
| 0:38–0:45 | "Free. Three checks a day. rocco.works slash tools." | End card: rocco.works/tools/ai-shopping-check |

## B. Product details AI reads (record after the first real fill)

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:06 | "AI assistants also read your product details. Material. Special features. Number of items. Most listings leave half of them empty." | /w/<token>/ai-shopping on a made-up workspace: the empty-field list |
| 0:06–0:18 | "Rocco suggests a value only when your listing already says it, and shows you where." | A suggestion with its quote |
| 0:18–0:30 | "It fills empty fields only, never overwrites what Amazon shows, and every field has its own Undo." | Tick → fill → Undo button |

**Until the first fill has run live:** stop B at 0:18 and say "Fill is checked with Amazon first. It hasn't run on a customer account yet."

## Don't
- Don't say "rank in AI", "get recommended by AI", or name Amazon's assistant.
- Don't film the brand-mention button as proof of anything beyond that day's answer.
