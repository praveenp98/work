import { asPerson } from "@/lib/amazon/approve";
import { adGroupMap, termsForProduct } from "@/lib/term-products";
import { NextResponse } from "next/server";
import { refusal } from "@/lib/plan-gate";
import { hasAccess } from "@/lib/access";
import { imageEngine, imageSlotBody, newCreative, planCreatives, promptProblems, renderWithGemini, type Concept, type CreativeKind } from "@/lib/creative";
import { storeImage } from "@/lib/image-store";
import { brandUrls, readBrandSite } from "@/lib/brand-site";
import { aplusImageDocument, aplusPartProblems, cropFor, currentAplusKey, imageDims, importAplusImage, publishAplusDocument, restoreAplus, sizeOf, type AplusPart } from "@/lib/aplus-images";
import { canAplus } from "@/lib/aplus";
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
import type { TermLite } from "@/lib/rules/terms";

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

type Body = { t?: string; account?: string; op?: string; sku?: string; kind?: CreativeKind; note?: string; concept?: Concept; refs?: string[]; id?: string; url?: string; slot?: number; parts?: { id: string; slot: string; headline: string; body: string; section?: string }[] };

export async function POST(req: Request) {
  const multipart = (req.headers.get("content-type") ?? "").startsWith("multipart/");
  const form = multipart ? await req.formData().catch(() => null) : null;
  const b: Body = form ? { t: String(form.get("t") ?? ""), account: String(form.get("account") ?? ""), op: "upload" } : ((await req.json().catch(() => ({}))) as Body);
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Hire Rocco to make listing images." }, { status: 402 });
  { const no = refusal(ws, "images"); if (no) return NextResponse.json(no.body, { status: no.status }); } // Rocco Reseller (lib/plan-gate.ts)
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
  if (b.op === "credits") return NextResponse.json({ ok: true, ...makeoverState(ws), priceUsd: MAKEOVER.priceUsd, buyUrl: buy() });

  if (b.op === "list") return NextResponse.json({ ok: true, items: list.filter((c) => c.account === account.id && (!b.sku || c.sku === b.sku)).slice(-40).reverse() });

  const sku = String(b.sku ?? "").trim();
  const kind: CreativeKind = b.kind === "aplus" ? "aplus" : "listing";

  if (b.op === "plan") {
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    if (!(await spend(store, ws, "imagePlans", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.imagePlans }, { status: 429 });
    // Listing, search terms and ad groups in parallel (the listing read is the slow part).
    const [ls, snaps, groups] = await Promise.all([fetchListings(account.id, [sku]), store.listSnapshots(ws.id, { brand: account.name, kind: "sp_search_term", limit: 1 }), adGroupMap(store, ws, account.id)]);
    const l = ls.listings[0];
    if (!l) return NextResponse.json({ ok: false, error: "Couldn't read this listing from Amazon right now." });
    const all = (snaps[0]?.extra?.terms ?? []) as TermLite[];
    // This product's own selling searches only (exact, through its ad groups); none rather than another product's.
    const terms = termsForProduct(all, [sku, l.asin ?? ""], groups).terms;
    // The seller's own brand page, when they pasted its link in the note (lib/brand-site.ts).
    const siteUrl = brandUrls(b.note)[0];
    const site = siteUrl ? await readBrandSite(siteUrl) : null;
    const concepts = await planCreatives(l, terms, kind, b.note, site);
    if (!concepts) return NextResponse.json({ ok: false, error: "Rocco couldn't plan images from this listing. Add a few more bullets and try again." });
    trackServer(ws.id, "images_planned", { kind, n: concepts.length });
    return NextResponse.json({ ok: true, concepts, photos: l.images ?? [], productType: l.productType, asin: l.asin, ...(siteUrl ? { site: site ? { url: site.url, sections: site.sections.length, photos: site.images.length } : { url: siteUrl, error: "Rocco couldn't open that page, so the plan uses your listing only." } } : {}) });
  }

  if (b.op === "render") {
    const c = b.concept;
    if (!sku || !c) return NextResponse.json({ ok: false, error: "Missing the product or image idea." }, { status: 400 });
    const problem = promptProblems(String(c.prompt ?? ""));
    if (problem) return NextResponse.json({ ok: false, error: problem }, { status: 400 });
    const refs = (b.refs ?? []).filter((u) => /^https:\/\//.test(String(u))).slice(0, 3);
    if (!refs.length) return NextResponse.json({ ok: false, error: "Pick or upload a photo of the product first." }, { status: 400 });
    if (!canMakeover(ws, account.id, sku)) {
      const url = buy(), st = makeoverState(ws);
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
    return NextResponse.json({ ok: rec.status !== "failed", item: rec, error: rec.error, credits: makeoverState(ws) });
  }

  if (b.op === "aplus_publish") {
    if (!canAplus(account.country)) return NextResponse.json({ ok: false, error: "A+ pages from Rocco work in English-language stores for now. Download the images and add them in A+ Content Manager." }, { status: 400 });
    const want = (b.parts ?? []).slice(0, 10).map((p) => ({ ...p, headline: String(p.headline ?? "").slice(0, 150), body: String(p.body ?? "").slice(0, 1000), section: p.section ? String(p.section).slice(0, 100) : undefined, rec: list.find((c) => c.id === p.id && c.account === account.id && c.sku === sku && c.kind === "aplus" && c.images.length > 0) }));
    if (want.some((p) => !p.rec)) return NextResponse.json({ ok: false, error: "One of the images isn't here any more. Make it again." }, { status: 400 });
    const problem = aplusPartProblems(want);
    if (problem) return NextResponse.json({ ok: false, error: problem }, { status: 400 });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const l = (await fetchListings(account.id, [sku])).listings[0];
    if (!l?.asin) return NextResponse.json({ ok: false, error: "Couldn't read this product's ASIN from Amazon, so nothing was changed." });
    const asin = l.asin;
    // Each image: its real size → centre crop to the module's shape → DataDoe A+ file.
    const parts: AplusPart[] = [];
    for (const p of want) {
      const url = p.rec!.images[0];
      const bytes = await fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      const dims = bytes ? imageDims(new Uint8Array(bytes)) : null;
      const crop = dims ? cropFor(dims.w, dims.h, sizeOf(p.slot)) : null;
      if (!crop) return NextResponse.json({ ok: false, error: `The "${p.rec!.concept.title}" image is too small for A+. Make it again.` });
      const f = await importAplusImage(account.id, url, `rocco-${sku}-${p.slot}.png`);
      if (!f.ok) return NextResponse.json({ ok: false, error: f.error });
      parts.push({ slot: p.slot, headline: p.headline, body: p.body, section: p.section, fileId: f.fileId!, crop, alt: `${l.title ?? sku}: ${p.headline}` });
    }
    const prev = await currentAplusKey(account.id, asin);
    const doc = aplusImageDocument(parts, account.country, `Rocco ${asin} ${new Date().toISOString().slice(0, 10)}`);
    const res = await asPerson(store, ws, () => publishAplusDocument(account.id, asin, doc, `rocco:${ws.id}:aplus:${sku}:${want.map((p) => p.id.slice(0, 6)).join("")}`));
    if (res.ok) {
      const at = new Date().toISOString();
      for (const p of want) Object.assign(p.rec!, { status: "used", usedUrl: p.rec!.images[0], usedAt: at, aplusKey: res.contentKey, aplusPrev: prev, aplusAsin: asin, aplusUndone: false });
      await save();
    }
    trackServer(ws.id, "aplus_images_published", { ok: res.ok, replaced: !!prev });
    return NextResponse.json({ ok: res.ok, error: res.error, replaced: !!prev, items: want.map((p) => p.rec) });
  }

  if (b.op === "aplus_undo") {
    const recs = list.filter((c) => c.account === account.id && c.sku === sku && c.kind === "aplus" && c.aplusKey && !c.aplusUndone).sort((x, y) => (y.usedAt ?? "").localeCompare(x.usedAt ?? ""));
    const last = recs[0];
    if (!last) return NextResponse.json({ ok: false, error: "There's no A+ page from Rocco to undo on this product." }, { status: 400 });
    if (!last.aplusPrev) return NextResponse.json({ ok: false, error: "This product had no A+ before, so there's nothing to go back to. Remove it in A+ Content Manager if you want it gone." });
    const r = await asUndo(store, ws, () => restoreAplus(account.id, last.aplusAsin!, last.aplusPrev!, `rocco:${ws.id}:aplus-undo:${last.aplusKey}`));
    if (r.ok) { for (const c of recs.filter((x) => x.aplusKey === last.aplusKey)) c.aplusUndone = true; await save(); }
    return NextResponse.json({ ok: r.ok, error: r.error });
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
