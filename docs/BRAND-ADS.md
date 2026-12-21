# Brand ads: Sponsored Brands video + product image ads (Dec 21, night 5)

Praveen: "killer sponsored brand campaigns end to end with higgsfield videos and ads with product image".

## Flow (code: `lib/sb-ads.ts`, `lib/higgsfield.ts` video part)
1. Pick a product (needs Brand Registry; Amazon only allows Sponsored Brands for registered brands).
2. **Video ad:** Rocco offers 3 ideas (hero reveal, in use, close-up details) from the listing. The seller can edit the idea (checked against Amazon's ad rules: no badges, claims, prices or other brands).
   - First frame: the seller's real product photo → 16:9 2K scene (image studio engine, the product kept from the reference).
   - Video: Higgsfield Kling 4.5 image-to-video, 15 s, 1080p, starting on that frame. No words on screen (plays muted; burned-in text is where claims creep in).
   - The seller watches it. Nothing goes to Amazon before their yes.
   - Yes → DataDoe file (group AD_ASSETS) → `AMAZON_ADS_ASSETS_ADD` (Amazon spec-checks it, up to 6 hours) → SB campaign → ad group → video ad → keyword targets.
3. **Product image ad:** SB product collection: 3–10 of the brand's ASINs, headline ≤ 32 characters (no #1 / best seller / sale), lands on a page listing those products. Amazon shows the product images from the listings.
4. Pause = Undo (campaign PAUSED).

## Bids (worked backwards, `sbCeiling`)
price × conversion × target ACoS. Conversion = the product's own once it has 30+ clicks, else 6% (SB clicks convert a little below SP). Target ACoS 30% or 80% of break-even. $38 with no history → $0.68 a click.
Keywords (`sbKeywords`): searches that already sold the product in your ads (exact, today's CPC × 1.1, capped), then Amazon's suggestions (top 5 broad, rest exact, capped). ASINs and competitor brand names are skipped. 15 max, $20/day.

## Request formats (DataDoe dry runs, Dec 21, all VALIDATED)
- Campaign: `adProduct SPONSORED_BRANDS`, `brandId` = ENTITY… id from `AMAZON_ADS_BRANDS_FIND`, `kpi CLICKS`, `bidStrategy MANUAL`, `smartDefault MANUAL`, one DAILY budget.
- Video ad: `componentCreative.productVideoSettings { products: [one ASIN], videos: [{ assetId, assetVersion }] }`.
- Collection ad: `componentCreative.productCollectionSettings { brand, headlines: [≤32], products: 3–10 ASINs, landingPage { landingPageType: ASIN_LIST } }`.
- Targets only after the ad group has an ad.

## Cost
One video ≈ $3.23 to make (first frame ~$0.27 + 15 s × $0.197). Failed / nsfw renders are not charged by Higgsfield. 2 videos per account per month inside Hire Rocco / Agency (~$6.50). Not in Rocco Listings (Praveen, Dec 21).

**Extra video: $10 one time** (Praveen, Dec 21: add-ons keep about 60%; $10 − $3.23 render − about $0.80 Dodo fees ≈ $5.97 kept). Dodo product "Rocco · Extra brand video" `pdt_0NuagcL9p6Dq4ESAaq9a1`, PPP off, env `DODO_PRODUCT_ID_EXTRA_VIDEO` (Production + Preview). Each succeeded payment adds 1 video to `ws.brandVideos.paid` (lib/billing.ts, taken back on refund or dispute); it works on any account in the workspace and never expires. Included videos are used first (`nextVideo`); a video made with a credit is marked `extra`. A render that fails doesn't use a video.

## Where it lives
- Page `/w/<token>/brand-ads` (menu: Brand ads 🎬, Hire Rocco / Agency; not Reseller), component `components/dash/BrandAdsStudio.tsx`, route `app/api/w/brand-ads/route.ts` (ops plan, video, status, launch, collection, pause), records `ws.amazon.brandAds`.
- Waiting states on every step: plan (~50 s), starting the video (~1 min), rendering (2–6 min, polls every 10 s), sending to Amazon (~1 min), Amazon's video check (up to 6 h, polls every minute while open), building (~2 min), pause.
- Every live write goes through `runAction` (gateway + log) under the person's approval (`asPerson`); every step is dry-run first.

## Not built yet / limits
- Amazon's video check is polled only while the page is open; a cron that finishes it in the background is next.
- SB video specs page (advertising.amazon.com) couldn't be fetched from this session; Amazon's spec check on upload is the final word, and Rocco shows its issues.
- Not run live on a real account.

## Switch on (Praveen)
- `HIGGSFIELD_KEY` is **not set in Vercel** (checked Dec 21, names only). Until it is, "Make the video" answers "Video making isn't switched on yet" and product image ads still work. Add it in Vercel → Settings → Environment Variables (Production + Preview), then redeploy.
- `GEMINI_API_KEY` is set (Production + Preview), so first frames and product image ads work.

## On the site (Dec 21, night 6c)
- One source for the wording: `lib/brand-ads-copy.ts` (`brandAdsShort`, `brandAdsLong`, `BRAND_ADS_LIMITS`). Video lines show only while `videoAdsOn()` (HIGGSFIELD_KEY + GEMINI_API_KEY); until then the site promises product image ads only. Pages re-render on the next deploy after the key is added.
- Public page `/brand-ads` (home card + brand-tab answer link here). Demo `/demo/brand-ads` (unlisted). Habit Nest scripts: docs/ads/HABIT-NEST-BRAND-ADS.md.
- Where it shows: home (/) "New in Rocco" Brand ads card (`brandAdsCard`, 4 cards a row, `.nt-grid.four`) and a brand-tab answer (`brandAdsObjection`, passed to ForYou as `more`), /pricing (Hire Rocco card "Sponsored Brands ads built for you" + comparison row, gated by `can(…, "ads")`), /agency (feature card, "not for" now Sponsored Display + changing SB campaigns you built, FAQ), /help/what-rocco-does-not-do, llms.txt, llms-full.txt, Ask Rocco's scope prompt (`scope-v2`).
- Old "Sponsored Products only / no Sponsored Brands" claims are gone. Still true and still said: no Sponsored Display, Rocco doesn't change SB campaigns the seller built.
