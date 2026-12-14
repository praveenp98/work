import { doeHeaders, findId, runAction, waitForAction, amazonError } from "./datadoe";
import { aplusLocale } from "./aplus";

/**
 * "Put on my A+ page" (Praveen, Dec 8): the studio's A+ images become a real A+ document.
 * Layout (Standard modules, sellers' EBC):
 *   hero      → STANDARD_HEADER_IMAGE_TEXT   image 970×600, headline + text
 *   feature1–3 → STANDARD_THREE_IMAGE_TEXT    three 300×300 images, each with headline + text, one section headline
 *   step1–4    → STANDARD_FOUR_IMAGE_TEXT     four 220×220 images, each with headline + text, one section headline
 *   story     → STANDARD_SINGLE_SIDE_IMAGE   300×300 image left of headline + text
 *   story2    → STANDARD_SINGLE_SIDE_IMAGE   300×300 image right of headline + text
 * Five modules = Amazon's maximum for Basic A+ (Dec 14; was banner + three + one side image).
 * Images carry no text; the words live in A+ text fields (that's what makes it A+, not a listing poster).
 * Each image goes to DataDoe as an APLUS_IMAGES file (sourceUrl import) and is referenced by `fileId`; DataDoe moves
 * it into Amazon's A+ media library. Then VALIDATE → ADD (with the ASIN) → PUBLISH. The tap is the approval, and it
 * replaces the current A+: the previous document's key is kept so Undo can link the ASIN back and publish it again.
 */
export const APLUS_SIZE: Record<string, { w: number; h: number }> = { banner: { w: 970, h: 600 }, feature: { w: 300, h: 300 }, step: { w: 220, h: 220 }, story: { w: 300, h: 300 } };
export const sizeOf = (slot: string) => APLUS_SIZE[slot.startsWith("feature") ? "feature" : slot.startsWith("step") ? "step" : slot.startsWith("story") ? "story" : "banner"];

/** Width and height from PNG, JPEG or WebP bytes (no image library on the server). */
export function imageDims(b: Uint8Array): { w: number; h: number } | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return { w: dv.getUint32(16), h: dv.getUint32(20) };
  if (b.length > 30 && b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    const f = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (f === "VP8X") return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (f === "VP8 ") return { w: dv.getUint16(26, true) & 0x3fff, h: dv.getUint16(28, true) & 0x3fff };
    if (f === "VP8L") { const v = dv.getUint32(21, true); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = dv.getUint16(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: dv.getUint16(i + 5), w: dv.getUint16(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

/** Centre crop of a w×h image to the module's shape. Null when the image is smaller than Amazon's minimum. */
export function cropFor(w: number, h: number, t: { w: number; h: number }) {
  const r = t.w / t.h;
  const cw = Math.min(w, Math.floor(h * r)), ch = Math.min(h, Math.floor(w / r));
  if (cw < t.w || ch < t.h) return null;
  return { size: { width: cw, height: ch }, offset: { x: Math.floor((w - cw) / 2), y: Math.floor((h - ch) / 2) } };
}

export interface AplusPart { slot: string; headline: string; body: string; section?: string; fileId: string; crop: NonNullable<ReturnType<typeof cropFor>>; alt: string }
const txt = (v: string) => ({ value: v.trim() });
const para = (v: string) => ({ textList: [txt(v)] });
const img = (p: AplusPart) => ({ fileId: p.fileId, altText: p.alt.slice(0, 100), imageCropSpecification: p.crop });

/** The A+ document for the studio's images (hero, three features, four steps, two side images; rows only when complete). */
export function aplusImageDocument(parts: AplusPart[], country: string, name: string) {
  const hero = parts.find((p) => p.slot === "banner"), feats = parts.filter((p) => p.slot.startsWith("feature")).slice(0, 3), steps = ["step1", "step2", "step3", "step4"].map((x) => parts.find((p) => p.slot === x)), story = parts.find((p) => p.slot === "story"), story2 = parts.find((p) => p.slot === "story2");
  const modules: Record<string, unknown>[] = [];
  if (hero) modules.push({ contentModuleType: "STANDARD_HEADER_IMAGE_TEXT", standardHeaderImageText: { headline: txt(hero.headline), block: { image: img(hero), ...(hero.body.trim() ? { body: para(hero.body) } : {}) } } });
  if (feats.length === 3) modules.push({ contentModuleType: "STANDARD_THREE_IMAGE_TEXT", standardThreeImageText: { headline: txt(feats[0].section || feats[0].headline), ...Object.fromEntries(feats.map((f, i) => [`block${i + 1}`, { image: img(f), headline: txt(f.headline), body: para(f.body) }])) } });
  if (steps.every(Boolean)) { const st = steps as AplusPart[]; modules.push({ contentModuleType: "STANDARD_FOUR_IMAGE_TEXT", standardFourImageText: { headline: txt(st[0].section || st[0].headline), ...Object.fromEntries(st.map((f, i) => [`block${i + 1}`, { image: img(f), headline: txt(f.headline), body: para(f.body) }])) } }); }
  for (const [p, side] of [[story, "LEFT"], [story2, "RIGHT"]] as const) if (p) modules.push({ contentModuleType: "STANDARD_SINGLE_SIDE_IMAGE", standardSingleSideImage: { imagePositionType: side, block: { image: img(p), headline: txt(p.headline), body: para(p.body) } } });
  return { name: name.slice(0, 100), contentType: "EBC", locale: aplusLocale(country) ?? "en-US", contentModuleList: modules };
}

const BANNED = /\b(free shipping|money[- ]back|guarantee[ds]?|warrant(y|ies)|best[- ]?seller|#\s?1|top[- ]rated|sale|discount|% off|cheapest|limited time|buy now|cure[sd]?|fda[- ]approved|5[- ]star|reviews?)\b|https?:\/\/|www\.|\$\s?\d/i;
/** Problems Amazon would reject, checked before anything is sent (Rocco's copy and the seller's edits). */
export function aplusPartProblems(parts: Pick<AplusPart, "slot" | "headline" | "body" | "section">[]): string | null {
  if (!parts.some((p) => p.slot === "banner")) return "Make the banner image first.";
  if (parts.filter((p) => p.slot.startsWith("feature")).length < 3) return "Make all three feature images first.";
  const steps = parts.filter((p) => p.slot.startsWith("step")).length;
  if (steps > 0 && steps < 4) return "The four-step row needs all four images (or none).";
  for (const p of parts) {
    for (const t of [p.headline, p.body, p.section ?? ""]) { const m = t.match(BANNED); if (m) return `A+ text can't include "${m[0]}" (prices, guarantees, reviews, "best seller", health claims or links).`; }
    if (!p.headline.trim() || p.headline.length > 150) return `Give "${p.slot}" a headline of 1–150 characters.`;
    if (p.body.length > 1000) return `The text under "${p.slot}" is too long (1,000 characters max).`;
    if (p.slot !== "banner" && !p.body.trim()) return `Add a line of text under "${p.slot}".`;
  }
  return null;
}

/** Send one image to DataDoe as an A+ file (DataDoe fetches the URL) and wait until it's ready. */
export async function importAplusImage(accountId: string, url: string, name: string): Promise<{ ok: boolean; fileId?: string; error?: string }> {
  const base = (process.env.DATADOE_API_URL || "https://api.datadoe.com/api/v1").replace(/\/$/, "");
  const type = /\.jpe?g(\?|$)/i.test(url) ? "JPG" : "PNG";
  const r = await fetch(`${base}/files`, { method: "POST", headers: doeHeaders(), body: JSON.stringify({ name: name.replace(/[^\w.-]+/g, "-").slice(0, 80), group: "APLUS_IMAGES", type, sellerOrVendorId: accountId, sourceUrl: url, ttlHours: 24 }), cache: "no-store" }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as { file?: { id?: string; status?: string }; id?: string; message?: unknown } | null;
  const id = j?.file?.id ?? j?.id;
  if (!r?.ok || !id) return { ok: false, error: `DataDoe didn't take the image${j?.message ? `: ${String(j.message).slice(0, 160)}` : "."}` };
  for (let i = 0; i < 20; i++) {
    const f = (await fetch(`${base}/files/${id}`, { headers: doeHeaders(false), cache: "no-store" }).then((x) => x.json()).catch(() => null)) as { status?: string } | null;
    if (f?.status === "UPLOADED") return { ok: true, fileId: id };
    if (f?.status === "EXPIRED" || f?.status === "FAILED") break;
    await new Promise((res) => setTimeout(res, 1500));
  }
  return { ok: false, error: "DataDoe couldn't fetch the image in time. Try again." };
}

/** The A+ document live on this ASIN now (its reference key), if any. */
export async function currentAplusKey(accountId: string, asin: string): Promise<string | null> {
  const r = await runAction(accountId, "AMAZON_APLUS_CONTENT_PUBLISH_RECORDS_FIND", { asins: [asin] }, { idempotencyKey: `rocco:${accountId}:aplusrec:${asin}:${Date.now()}` });
  if (!r.ok || !r.id) return null;
  const d = await waitForAction(r.id, 12);
  return (d && findId(d.result, "contentReferenceKey")) || null;
}

/** Validate → create with the ASIN → publish. Amazon reviews it (usually within 7 days); the current A+ stays until then. */
export async function publishAplusDocument(accountId: string, asin: string, doc: ReturnType<typeof aplusImageDocument>, key: string): Promise<{ ok: boolean; contentKey?: string; error?: string }> {
  const v = await runAction(accountId, "AMAZON_APLUS_CONTENT_VALIDATE", { items: [{ contentDocument: doc, asins: [asin] }] }, { idempotencyKey: `${key}:validate` });
  if (!v.ok || !v.id) return { ok: false, error: v.error ?? "Amazon's check didn't run." };
  const vd = await waitForAction(v.id, 20);
  if (!vd) return { ok: false, error: "Amazon's check didn't answer in time. Nothing was changed. Try again." };
  if (/FAIL|ERROR|REJECT|INVALID/i.test(vd.status) || /"(errors|error)":\s*\[\s*\{/.test(JSON.stringify(vd.result ?? ""))) return { ok: false, error: `Amazon's check found a problem, so nothing was changed: ${amazonError(vd).slice(0, 240) || JSON.stringify(vd.result).slice(0, 240)}` };
  const add = await runAction(accountId, "AMAZON_APLUS_CONTENT_ADD", { documents: [{ contentDocument: doc, asins: [asin] }] }, { idempotencyKey: `${key}:add` });
  if (!add.ok || !add.id) return { ok: false, error: add.error ?? "Amazon didn't create the A+ page." };
  const ad = await waitForAction(add.id, 30);
  const contentKey = ad ? findId(ad.result, "contentReferenceKey") : undefined;
  if (!contentKey) return { ok: false, error: ad ? `Amazon didn't create the A+ page: ${amazonError(ad)}` : "Amazon is still creating it. Check again in a few minutes." };
  const pub = await runAction(accountId, "AMAZON_APLUS_CONTENT_PUBLISH", { contentReferenceKeys: [contentKey] }, { idempotencyKey: `${key}:publish` });
  if (!pub.ok) return { ok: false, contentKey, error: pub.error ?? "Created, but Amazon didn't take the submit. Try again." };
  return { ok: true, contentKey };
}

/** Undo: link the ASIN back to the A+ it had before and publish that again. */
export async function restoreAplus(accountId: string, asin: string, previousKey: string, key: string): Promise<{ ok: boolean; error?: string }> {
  const a = await runAction(accountId, "AMAZON_APLUS_CONTENT_ASINS_UPDATE", { items: [{ contentReferenceKey: previousKey, asins: [asin] }] }, { idempotencyKey: `${key}:undo-asins` });
  if (!a.ok) return { ok: false, error: a.error };
  const p = await runAction(accountId, "AMAZON_APLUS_CONTENT_PUBLISH", { contentReferenceKeys: [previousKey] }, { idempotencyKey: `${key}:undo-publish` });
  return p.ok ? { ok: true } : { ok: false, error: p.error };
}
