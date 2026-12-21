import { createHash } from "node:crypto";
import { writeListingCopy } from "@/lib/listing-copy";
import { reviewPath, upsertReview, type Review } from "@/lib/review";
import { asPerson } from "@/lib/amazon/approve";
import { NextResponse } from "next/server";
import { refusal } from "@/lib/plan-gate";
import { hasAccess } from "@/lib/access";
import { imageEngine, imageSlotBody, newCreative, promptProblems, renderWithGemini, type Concept, type CreativeKind } from "@/lib/creative";
import { storeImage } from "@/lib/image-store";
import { planImages, publishAplus, undoAplus } from "@/lib/aplus-flow";
import { asinFromLink, isLinkSku, manualListing, readAmazonPage } from "@/lib/amazon-page";
import { brandUrls, readBrandSite } from "@/lib/brand-site";
import { planCreatives } from "@/lib/creative";
import { asUndo } from "@/lib/amazon/approve";
import { canMakeover, makeoverState, MAKEOVER, useMakeover } from "@/lib/makeover";
import { makeoverUrl } from "@/lib/payments";
import { SITE } from "@/lib/site";
import { datadoeOn } from "@/lib/datadoe";
import { imageStatus, submitImage, uploadReference, ASPECTS, type Aspect } from "@/lib/higgsfield";
import { allow } from "@/lib/human";
import { fetchListings, verifiedWrite } from "@/lib/listings";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { approvedBy } from "@/lib/team";
import { trackServer } from "@/lib/track-server";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Image studio (lib/creative.ts + lib/higgsfield.ts), per product:
 *  { op: "plan", sku, kind, note? }                         Opus plans 4–6 images from the listing → concepts + current photos
 *  { op: "render", sku, kind, concept, refs[] }             Nano Banana Pro (Gemini) renders one concept from the product
 *                                                           photo(s) and Rocco stores it; Higgsfield only without GEMINI_API_KEY.
 *                                                           Counts one listing makeover per product (lib/makeover.ts).
 *  { op: "credits" }                                        makeovers used / left + the $19 buy link
 *  { op: "status", id }                                     poll a render
 *  { op: "use", id, url, slot }                             put the image into listing slot 2–8 (Amazon checks it first)
 *  { op: "list", sku? }                                     recent images
 *  { op: "aplus_publish", sku, parts[] }                   the A+ images become this product's A+ page (replaces the live one;
 *                                                           lib/aplus-images.ts): import → validate → add → publish
 *  { op: "aplus_undo", sku }                                link the ASIN back to the A+ it had before and publish it
 * Multipart POST with `file` (+ t, account) uploads a reference photo → { url }.
 */
export const maxDuration = 300;

type Body = { name?: string; searchTerms?: string; what?: string; photos?: string[]; link?: string; title?: string; bullets?: string; t?: string; account?: string; op?: string; sku?: string; kind?: CreativeKind; note?: string; concept?: Concept; refs?: string[]; id?: string; url?: string; slot?: number; parts?: { id: string; slot: string; headline: string; body: string; section?: string }[] };

export async function POST(req: Request) {
  const multipart = (req.headers.get("content-type") ?? "").startsWith("multipart/");
  const form = multipart ? await req.formData().catch(() => null) : null;
  const b: Body = form ? { t: String(form.get("t") ?? ""), account: String(form.get("account") ?? ""), op: "upload" } : ((await req.json().catch(() => ({}))) as Body);
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  // A team with no plan but a bought launch kit / makeover (lib/billing.ts) may make the images for those products:
  // plan + render + copy + review link + download. Putting anything on Amazon (use, A+ publish/undo) stays plan-only.
  const plan = hasAccess(ws);
  const kitOnly = !plan && (ws.makeovers?.paid?.length ?? 0) > 0;
  if (!plan && !kitOnly) return NextResponse.json({ ok: false, error: "Hire Rocco or buy a launch kit to make listing images." }, { status: 402 });
  if (kitOnly && (b.op === "use" || b.op === "aplus_publish" || b.op === "aplus_undo")) return NextResponse.json({ ok: false, error: "Putting it on Amazon needs a Rocco plan (Rocco Listings or Hire Rocco). Download the images and copy, or upgrade.", upgrade: true }, { status: 402 });
  if (plan) { const no = refusal(ws, "images"); if (no) return NextResponse.json(no.body, { status: no.status }); } // Rocco Reseller / Logs (lib/plan-gate.ts)
  const engine = imageEngine();
  if (!engine) return NextResponse.json({ ok: false, error: "Image making isn't switched on yet." }, { status: 503 });
  const account = ws.amazon?.accounts?.find((a) => a.id === b.account) ?? ws.amazon?.accounts?.[0];
  if (!account || !datadoeOn()) return NextResponse.json({ ok: false, error: "Connect an Amazon account first." }, { status: 400 });
  if (!allow(`creative:${ws.id}`, 80, 10 * 60_000)) return NextResponse.json({ ok: false, error: "That's a lot of requests. Give it a minute." }, { status: 429 });
  const list = (ws.amazon!.creatives ??= []);
  const save = () => store.saveWorkspace(ws);
  const by = (await approvedBy(ws)).replace(" · approved by ", "") || "the owner";

  if (b.op === "upload") {
    const f = form?.get("file");
    if (!(f instanceof File)) return NextResponse.json({ ok: false, error: "Choose a photo." }, { status: 400 });
    const bytes = await f.arrayBuffer();
    const okType = /^image\/(jpeg|jpg|png|webp)$/.test(f.type) && bytes.byteLength <= 8_000_000;
    const url = engine === "gemini" ? (okType ? await storeImage(ws.id, bytes, f.type, "ref") : null) : await uploadReference(bytes, f.type);
    return url ? NextResponse.json({ ok: true, url }) : NextResponse.json({ ok: false, error: "Use a JPG, PNG or WebP under 8 MB." }, { status: 400 });
  }

  const buy = () => makeoverUrl(ws.id, `${SITE.url}/w/${b.t}/products`);
  if (b.op === "credits") return NextResponse.json({ ok: true, ...makeoverState(ws, plan), priceUsd: MAKEOVER.priceUsd, buyUrl: buy() });

  if (b.op === "list") return NextResponse.json({ ok: true, items: list.filter((c) => c.account === account.id && (!b.sku || c.sku === b.sku)).slice(-40).reverse() });

  const sku = String(b.sku ?? "").trim();
  const kind: CreativeKind = b.kind === "aplus" ? "aplus" : "listing";

  // Any Amazon product link (Dec 16): images for a product outside the connected account, e.g. a new brand's demo.
  // Preview only: the record's sku is "link-<ASIN>", so "use" and "aplus_publish" refuse it below.
  if (b.op === "share" || b.op === "review_get") {
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    const asReview = (r: Review) => ({ key: r.key, url: `${SITE.url}${reviewPath(ws.id, r.key)}`, comments: r.comments, items: r.items });
    if (b.op === "review_get") {
      const r = ws.reviews?.find((x) => x.account === account.id && x.sku === sku);
      return NextResponse.json({ ok: true, review: r ? asReview(r) : null });
    }
    const r = upsertReview(ws, { account: account.id, sku, name: String(b.name ?? ""), title: String(b.title ?? ""), bullets: String(b.bullets ?? ""), searchTerms: String(b.searchTerms ?? "") });
    if (!r.items.length && !r.copy.title) return NextResponse.json({ ok: false, error: "Make an image or write the title first." }, { status: 400 });
    await store.saveWorkspace(ws);
    trackServer(ws.id, "review_shared", { items: r.items.length });
    return NextResponse.json({ ok: true, review: asReview(r) });
  }

  if (b.op === "write_copy") {
    // Fresh sellers don't know what to write (Dec 16): titles, bullets and search terms from a few words + photos.
    if (!(await spend(store, ws, "imagePlans", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.imagePlans }, { status: 429 });
    const photos = (Array.isArray(b.photos) ? b.photos : []).map(String).filter((u: string) => /^https:\/\//.test(u)).slice(0, 3);
    const what = String(b.what ?? "").slice(0, 600).trim();
    if (!what && !photos.length) return NextResponse.json({ ok: false, error: "Add a photo or say in a few words what the product is." }, { status: 400 });
    const copy = await writeListingCopy({ what, photos, link: String(b.link ?? "") || undefined, title: String(b.title ?? "").slice(0, 300) || undefined, bullets: String(b.bullets ?? "").slice(0, 3000) || undefined });
    if (!copy) return NextResponse.json({ ok: false, error: "Rocco couldn't write this one. Add a clearer photo or a few more words and try again." });
    trackServer(ws.id, "listing_copy_written", { titles: copy.titles.length, bullets: copy.bullets.length });
    return NextResponse.json({ ok: true, copy });
  }

  if (b.op === "link_plan") {
    const typedTitle = String(b.title ?? "").trim();
    // A product with no Amazon page yet (fresh seller): no link, a typed or Rocco-written title. Stays a preview.
    const a = asinFromLink(String(b.link ?? "")) ?? (!String(b.link ?? "").trim() && typedTitle ? { asin: `NEW${createHash("sha1").update(typedTitle).digest("hex").slice(0, 7).toUpperCase()}`, url: "" } : null);
    if (!a) return NextResponse.json({ ok: false, error: "Paste a full Amazon product link (amazon.com/…/dp/B0…) or the ASIN." }, { status: 400 });
    if (!(await spend(store, ws, "imagePlans", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.imagePlans }, { status: 429 });
    const typed = String(b.title ?? "").trim();
    const read = typed ? null : await readAmazonPage(a.url);
    if (read && !read.ok) return NextResponse.json({ ok: false, needManual: true, asin: a.asin, error: read.error });
    const l = read?.ok ? read.listing : manualListing(a.asin, typed, String(b.bullets ?? ""));
    if (!l.title) return NextResponse.json({ ok: false, needManual: true, asin: a.asin, error: "Paste at least the product title." }, { status: 400 });
    const siteUrl = brandUrls(b.note)[0];
    const site = siteUrl ? await readBrandSite(siteUrl) : null;
    const concepts = await planCreatives(l, [], kind, b.note, site);
    if (!concepts) return NextResponse.json({ ok: false, error: "Rocco couldn't plan images for this product. Paste a few more bullets and try again." });
    trackServer(ws.id, "images_planned", { kind, n: concepts.length, via: "link" });
    return NextResponse.json({ ok: true, sku: l.sku, asin: a.asin, title: l.title, concepts, photos: l.images ?? [], ...(siteUrl ? { site: site ? { url: site.url, sections: site.sections.length, photos: site.images.length } : { url: siteUrl, error: "Rocco couldn't open that page, so the plan uses the product page only." } } : {}) });
  }

  if ((b.op === "use" || b.op === "aplus_publish" || b.op === "aplus_undo") && isLinkSku(String(b.sku ?? list.find((c) => c.id === b.id)?.sku ?? ""))) {
    return NextResponse.json({ ok: false, error: "Images from a pasted link are a preview: download them, or connect that brand's Amazon account to Rocco to put them live." }, { status: 400 });
  }

  if (b.op === "plan") {
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    const r = await planImages(store, ws, account, sku, kind, b.note);
    if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: r.status ?? 200 });
    trackServer(ws.id, "images_planned", { kind, n: r.concepts.length });
    return NextResponse.json({ ok: true, concepts: r.concepts, photos: r.photos, productType: r.productType, asin: r.asin, ...(r.site ? { site: r.site } : {}) });
  }

  if (b.op === "render") {
    const c = b.concept;
    if (!sku || !c) return NextResponse.json({ ok: false, error: "Missing the product or image idea." }, { status: 400 });
    const problem = promptProblems(String(c.prompt ?? ""));
    if (problem) return NextResponse.json({ ok: false, error: problem }, { status: 400 });
    const refs = (b.refs ?? []).filter((u) => /^https:\/\//.test(String(u))).slice(0, 3);
    if (!refs.length) return NextResponse.json({ ok: false, error: "Pick or upload a photo of the product first." }, { status: 400 });
    if (!canMakeover(ws, account.id, sku, plan)) {
      const url = buy(), st = makeoverState(ws, plan);
      return NextResponse.json({ ok: false, makeover: true, buyUrl: url, ...st, error: url ? `You've used all ${st.total} listing makeovers. Another listing is $${MAKEOVER.priceUsd}.` : `You've used all ${st.total} listing makeovers. Buying more is coming soon.` }, { status: 402 });
    }
    if (!(await spend(store, ws, "images", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.images }, { status: 429 });
    const aspect = (ASPECTS as readonly string[]).includes(String(c.aspect)) ? (c.aspect as Aspect) : "1:1";
    const concept: Concept = { slot: String(c.slot ?? "2").slice(0, 20), title: String(c.title ?? "").slice(0, 60), why: String(c.why ?? "").slice(0, 240), prompt: String(c.prompt).slice(0, 1500), negative: String(c.negative ?? "").slice(0, 900), aspect, ...(kind === "aplus" ? { headline: String(c.headline ?? "").slice(0, 150), body: String(c.body ?? "").slice(0, 1000), section: String(c.section ?? "").slice(0, 100) } : {}) };
    const rec = newCreative({ account: account.id, sku, kind, by, concept });
    if (engine === "gemini") {
      const g = await renderWithGemini(ws.id, concept, refs);
      Object.assign(rec, { status: g.ok ? "ready" : "failed", images: g.images, ...(g.error ? { error: g.error } : {}) });
    } else {
      const r = await submitImage({ prompt: concept.prompt, negative: concept.negative, refs, aspect, key: `rocco-${rec.id}` });
      Object.assign(rec, { requestId: r.requestId, status: r.status === "failed" || r.status === "nsfw" ? "failed" : r.images.length ? "ready" : "rendering", images: r.images, ...(r.error ? { error: r.error } : {}) });
    }
    // A makeover is counted only once something was actually made for this product.
    if (rec.status !== "failed") useMakeover(ws, account.id, sku);
    list.push(rec); ws.amazon!.creatives = list.slice(-200); await save();
    trackServer(ws.id, "image_render", { kind, ok: rec.status !== "failed", engine });
    return NextResponse.json({ ok: rec.status !== "failed", item: rec, error: rec.error, credits: makeoverState(ws, plan) });
  }

  if (b.op === "aplus_publish") {
    const r = await publishAplus(store, ws, account, sku, b.parts ?? [], (fn) => asPerson(store, ws, fn));
    if (!("items" in r)) return NextResponse.json({ ok: false, error: r.error }, { status: r.status ?? 200 });
    trackServer(ws.id, "aplus_images_published", { ok: r.ok, replaced: r.replaced });
    return NextResponse.json({ ok: r.ok, error: r.error, replaced: r.replaced, items: r.items });
  }

  if (b.op === "aplus_undo") {
    const r = await undoAplus(store, ws, account, sku, (fn) => asUndo(store, ws, fn));
    return NextResponse.json({ ok: r.ok, error: r.error }, { status: ("status" in r && r.status) || 200 });
  }

  const rec = list.find((c) => c.id === b.id && c.account === account.id);
  if (!rec) return NextResponse.json({ ok: false, error: "That image isn't here any more." }, { status: 404 });

  if (b.op === "status") {
    if (rec.status === "rendering" && rec.requestId) {
      const r = await imageStatus(rec.requestId);
      if (r.status === "completed") Object.assign(rec, { status: "ready", images: r.images });
      else if (r.status === "failed" || r.status === "nsfw" || r.status === "canceled") Object.assign(rec, { status: "failed", error: r.error ?? "Generation failed." });
      if (rec.status !== "rendering") await save();
    }
    return NextResponse.json({ ok: true, item: rec });
  }

  if (b.op === "use") {
    const url = String(b.url ?? "");
    const slot = Math.round(Number(b.slot));
    if (rec.kind !== "listing") return NextResponse.json({ ok: false, error: "A+ images go in through A+ Content Manager: download it and add it there." }, { status: 400 });
    if (!rec.images.includes(url) || !(slot >= 2 && slot <= 8)) return NextResponse.json({ ok: false, error: "Pick one of the images and a slot from 2 to 8." }, { status: 400 });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const l = (await fetchListings(account.id, [rec.sku])).listings[0];
    if (!l?.productType) return NextResponse.json({ ok: false, error: "Couldn't read this listing's product type from Amazon, so nothing was changed." });
    const pt = l.productType;
    const res = await asPerson(store, ws, () => verifiedWrite(account.id, imageSlotBody(rec.sku, pt, account.country, slot, url), `rocco:${ws.id}:img:${rec.id}:${slot}`));
    if (res.ok) { Object.assign(rec, { status: "used", usedSlot: slot, usedUrl: url, usedAt: new Date().toISOString() }); await save(); }
    trackServer(ws.id, "image_used", { ok: res.ok });
    return NextResponse.json({ ok: res.ok, item: rec, warnings: res.warnings, error: res.error, previous: l.images?.[slot - 1] ?? null });
  }

  return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 });
}
