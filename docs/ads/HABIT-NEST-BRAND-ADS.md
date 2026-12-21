# Habit Nest: 3 Sponsored Brands video ads (fal.ai)

Product: **Bodyweight Transformation Journal** ("Bodyweight · Home Workout Series", cover line "Finally, Become Fit."), $37.50 on habitnest.com. 65 guided workouts, no equipment, a QR how-to video per exercise, 15-minute "Lite" workouts. Script 3 uses the **Bodyweight Phoenix Framework** box (journal + card deck + 19 × 14 in wall tracker). Facts from habitnest.com, read Dec 21, 2026.

Real product photos (use these as the reference image, never a generated product):
- Cover: `public/demo/brand-ads/journal-cover.jpg`
- Open spread: `public/demo/brand-ads/journal-open.jpg`
- Journal + cards: `public/demo/brand-ads/journal-cards.png`
- Phoenix box: `public/demo/brand-ads/box.jpg`

## Which model on fal

| Step | Model on fal | Why |
|---|---|---|
| 1. First frame (16:9 scene with the real journal in it) | **Nano Banana Pro, edit** (Gemini 3 Pro Image) | Keeps the real cover from your reference photo; the same model Rocco's image studio uses. |
| 2. Video from that frame | **Seedance 2.5, image-to-video** (first pick) · **Kling O3, image-to-video** (backup) | Seedance 2.5 scored highest for product ads in the one side-by-side test we found, and Kling O3 tied it on keeping the product unchanged ([getimg.ai test](https://getimg.ai/blog/best-image-to-video-model-for-product-ads-test)). |

Settings: 16:9, **1080p for the final** (Amazon wants 1920 × 1080 or larger for 16:9), 15 s for scripts 1 and 2, 10 s for script 3, audio off (Sponsored Brands video plays muted; add music in an editor only if you want it on Amazon's pages that play sound).

**Cost, check before you run:** fal's Seedance 2.5 prices disagree between its own pages ($0.47/s at 720p; $0.68 to $1.40/s at 1080p), so a 15 s 1080p clip is somewhere around **$10 to $21**. Do drafts on **Seedance 2.5 Flash at 720p** (about $0.13/s, so about $2 a draft), then render only the winner at 1080p. The fal playground shows the exact price before you press run. (Note for Rocco itself: at those 1080p prices a $10 extra video would lose money. Rocco's built-in path uses Higgsfield's Kling at $0.197/s, about $3.23 a video.)

fal.ai couldn't be opened from this cloud session (network), so parameter names weren't checked here: in the playground, look for the image field, prompt, duration, resolution, aspect ratio, and an end-image field if there is one.

## Rules for all three (Amazon review + model quality)
- The journal is in the **first frame and the last frame**, cover facing camera, lettering sharp. If the model offers an **end image**, give it the real cover photo, so the clip ends on the true product.
- **No words added on screen** by the model (they come out garbled, and on-screen claims are where Amazon rejects ads). The cover's own printed words are fine.
- No "#1", no weight-loss or body results, no before/after, no guarantee or review counts in the video. People in frame are real-looking adults working out at home, in soft focus behind the product (faces and hands distort less there).
- Always end the motion prompt with: *"The journal stays exactly as in the reference: same cover colours, same printed words, same shape. No new text, no logos, no watermark."*

---

## Ad 1: "Your next workout is already planned" (15 s)

**Story:** a calm morning; the plan is already in the journal; someone just does it.

Beats: 0–2 s journal on the floor by a rolled mat, sharp · 2–7 s a hand opens it to a workout page, pen ticks a set · 7–12 s focus slides to a person doing push-ups on the mat behind · 12–15 s focus back to the journal, cover up.

**First frame (Nano Banana Pro edit, reference = journal-cover.jpg):**
> Wide 16:9 photo, early morning in a bright, minimal living room with light oak floors and soft window light from the left. The Habit Nest Bodyweight journal from the reference image lies on the floor in the lower right third, cover facing up and fully readable, next to a rolled sage-green yoga mat and a glass of water. Background softly out of focus: a sofa and a plant. Calm, warm, natural colours that match the journal's cream and dusty blue. Photorealistic, 35 mm lens, shallow depth of field. Keep the journal exactly as in the reference. No added text, no people.

**Motion (Seedance 2.5 image-to-video, 15 s):**
> Slow push-in toward the journal. A hand enters from the right, opens the journal to a workout page with exercise drawings, and a pen ticks one box. The focus slides to the background, where a woman in grey workout clothes unrolls the mat and does three slow push-ups on it, softly out of focus. The focus returns to the journal as the hand closes it, cover facing up, sharp and still for the last two seconds. Natural morning light, gentle and steady camera, no cuts. The journal stays exactly as in the reference: same cover colours, same printed words, same shape. No new text, no logos, no watermark.

Headline (Amazon, under 32 characters): **Home workouts, planned for you**

## Ad 2: "15 minutes, no gym" (15 s)

**Story:** after work, no time, no equipment, still a workout.

Beats: 0–2 s journal on the arm of a sofa at dusk, lamp on · 2–6 s a person drops a work bag and picks it up · 6–12 s they flip to a short workout, set it on the coffee table, do bodyweight squats behind it · 12–15 s journal on the table, cover to camera.

**First frame (reference = journal-cover.jpg):**
> Wide 16:9 photo, a cosy small apartment at dusk, warm table lamp on, city lights through the window. The Habit Nest Bodyweight journal from the reference image rests on the arm of a light linen sofa in the foreground, cover facing the camera and fully readable. A work bag and keys on the floor nearby. Warm, cinematic, photorealistic, 35 mm, shallow depth of field. Keep the journal exactly as in the reference. No added text, no people.

**Motion (15 s):**
> A man in casual clothes walks in, sets his work bag down and picks up the journal from the sofa arm. He flips it open to a workout page, glances at it, and props it open on the coffee table in the foreground. Behind it, softly out of focus, he does slow bodyweight squats in the living room. In the last three seconds the camera eases toward the journal on the table, cover turned to camera, sharp and still. Warm lamp light, smooth handheld feel, no cuts. The journal stays exactly as in the reference: same cover colours, same printed words, same shape. No new text, no logos, no watermark.

Headline: **No equipment. Just open it.** (27)

## Ad 3: "Everything in one box" (10 s, product only, safest)

**Story:** a top-down unboxing of the Phoenix Framework; no people, so the product stays perfect.

Beats: 0–2 s closed box on a clean table · 2–6 s lid lifts, journal slides out, card deck fans · 6–10 s tracker unrolls, all three sit neatly, still.

**First frame (reference = box.jpg):**
> Top-down 16:9 photo of a clean light-wood table in soft daylight. The Habit Nest Bodyweight Phoenix Framework box from the reference image sits in the centre, closed, exactly as in the reference, with a little empty space around it. Minimal, bright, premium product photography, soft shadows. Keep the box and its printing exactly as in the reference. No added text, no hands.

**Motion (10 s):**
> Top-down, locked-off camera. The box lid lifts off by itself and slides out of frame. The journal glides out and settles on the left; the exercise card deck fans out in a neat arc in the middle; a large wall progress tracker unrolls flat on the right. Smooth, satisfying stop-motion style, everything ends perfectly aligned and still for the last two seconds. Soft daylight, gentle shadows. Every item stays exactly as in the reference: same colours, same printed words. No new text, no logos, no watermark.

Headline: **65 workouts, all in one box** (27)

---

## Putting it on Amazon
- Video file: MP4 (H.264), 16:9, 1920 × 1080, 6 to 45 s. Amazon checks every video (can take a few hours) and lists any problem.
- In Rocco: **Brand ads → pick the journal → Make the video** makes the same kind of clip itself; or upload your fal video in Seller Central → Campaign Manager → Sponsored Brands → Video.
- Bids: Rocco starts a $37.50 product at **$0.68 a click** ($37.50 × 6% conversion × 30% target ACoS) until the journal has 30+ clicks of its own data.
- Demo of the whole flow inside Rocco: `/demo/brand-ads` (not indexed, not linked from the site).
