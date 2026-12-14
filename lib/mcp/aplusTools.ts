import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { hasAccess } from "../access";
import { withAmazon } from "../amazon/guard";
import { aplusPartProblems, currentAplusKey } from "../aplus-images";
import { canAplus } from "../aplus";
import { cleanConcept, planImages, publishAplus, renderNow, undoAplus } from "../aplus-flow";
import { APLUS_PAGE_CSS, aplusPageHtml } from "../aplus-page";
import { APLUS_SLOTS, imageEngine, type Concept, type Creative } from "../creative";
import { datadoeOn } from "../datadoe";
import { ASPECTS } from "../higgsfield";
import { canMakeover, canPreview, MAKEOVER, makeoverState, notePreview, useMakeover } from "../makeover";
import { makeoverUrl } from "../payments";
import { LIMIT_MSG, spend } from "../security";
import { SITE } from "../site";
import { supabaseEnv } from "../store";
import type { Workspace } from "../store/types";
import { trackServer } from "../track-server";
import type { McpContext } from "./server";
import { MCP_WHO } from "./amazonTools";

/**
 * The A+ skill in Claude (Dec 14, Praveen: "they turn on Rocco, see the A+ changes in Claude itself, if approved Rocco
 * does that change, and we collect per listing"). Same studio as the dashboard (lib/aplus-flow.ts):
 *   aplus_plan → the 10-image, 5-section plan from the live listing (+ the brand page link in the note)
 *   aplus_make_images → renders the images and shows the page inside Claude (MCP App) + a preview link
 *   aplus_prepare_publish → the exact change + one-time confirm id, or the $19 link for this listing first
 *   aplus_publish → after the seller's yes: replaces the product's A+ page in Amazon (Amazon reviews it)
 *   aplus_undo → the A+ page the product had before goes back
 * Money: sellers on a Rocco plan use their included makeovers (lib/makeover.ts). Without a plan, one listing's images
 * are free to preview; putting a page on Amazon is $19 per listing (MAKEOVER.priceUsd, the Dodo makeover product).
 */
export const APLUS_UI = "ui://rocco/aplus-preview.html";
const CONFIRM_MINUTES = 15;

export interface AplusDraftMcp {
  id: string; account: string; sku: string; asin?: string; title?: string; note?: string;
  concepts: Concept[]; photos: string[];
  /** slot → id of the image record made for it (ws.amazon.creatives). */
  made: Record<string, string>;
  /** Unguessable key for the web preview link (/aplus-preview/<ws id>/<key>). */
  key: string; at: string;
  confirm?: { id: string; at: string };
}

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ isError: true, content: [{ type: "text" as const, text: t }] });
const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const work = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const live = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true };
const LABEL: Record<string, string> = { banner: "Banner", feature1: "Feature 1", feature2: "Feature 2", feature3: "Feature 3", step1: "Step 1", step2: "Step 2", step3: "Step 3", step4: "Step 4", story: "Image left + text", story2: "Image right + text" };

/** Which listing the seller means: SKU, ASIN, or words from the title, from the products Rocco already has. */
export function findProduct(ws: Workspace, accountId: string, q?: string): { sku: string; title?: string; asin?: string } | { list: { sku: string; asin: string; title: string }[] } {
  const items = ws.amazon?.products?.[accountId]?.items ?? [];
  const want = String(q ?? "").trim().toLowerCase();
  if (!want) return { list: items.slice(0, 10) };
  const hit = items.find((p) => p.sku.toLowerCase() === want || p.asin.toLowerCase() === want)
    ?? items.filter((p) => want.split(/\s+/).every((w) => p.title.toLowerCase().includes(w))).sort((a, b) => b.sales - a.sales)[0];
  if (hit) return { sku: hit.sku, title: hit.title, asin: hit.asin };
  // Not in the profit table (yet): an ASIN can't be turned into a SKU here, a SKU is tried as it is.
  if (/^b0[a-z0-9]{8}$/i.test(want)) return { list: items.slice(0, 10) };
  return { sku: String(q).trim() };
}

export function aplusCsp(): string[] {
  const { url } = supabaseEnv();
  try { return url ? [new URL(url).origin] : []; } catch { return []; }
}

/** The preview inside Claude: the MCP App view. Shows the page from the tool result's structuredContent.html. */
export function widgetHtml(): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{margin:0;padding:14px;background:#fff;font-family:Arial,Helvetica,sans-serif}#top{font:13px/1.4 Arial,sans-serif;color:#565959;margin:0 0 12px}#top b{color:#0f1111}
${APLUS_PAGE_CSS}</style></head><body><p id="top">Rocco is making your A+ page…</p><div id="root"></div><script>
var n=1,wait={};function send(m){parent.postMessage(m,"*")}
function req(method,params){var i=n++;send({jsonrpc:"2.0",id:i,method:method,params:params});return new Promise(function(r){wait[i]=r})}
function size(){send({jsonrpc:"2.0",method:"ui/notifications/size-changed",params:{height:document.documentElement.scrollHeight}})}
function show(r){var s=r&&(r.structuredContent||(r.result&&r.result.structuredContent));if(!s||!s.html)return;document.getElementById("root").innerHTML=s.html;var t=document.getElementById("top");t.textContent="";var b=document.createElement("b");b.textContent=s.title||"Your A+ page";t.appendChild(b);t.appendChild(document.createTextNode(" · as shoppers see it under the listing"+(s.status?" · "+s.status:"")));Array.prototype.forEach.call(document.images,function(i){i.onload=size});size()}
addEventListener("message",function(e){var m=e.data;if(!m||m.jsonrpc!=="2.0")return;if(m.id!=null&&wait[m.id]&&!m.method){wait[m.id](m.result);delete wait[m.id];return}
if(m.method==="ui/notifications/tool-result")show(m.params);else if(m.method==="ping"&&m.id!=null)send({jsonrpc:"2.0",id:m.id,result:{}})});
req("ui/initialize",{protocolVersion:"2026-01-26",appInfo:{name:"Rocco A+ preview",version:"1.0.0"},appCapabilities:{}}).then(function(){send({jsonrpc:"2.0",method:"ui/notifications/initialized",params:{}})});
addEventListener("resize",size);</script></body></html>`;
}

export function registerAplusTools(server: McpServer, { store, ws, token }: McpContext) {
  const dash = `${SITE.url}/w/${token}`;
  const plan = () => hasAccess(ws);
  const previewUrl = (d: AplusDraftMcp) => `${SITE.url}/aplus-preview/${ws.id}/${d.key}`;
  const recOf = (d: AplusDraftMcp, slot: string): Creative | undefined => { const id = d.made[slot]; return id ? ws.amazon?.creatives?.find((c) => c.id === id) : undefined; };
  const pic = (d: AplusDraftMcp) => (slot: string) => { const r = recOf(d, slot); return r && r.status !== "failed" ? r.images[0] : undefined; };
  const meta = { ui: { resourceUri: APLUS_UI }, "ui/resourceUri": APLUS_UI };

  server.registerResource("aplus-preview", APLUS_UI, { title: "A+ page preview", mimeType: "text/html;profile=mcp-app", _meta: { ui: { csp: { resourceDomains: aplusCsp() }, prefersBorder: true } } }, async () => ({
    contents: [{ uri: APLUS_UI, mimeType: "text/html;profile=mcp-app", text: widgetHtml(), _meta: { ui: { csp: { resourceDomains: aplusCsp() }, prefersBorder: true } } }],
  }));

  /** Amazon connected + image making on. Null = go, else why not (with the link that fixes it). */
  function ready(brand?: string) {
    const account = (brand ? ws.amazon?.accounts?.find((a) => a.name.toLowerCase() === brand.toLowerCase()) : undefined) ?? ws.amazon?.accounts?.[0];
    if (!account || !datadoeOn()) return { no: `Rocco needs your Amazon account connected first (free and read-only until you approve something): ${dash}. Connect it there, then ask me again.` } as const;
    if (imageEngine() !== "gemini") return { no: "Image making isn't switched on yet." } as const;
    return { account } as const;
  }
  const draftFor = (id?: string) => { const d = ws.mcpAplus; return d && (!id || d.id === id.trim()) ? d : undefined; };

  server.registerTool("aplus_plan", {
    title: "Plan an A+ page for a listing",
    description: "Step 1 of the A+ skill. Reads the product's live Amazon listing (and the seller's own brand page, when its link is in the note) and plans a full A+ page: 10 images in 5 sections (banner, 3 features, 4 steps, image left + text, image right + text), each with its headline and text. Facts come only from the listing. Changes nothing. Call with no product to list the seller's products. Show the plan to the seller, then ask if they want the images made.",
    inputSchema: {
      product: z.string().max(200).optional().describe("SKU, ASIN or words from the product title."),
      note: z.string().max(1000).optional().describe("Anything Rocco should know, e.g. a link to the brand's own product page to match its look and story."),
      brand: z.string().max(80).optional().describe("Amazon account name, when the seller has more than one."),
    },
    annotations: work,
  }, async ({ product, note, brand }) => {
    const r0 = ready(brand);
    if ("no" in r0) return fail(r0.no!);
    const account = r0.account;
    if (!canAplus(account.country)) return fail("A+ pages from Rocco work in English-language Amazon stores for now.");
    const p = findProduct(ws, account.id, product);
    if ("list" in p) {
      if (!p.list.length) return fail(`I don't have this account's products yet (they arrive with the first data pull). Tell me the product's SKU and I'll try it directly. Dashboard: ${dash}`);
      return text([`## Which listing? · ${account.name}`, ...p.list.map((x) => `- **${x.sku}** · ${x.asin} · ${x.title.slice(0, 90)}`), "", "Ask the seller which one, then call aplus_plan with its SKU."].join("\n"));
    }
    const r = await planImages(store, ws, account, p.sku, "aplus", note);
    if (!r.ok) return fail(r.error);
    const d: AplusDraftMcp = { id: randomBytes(4).toString("hex"), account: account.id, sku: p.sku, asin: r.asin ?? p.asin, title: r.title ?? p.title, note, concepts: r.concepts, photos: r.photos, made: {}, key: randomBytes(12).toString("hex"), at: new Date().toISOString() };
    ws.mcpAplus = d;
    await store.saveWorkspace(ws);
    trackServer(ws.id, "images_planned", { kind: "aplus", n: r.concepts.length, via: "mcp" });
    const st = makeoverState(ws, plan());
    const L = [`## A+ page plan · ${d.title ?? d.sku}${d.asin ? ` (${d.asin})` : ""}`];
    if (r.site) L.push("site" in r && "error" in r.site ? `_${r.site.error}_` : `_Planned from the listing and your brand page (${(r.site as { sections: number }).sections} sections, ${(r.site as { photos: number }).photos} photos read). Facts come from the Amazon listing only._`);
    let section = "";
    for (const c of d.concepts) {
      if (c.section && c.section !== section) { section = c.section; L.push("", `### ${section}`); }
      else if (!c.section) L.push("");
      L.push(`**${LABEL[c.slot] ?? c.slot}: ${c.headline || c.title}**`, c.body ? c.body : "", `_Image: ${c.title}. ${c.why}_`);
    }
    L.push("", "Nothing is changed in Amazon yet.");
    L.push(plan() ? `Making the images uses 1 of your listing makeovers (${st.left} left).` : canPreview(ws, account.id, d.sku, false) ? `Making the images is free for this listing so you can see the page first. Putting it on Amazon is $${MAKEOVER.priceUsd} for this listing.` : `Each listing is $${MAKEOVER.priceUsd} (the free preview was used on another listing). I'll give the payment link when you want the images made.`);
    L.push("", `**Ask the seller:** want any words changed before the images are made? Then call aplus_make_images with draft_id "${d.id}".`);
    return text(L.filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n"));
  });

  server.registerTool("aplus_make_images", {
    title: "Make the A+ images and show the page",
    description: "Step 2 of the A+ skill. Makes the planned images from the product's own photos and shows the whole A+ page as shoppers would see it, inside the chat (and as a preview link). Pass edits to change a section's words or image idea first; pass only_slots to redo some images. Changes nothing in Amazon. Takes up to a minute or two.",
    inputSchema: {
      draft_id: z.string().max(20).describe("The draft_id from aplus_plan."),
      edits: z.array(z.object({ slot: z.enum(APLUS_SLOTS), headline: z.string().max(150).optional(), body: z.string().max(1000).optional(), image_idea: z.string().max(1500).optional() })).max(10).optional().describe("Changes the seller asked for, per section."),
      only_slots: z.array(z.enum(APLUS_SLOTS)).max(10).optional().describe("Redo only these images (default: every image not made yet)."),
    },
    annotations: work,
    _meta: meta,
  }, async ({ draft_id, edits, only_slots }) => {
    const d = draftFor(draft_id);
    if (!d) return fail("That A+ draft isn't here any more. Call aplus_plan again.");
    const account = ws.amazon?.accounts?.find((a) => a.id === d.account);
    if (!account || imageEngine() !== "gemini") return fail(ready().no ?? "Image making isn't switched on yet.");
    const refs = d.photos.filter((u) => /^https:\/\//.test(u)).slice(0, 3);
    if (!refs.length) return fail("This listing has no photos Rocco can read, so it can't make the images from your product.");
    if (!(plan() ? canMakeover(ws, account.id, d.sku, true) : canPreview(ws, account.id, d.sku, false))) {
      const url = makeoverUrl(ws.id, `${SITE.url}/aplus-skill?paid=1`);
      return text(`You've used your free preview on another listing${plan() ? " and your included makeovers" : ""}. This listing is $${MAKEOVER.priceUsd}${url ? `: ${url}` : " (buying is coming soon)"}. After paying, say "paid" and I'll make the images.`);
    }
    const redo = new Set<string>(edits?.map((e) => e.slot) ?? []);
    for (const e of edits ?? []) {
      const c = d.concepts.find((x) => x.slot === e.slot);
      if (!c) continue;
      if (e.headline !== undefined) c.headline = e.headline;
      if (e.body !== undefined) c.body = e.body;
      if (e.image_idea) c.prompt = e.image_idea;
      else redo.delete(e.slot); // words only: the image stays
    }
    const todo = d.concepts.filter((c) => (only_slots?.length ? only_slots.includes(c.slot as (typeof APLUS_SLOTS)[number]) : !pic(d)(c.slot)) || redo.has(c.slot));
    if (todo.length && !(await spend(store, ws, "images", todo.length))) return fail(LIMIT_MSG.images);
    const recs = await Promise.all(todo.map((c) => renderNow(ws, account, d.sku, "aplus", cleanConcept(c, "aplus", ASPECTS), refs, MCP_WHO)));
    const list = (ws.amazon!.creatives ??= []);
    for (const r of recs) { list.push(r); d.made[r.concept.slot] = r.id; }
    ws.amazon!.creatives = list.slice(-200);
    if (recs.some((r) => r.status !== "failed")) { if (plan()) useMakeover(ws, account.id, d.sku); else notePreview(ws, account.id, d.sku); }
    d.confirm = undefined;
    await store.saveWorkspace(ws);
    const bad = recs.filter((r) => r.status === "failed");
    trackServer(ws.id, "image_render", { kind: "aplus", ok: !bad.length, n: recs.length, via: "mcp" });
    const missing = d.concepts.filter((c) => !pic(d)(c.slot)).map((c) => LABEL[c.slot] ?? c.slot);
    const status = missing.length ? `${missing.length} not made yet` : "ready to approve";
    const L = [`## Your A+ page · ${d.title ?? d.sku}`, `Preview (as shoppers see it): ${previewUrl(d)}`];
    if (bad.length) L.push(`⚠️ ${bad.length} image${bad.length === 1 ? "" : "s"} didn't come out (${bad.map((r) => LABEL[r.concept.slot]).join(", ")}): ${bad[0].error ?? "try again"}. Call aplus_make_images again to retry them.`);
    L.push("", "Show the seller the page above (or the preview link) and ask what they think. They can change any section's words or image (aplus_make_images with edits).");
    L.push(missing.length ? `Not ready to put on Amazon yet: ${missing.join(", ")}.` : `When they're happy, call aplus_prepare_publish with draft_id "${d.id}".`);
    return { ...text(L.join("\n")), structuredContent: { title: d.title ?? d.sku, status, preview: previewUrl(d), html: aplusPageHtml(d.concepts, pic(d)) } };
  });

  server.registerTool("aplus_prepare_publish", {
    title: "Prepare the A+ page for the seller's yes",
    description: "Step 3 of the A+ skill. Says exactly what will change on Amazon (which product's A+ page is replaced) and returns a one-time confirm_id, or, when this listing isn't paid for yet, the payment link for it. Changes nothing. Show the result to the seller word for word and ask for a clear yes before aplus_publish.",
    inputSchema: { draft_id: z.string().max(20).describe("The draft_id from aplus_plan.") },
    annotations: work,
  }, async ({ draft_id }) => {
    const d = draftFor(draft_id);
    if (!d) return fail("That A+ draft isn't here any more. Call aplus_plan again.");
    const account = ws.amazon?.accounts?.find((a) => a.id === d.account);
    if (!account || !datadoeOn()) return fail(`This Amazon account isn't connected to Rocco any more. ${dash}`);
    const parts = d.concepts.filter((c) => pic(d)(c.slot)).map((c) => ({ slot: c.slot, headline: c.headline ?? "", body: c.body ?? "", section: c.section }));
    const problem = !parts.some((p) => p.slot === "banner") ? "The banner image isn't made yet." : aplusPartProblems(parts);
    if (problem) return fail(`${problem} Call aplus_make_images first.`);
    if (!canMakeover(ws, account.id, d.sku, plan())) {
      const url = makeoverUrl(ws.id, `${SITE.url}/aplus-skill?paid=1`);
      trackServer(ws.id, "aplus_pay_shown", { via: "mcp" });
      return text([`## One step before Amazon: $${MAKEOVER.priceUsd} for this listing`, url ? `Pay here: ${url}` : "Buying listings is coming soon.", "", `It's a one-time $${MAKEOVER.priceUsd} for ${d.title ?? d.sku}: this A+ page, any redos of its images, and Undo. No subscription.`, `**Tell the seller:** once they've paid, say "paid" and call aplus_prepare_publish again.`].join("\n"));
    }
    const prev = d.asin ? await currentAplusKey(account.id, d.asin) : null;
    d.confirm = { id: randomBytes(4).toString("hex"), at: new Date().toISOString() };
    await store.saveWorkspace(ws);
    const n = parts.length;
    return text([`## Ready to put on Amazon · ${d.title ?? d.sku}${d.asin ? ` (${d.asin})` : ""}`,
      `In Amazon: ${prev ? "replaces the A+ page that's live on this product now" : "adds this A+ page to the product (it has none now)"} with ${n} images in ${new Set(parts.map((p) => p.slot.replace(/\d$/, ""))).size} sections, exactly as in the preview: ${previewUrl(d)}`,
      `Amazon checks it first, then reviews it (usually within 7 days) before shoppers see it.${prev ? " Undo puts the old page back." : ""}`,
      "", `**Ask the seller, in these words:** "Put this A+ page on ${d.asin ?? d.sku} on Amazon now?${prev ? " It replaces the current one; I can put that back." : ""}"`,
      `Only after a clear yes, call aplus_publish with confirm_id "${d.confirm.id}". It works once and expires in ${CONFIRM_MINUTES} minutes. If they change anything, make the images again and prepare again.`].join("\n"));
  });

  server.registerTool("aplus_publish", {
    title: "Put the approved A+ page on Amazon",
    description: "Step 4 of the A+ skill: puts the approved A+ page on the product in Amazon (Amazon checks it, then reviews it). Only after the seller said yes in this chat to what aplus_prepare_publish showed. Needs its confirm_id.",
    inputSchema: { confirm_id: z.string().min(4).max(20).describe("The confirm_id from aplus_prepare_publish.") },
    annotations: live,
  }, async ({ confirm_id }) => {
    const d = ws.mcpAplus;
    if (!d?.confirm || d.confirm.id !== confirm_id.trim()) return fail("That confirm id isn't valid (it may have been used already). Call aplus_prepare_publish again and ask the seller.");
    if (Date.now() - new Date(d.confirm.at).getTime() > CONFIRM_MINUTES * 60_000) return fail("That confirm id expired. Call aplus_prepare_publish again.");
    const account = ws.amazon?.accounts?.find((a) => a.id === d.account);
    if (!account || !datadoeOn()) return fail("This Amazon account isn't connected to Rocco any more. Nothing was changed.");
    if (!canMakeover(ws, account.id, d.sku, plan())) return fail("This listing isn't paid for yet. Call aplus_prepare_publish for the link. Nothing was changed.");
    d.confirm = undefined; // one use only
    await store.saveWorkspace(ws);
    const parts = d.concepts.filter((c) => pic(d)(c.slot)).map((c) => ({ id: d.made[c.slot], slot: c.slot, headline: c.headline ?? "", body: c.body ?? "", section: c.section || undefined }));
    const r = await publishAplus(store, ws, account, d.sku, parts, (fn) => withAmazon(store, ws, { by: "person", who: MCP_WHO }, fn));
    trackServer(ws.id, "aplus_images_published", { ok: r.ok, via: "mcp" });
    if (!r.ok) return fail(`Not put on Amazon: ${r.error ?? "Amazon said no."} Nothing was charged for a page that didn't go up.`);
    useMakeover(ws, account.id, d.sku);
    await store.saveWorkspace(ws);
    return text([`## ✅ A+ page sent to Amazon · ${d.title ?? d.sku}`, `${"replaced" in r && r.replaced ? "It replaces the old A+ page." : "The product had no A+ page before."} Amazon reviews it now (usually within 7 days); then shoppers see it under the listing.`, `To put the old page back: aplus_undo with product "${d.sku}".`, `_Dashboard: ${dash}/products_`].join("\n"));
  });

  server.registerTool("aplus_undo", {
    title: "Put the old A+ page back",
    description: "Puts back the A+ page the product had before Rocco's (Amazon publishes it again). Only when the seller asked to undo.",
    inputSchema: { product: z.string().max(200).describe("SKU, ASIN or title words of the product.") },
    annotations: live,
  }, async ({ product }) => {
    const account = ws.amazon?.accounts?.[0];
    if (!account || !datadoeOn()) return fail(`Amazon isn't connected to Rocco. ${dash}`);
    const p = findProduct(ws, account.id, product);
    const sku = "sku" in p ? p.sku : ws.mcpAplus?.sku;
    if (!sku) return fail("Which product? Give me its SKU.");
    const r = await undoAplus(store, ws, account, sku, (fn) => withAmazon(store, ws, { by: "undo", who: MCP_WHO }, fn));
    return r.ok ? text(`The old A+ page is back on ${r.asin ?? sku} (Amazon publishes it again).`) : fail(r.error ?? "Amazon didn't take it.");
  });

  server.registerTool("aplus_status", {
    title: "Listings left and price",
    description: "How many A+ / listing makeovers the seller has left, and the price of another listing.",
    inputSchema: {},
    annotations: ro,
  }, async () => {
    const st = makeoverState(ws, plan());
    return text(`${plan() ? `Your Rocco plan includes ${st.included} listings; ${st.left} left.` : `Without a Rocco plan: one listing's images are free to preview; each listing put on Amazon is $${MAKEOVER.priceUsd}.`} Bought: ${st.bought}. Used: ${st.used}.`);
  });
}
