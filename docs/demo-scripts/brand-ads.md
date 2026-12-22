# Demo: Brand ads (Sponsored Brands product image ads)

- **Status:** `brand_ads` = **dry-run** (product image ads passed Amazon's dry-run checks; not yet run live). `brand_video` = **off** (built, switched off until the video provider is connected). The site shows video lines only when the video key is set.
- **Must be true:** needs Brand Registry; 3–10 of the brand's products, headline ≤ 32 characters with no "#1", "best seller" or "sale"; keywords from searches that already sell, then Amazon's suggestions, no competitor names or ASINs; bid ceiling = price × 6% conversion × 30% ACoS ($38 → $0.68); Pause = Undo; Hire Rocco and Agency only.
- **Plans:** Hire Rocco, Agency. **Length:** 40 s.
- **Hook:** "A Sponsored Brands ad, built from the searches that already sell."

## Script (product image ad only)

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "Sponsored Brands ads put your logo, a headline and your products at the top of search. Most brands never set one up." | Public /brand-ads hero |
| 0:05–0:16 | "Rocco picks three to ten of your products, writes a headline inside Amazon's rules, and picks keywords from the searches that already sell them." | Made-up workspace → Brand ads: the plan |
| 0:16–0:27 | "The bid is worked back from your price. A thirty-eight dollar product with no history starts at sixty-eight cents a click, not whatever Amazon suggests." | /brand-ads bid calculator: type 38 |
| 0:27–0:35 | "You check it, you approve it, and pause is the undo. It's passed Amazon's checks and hasn't run on a customer account yet." | The approve button (don't press) |
| 0:35–0:40 | "In Hire Rocco. Needs Brand Registry." | End card |

## Shot list
1. Public /brand-ads (hero, bid calculator, FAQ).
2. Made-up workspace with a made-up brand → /w/<token>/brand-ads: product picker, headline, keywords.

## Don't
- **Don't film /demo/brand-ads**: it uses Habit Nest's product and photos. Rebuild it on a made-up product first.
- Don't show or mention video ads, or the $10 extra video, until `brand_video` is on.
- Don't press approve.
