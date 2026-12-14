import { aplusImageDocument, aplusPartProblems, cropFor, currentAplusKey, imageDims, importAplusImage, publishAplusDocument, restoreAplus, sizeOf, type AplusPart } from "./aplus-images";
import { canAplus } from "./aplus";
import { brandUrls, readBrandSite } from "./brand-site";
import { newCreative, planCreatives, promptProblems, renderWithGemini, type Concept, type Creative, type CreativeKind } from "./creative";
import { fetchListings } from "./listings";
import { LIMIT_MSG, spend } from "./security";
import { adGroupMap, termsForProduct } from "./term-products";
import type { TermLite } from "./rules/terms";
import type { Store, Workspace } from "./store/types";

/**
 * The image studio's A+ steps, shared by the dashboard (app/api/w/creative/route.ts) and the Rocco connector in Claude
 * (lib/mcp/aplusTools.ts, Dec 14): plan from the live listing (+ the seller's brand page), render one image, publish the
 * images as the product's A+ page, undo. Approval (who said yes) is the caller's: `run` wraps the Amazon write.
 */
type Account = { id: string; name: string; country: string };
type Run = <T>(fn: () => Promise<T>) => Promise<T>;
export type Fail = { ok: false; error: string; status?: number };

export async function planImages(store: Store, ws: Workspace, account: Account, sku: string, kind: CreativeKind, note?: string) {
  if (!(await spend(store, ws, "imagePlans", 1))) return { ok: false, error: LIMIT_MSG.imagePlans, status: 429 } as Fail;
  // Listing, search terms and ad groups in parallel (the listing read is the slow part).
  const [ls, snaps, groups] = await Promise.all([fetchListings(account.id, [sku]), store.listSnapshots(ws.id, { brand: account.name, kind: "sp_search_term", limit: 1 }), adGroupMap(store, ws, account.id)]);
  const l = ls.listings[0];
  if (!l) return { ok: false, error: "Couldn't read this listing from Amazon right now." } as Fail;
  const all = (snaps[0]?.extra?.terms ?? []) as TermLite[];
  // This product's own selling searches only (exact, through its ad groups); none rather than another product's.
  const terms = termsForProduct(all, [sku, l.asin ?? ""], groups).terms;
  // The seller's own brand page, when they pasted its link in the note (lib/brand-site.ts).
  const siteUrl = brandUrls(note)[0];
  const read = siteUrl ? await readBrandSite(siteUrl) : null;
  const concepts = await planCreatives(l, terms, kind, note, read);
  if (!concepts) return { ok: false, error: "Rocco couldn't plan images from this listing. Add a few more bullets and try again." } as Fail;
  const site = siteUrl ? (read ? { url: read.url, sections: read.sections.length, photos: read.images.length } : { url: siteUrl, error: "Rocco couldn't open that page, so the plan uses your listing only." }) : undefined;
  return { ok: true as const, concepts, photos: l.images ?? [], productType: l.productType, asin: l.asin, title: l.title, site };
}

/** Clean a concept that came from a browser or a chat (never trust its lengths or aspect). */
export function cleanConcept(c: Partial<Concept>, kind: CreativeKind, aspects: readonly string[]): Concept {
  const aspect = (aspects.includes(String(c.aspect)) ? c.aspect : "1:1") as Concept["aspect"];
  return { slot: String(c.slot ?? "2").slice(0, 20), title: String(c.title ?? "").slice(0, 60), why: String(c.why ?? "").slice(0, 240), prompt: String(c.prompt ?? "").slice(0, 1500), negative: String(c.negative ?? "").slice(0, 900), aspect, ...(kind === "aplus" ? { headline: String(c.headline ?? "").slice(0, 150), body: String(c.body ?? "").slice(0, 1000), section: String(c.section ?? "").slice(0, 100) } : {}) };
}

/** Render one concept now with Nano Banana Pro (Gemini). The caller checks credits and limits, then saves the record. */
export async function renderNow(ws: Workspace, account: Account, sku: string, kind: CreativeKind, concept: Concept, refs: string[], by: string): Promise<Creative> {
  const rec = newCreative({ account: account.id, sku, kind, by, concept });
  const problem = promptProblems(concept.prompt);
  if (problem) return Object.assign(rec, { status: "failed" as const, error: problem });
  const g = await renderWithGemini(ws.id, concept, refs);
  return Object.assign(rec, { status: g.ok ? ("ready" as const) : ("failed" as const), images: g.images, ...(g.error ? { error: g.error } : {}) });
}

export type PublishPart = { id: string; slot: string; headline: string; body: string; section?: string };

/** The A+ images become this product's A+ page (replaces the live one): import → validate → add → publish. */
export async function publishAplus(store: Store, ws: Workspace, account: Account, sku: string, parts: PublishPart[], run: Run) {
  if (!canAplus(account.country)) return { ok: false, error: "A+ pages from Rocco work in English-language stores for now. Download the images and add them in A+ Content Manager.", status: 400 } as Fail;
  const list = (ws.amazon!.creatives ??= []);
  const want = parts.slice(0, 10).map((p) => ({ ...p, headline: String(p.headline ?? "").slice(0, 150), body: String(p.body ?? "").slice(0, 1000), section: p.section ? String(p.section).slice(0, 100) : undefined, rec: list.find((c) => c.id === p.id && c.account === account.id && c.sku === sku && c.kind === "aplus" && c.images.length > 0) }));
  if (want.some((p) => !p.rec)) return { ok: false, error: "One of the images isn't here any more. Make it again.", status: 400 } as Fail;
  const problem = aplusPartProblems(want);
  if (problem) return { ok: false, error: problem, status: 400 } as Fail;
  if (!(await spend(store, ws, "writes", 1))) return { ok: false, error: LIMIT_MSG.writes, status: 429 } as Fail;
  const l = (await fetchListings(account.id, [sku])).listings[0];
  if (!l?.asin) return { ok: false, error: "Couldn't read this product's ASIN from Amazon, so nothing was changed." } as Fail;
  const asin = l.asin;
  // Each image: its real size → centre crop to the module's shape → DataDoe A+ file.
  const ready: AplusPart[] = [];
  for (const p of want) {
    const url = p.rec!.images[0];
    const bytes = await fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    const dims = bytes ? imageDims(new Uint8Array(bytes)) : null;
    const crop = dims ? cropFor(dims.w, dims.h, sizeOf(p.slot)) : null;
    if (!crop) return { ok: false, error: `The "${p.rec!.concept.title}" image is too small for A+. Make it again.` } as Fail;
    const f = await importAplusImage(account.id, url, `rocco-${sku}-${p.slot}.png`);
    if (!f.ok) return { ok: false, error: f.error ?? "Amazon didn't take one of the images." } as Fail;
    ready.push({ slot: p.slot, headline: p.headline, body: p.body, section: p.section, fileId: f.fileId!, crop, alt: `${l.title ?? sku}: ${p.headline}` });
  }
  const prev = await currentAplusKey(account.id, asin);
  const doc = aplusImageDocument(ready, account.country, `Rocco ${asin} ${new Date().toISOString().slice(0, 10)}`);
  const res = await run(() => publishAplusDocument(account.id, asin, doc, `rocco:${ws.id}:aplus:${sku}:${want.map((p) => p.id.slice(0, 6)).join("")}`));
  if (res.ok) {
    const at = new Date().toISOString();
    for (const p of want) Object.assign(p.rec!, { status: "used", usedUrl: p.rec!.images[0], usedAt: at, aplusKey: res.contentKey, aplusPrev: prev, aplusAsin: asin, aplusUndone: false });
    await store.saveWorkspace(ws);
  }
  return { ok: res.ok, error: res.error, replaced: !!prev, asin, items: want.map((p) => p.rec!) };
}

/** Link the ASIN back to the A+ it had before Rocco's and publish it. */
export async function undoAplus(store: Store, ws: Workspace, account: Account, sku: string, run: Run) {
  const list = ws.amazon?.creatives ?? [];
  const recs = list.filter((c) => c.account === account.id && c.sku === sku && c.kind === "aplus" && c.aplusKey && !c.aplusUndone).sort((x, y) => (y.usedAt ?? "").localeCompare(x.usedAt ?? ""));
  const last = recs[0];
  if (!last) return { ok: false, error: "There's no A+ page from Rocco to undo on this product.", status: 400 } as Fail;
  if (!last.aplusPrev) return { ok: false, error: "This product had no A+ before, so there's nothing to go back to. Remove it in A+ Content Manager if you want it gone." } as Fail;
  const r = await run(() => restoreAplus(account.id, last.aplusAsin!, last.aplusPrev!, `rocco:${ws.id}:aplus-undo:${last.aplusKey}`));
  if (r.ok) { for (const c of recs.filter((x) => x.aplusKey === last.aplusKey)) c.aplusUndone = true; await store.saveWorkspace(ws); }
  return { ok: r.ok, error: r.error, asin: last.aplusAsin };
}
