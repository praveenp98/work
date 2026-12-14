---
name: rocco-aplus
description: Make a full Amazon A+ page for a seller's listing with the Rocco connector, show it in the chat, and put it on Amazon only after the seller says yes. Use when someone asks to make, redo or improve the A+ content (enhanced brand content) of an Amazon listing, or to make it match their own website or brand page.
---

# Rocco A+ pages

Rocco plans and makes a full A+ page (10 images in 5 sections) from the seller's live Amazon listing, shows it in the chat, and puts it on Amazon only after the seller approves it.

## Before you start

This skill needs the **Rocco connector**. Look for tools named `aplus_plan`, `aplus_make_images`, `aplus_prepare_publish` and `aplus_publish`.

If they aren't there, stop and tell the seller:

> To do this I need Rocco turned on. In Claude: Settings → Connectors → Add custom connector → paste `https://rocco.works/mcp/login` → Connect → sign in with Google. Then ask me again: I'll give you the link to connect your Amazon account to Rocco (free and read-only until you approve something). Then ask me again.

If a tool says Amazon isn't connected, give the seller the link it returns and wait.

## Steps

1. **Pick the listing.** Call `aplus_plan` with the product (SKU, ASIN or words from the title) and a `note`.
   - The note holds anything the seller said about the look and story, word for word.
   - If they gave a link to their own website or product page, put it in the note: Rocco reads that page to match it.
   - With no product, `aplus_plan` lists the seller's products; ask them which one.
2. **Show the plan.** Show the plan section by section, in plain words. Ask if they want any words changed. Keep their changes for the next step.
3. **Make the images.** Call `aplus_make_images` with the `draft_id` and any `edits`. It shows the whole page in the chat and gives a preview link. Always share the preview link too.
4. **Change what they ask.** If they want something different, call `aplus_make_images` again with `edits` (new words and/or a new image idea per section) or `only_slots` to redo some images.
5. **Ask for the yes.** When they're happy, call `aplus_prepare_publish`.
   - If the listing isn't paid for yet, it returns the **$19 payment link for this listing**. Give it to the seller and wait for them to say they paid, then call `aplus_prepare_publish` again.
   - Otherwise it returns exactly what changes on Amazon and a `confirm_id`. Show that text to the seller word for word and ask the question it gives you.
6. **Put it on Amazon.** Only after a clear yes, call `aplus_publish` with the `confirm_id`. Tell the seller that Amazon reviews A+ pages (usually within 7 days) before shoppers see them.

To put the old page back, call `aplus_undo` with the product.

## Rules

- Never call `aplus_publish` without the seller's clear yes to the exact page they saw. "Looks good" about the images isn't a yes to publish: ask the question from `aplus_prepare_publish`.
- Never pick the product, pay or approve for the seller.
- Product facts come from the Amazon listing only. Don't add prices, discounts, reviews, star ratings, "best seller" claims or claims the listing doesn't make. Amazon doesn't allow them on A+.
- Price: $19 per listing, one time. That covers the page, image redos for that listing, and Undo. Sellers on a Rocco plan use the listings their plan includes. Without a plan, the first listing's images are free to preview. Say the price before the seller pays; don't promise anything else.
