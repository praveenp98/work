# Demo: the A+ skill in Claude

- **Status:** plan + images shown inside the Claude chat **work**. `aplus_publish` (putting the page on Amazon) = `aplus` **built, not yet published on a live customer account**. Undo restores the previous document (built, same status).
- **Must be true:** facts come from the Amazon listing only (no prices, offers or review claims); 10 images in 5 modules; the brand page link sets the look and story; first listing's images free to preview; $19 per listing when the seller approves putting it on Amazon; setup about 3 minutes (connector + skill file).
- **Plans:** anyone with Claude; included makeovers on Hire Rocco / Rocco Listings first. **Length:** 45 s.
- **Hook:** "An A+ page, made inside Claude, in your brand's colours."

## Script

| Time | Voiceover | On screen |
|---|---|---|
| 0:00–0:05 | "I asked Claude: make the A+ page for my product look like my website." | Claude chat, the prompt with a brand link (made-up brand) |
| 0:05–0:15 | "Rocco reads the live listing and the brand page, and plans ten images in five sections." | aplus_plan result in the chat |
| 0:15–0:28 | "Then it makes them from the real product photos, and shows the whole page right here in the chat. Change any line or image by asking." | The A+ preview view inside Claude; ask for one text change |
| 0:28–0:38 | "It goes on Amazon only after you say yes. Undo puts your old page back." | aplus_prepare_publish: the exact list + confirm. Stop here. |
| 0:38–0:45 | "Your first listing's images are free to preview. Nineteen dollars a listing to publish. rocco.works slash a-plus-skill." | /aplus-skill → end card |

## Shot list
1. Claude connected to a made-up workspace (not a real Amazon account).
2. aplus_plan → aplus_make_images (MCP App view) → one edit.
3. aplus_prepare_publish screen. Do not run aplus_publish on camera.
4. /aplus-skill setup page (3 steps).

## Later shot (after the first live A+ publish)
"yes" → aplus_publish → "Published, Amazon reviewing" → aplus_undo exists. Add it only once lib/status.ts `aplus` is live.

## Don't
- Don't say "published" or show it live on a product page.
- Don't use Habit Nest's journal (the old example in the Jan 6 post): use a made-up brand.
