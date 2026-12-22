---
account: Rocco
slot: 2027-01-06 08:30 America/New_York
pillar: 4
type: comment-to-get
keyword: APLUS
link: https://rocco.works/aplus-skill?utm_source=linkedin&utm_medium=social&utm_campaign=aplus-in-claude
status: draft
---

## Post

A full A+ page for your Amazon listing, made inside Claude.

You say: "Make the A+ page for my product look like my website: [link]."

Rocco then:
1. reads your live listing and your brand page
2. plans 10 images in 5 sections (banner, 3 features, 4 steps, two image-and-text sections)
3. makes the images from your real product photos, in your brand's colours
4. shows you the whole page in the chat; change any words or image there
5. puts it on Amazon only after you say yes. Undo puts your old page back.

Facts come from your listing only: no prices, offers or review claims that Amazon would reject.

Where it stands: the plan and the images work today. Publishing to Amazon is built, with Amazon's check first, and hasn't been done on a customer account yet.

Price: your first listing's images are free to preview. $19 per listing when you approve putting it on Amazon.

Setup takes about 3 minutes (connector + skill file).

Comment APLUS and we'll send the setup page.

## Reply

Here's the setup, {first}: {link}
Your first listing's images are free to preview. Nothing goes on Amazon until you say yes.

## DM

Hi {first}, here's the A+ skill setup: {link}
Reply here if a step doesn't work and we'll walk through it.
Rocco

## Checks
- Status line added Dec 22 (feature posts session): lib/status.ts aplus = built, not yet published on a live customer account.
- Every line = app/aplus-skill/page.tsx (10 images, 5 sections, brand link, "facts from your Amazon listing only", undo, 3-minute setup). Price = lib/makeover.ts MAKEOVER.priceUsd 19, FREE_PREVIEWS 1.
- Needs the Amazon account connected (read-only, free) for the live listing.
