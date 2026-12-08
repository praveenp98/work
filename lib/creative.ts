import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { brainOn } from "./brain";
import { ASPECTS, higgsfieldOn, type Aspect } from "./higgsfield";
import { generateImage, geminiOn } from "./gemini";
import { storeImage } from "./image-store";
import { MARKETPLACE } from "./restock";
import { CREATIVE_SYSTEM, CREATIVE_VERSION } from "./prompts/creative";
import type { Listing } from "./listings";
import type { TermLite } from "./rules/terms";

/**
 * Listing and A+ images on demand: Claude Opus plans each image from the listing (lib/prompts/creative.ts), Nano Banana
 * Pro renders it from the seller's real product photo (lib/gemini.ts, Dec 7; Higgsfield (lib/higgsfield.ts) only when no
 * GEMINI_API_KEY is set), Rocco stores it (lib/image-store.ts), the seller picks, and Rocco puts a listing image
 * into its slot through DataDoe (other_product_image_locator_N, Amazon checks it first). A+ images are downloaded and
 * added in A+ Content Manager. Pure helpers tested in lib/creative.test.ts.
 */
export type CreativeKind = "listing" | "aplus";
/** The five images of one A+ page, in page order (lib/aplus-images.ts maps them to Standard modules). */
export const APLUS_SLOTS = ["banner", "feature1", "feature2", "feature3", "story"] as const;
export interface Concept { slot: string; title: string; why: string; prompt: string; negative: string; aspect: Aspect; /** A+ only: the words that sit in Amazon's A+ text fields with this image. */ headline?: string; body?: string; section?: string }
export interface Creative {
  id: string; at: string; by: string; account: string; sku: string; asin?: string; kind: CreativeKind;
  concept: Concept; requestId?: string; status: "rendering" | "ready" | "failed" | "used";
  images: string[]; error?: string; usedSlot?: number; usedUrl?: string; usedAt?: string; expiresAt?: string;
  /** A+ page this image went into (contentReferenceKey), the A+ that was live before (for Undo), and the ASIN. */
  aplusKey?: string; aplusPrev?: string | null; aplusAsin?: string; aplusUndone?: boolean;
}

const ConceptSchema = z.object({ slot: z.string(), title: z.string(), why: z.string(), prompt: z.string(), negative: z.string(), aspect: z.string(), headline: z.string(), body: z.string(), section: z.string() });
const Plan = z.object({ concepts: z.array(ConceptSchema) });

/** Things no image prompt may ask for (Amazon image policy). Checked on every prompt, including seller edits. */
export const BANNED_IMAGE = /\b(amazon('s)? choice|best ?seller|#1|number one|prime badge|5[- ]?stars?|star rating|reviews?|free shipping|\$\s?\d|price|discount|sale\b|watermark|qr code|logo of|nike|apple|disney|marvel)\b/i;

export function promptProblems(p: string): string | null {
  if (p.trim().length < 20) return "Describe the image in a sentence or two.";
  if (p.length > 3000) return "That description is too long.";
  const m = p.match(BANNED_IMAGE);
  return m ? `Amazon doesn't allow "${m[0]}" in product images.` : null;
}

/** Clean what the model returned: valid aspect, safe prompt, sane slot. */
export function cleanConcepts(raw: z.infer<typeof Plan>["concepts"], kind: CreativeKind): Concept[] {
  const out: Concept[] = [];
  for (const c of raw) {
    const prompt = c.prompt.replace(BANNED_IMAGE, "").replace(/\s+/g, " ").trim().slice(0, 1500);
    if (prompt.length < 20) continue;
    if (kind === "listing") {
      const slot = String(Math.min(8, Math.max(2, parseInt(c.slot, 10) || out.length + 2)));
      out.push({ slot, title: c.title.slice(0, 60), why: c.why.slice(0, 240), prompt, negative: `${c.negative.slice(0, 600)}, altered product, extra logos, misspelled text, watermark, badges, distorted label`.slice(0, 900), aspect: "1:1" });
      continue;
    }
    // A+: the five slots of one A+ page; images carry no text (the words go in A+ text fields).
    const slot = APLUS_SLOTS.find((x) => x === c.slot.trim().toLowerCase()) ?? APLUS_SLOTS.find((x) => !out.some((o) => o.slot === x));
    if (!slot || out.some((o) => o.slot === slot)) continue;
    out.push({ slot, title: c.title.slice(0, 60), why: c.why.slice(0, 240), prompt: `${prompt} No text, words, letters or numbers anywhere in the image.`.slice(0, 1500), negative: `${c.negative.slice(0, 600)}, any text, words, letters, numbers, captions, labels, altered product, extra logos, watermark, badges`.slice(0, 900), aspect: slot === "banner" ? "16:9" : "1:1", headline: c.headline.trim().slice(0, 80) || c.title.slice(0, 60), body: c.body.trim().slice(0, 250), ...(slot === "feature1" ? { section: c.section.trim().slice(0, 60) } : {}) });
  }
  if (kind === "aplus") return APLUS_SLOTS.map((x) => out.find((o) => o.slot === x)).filter((o): o is Concept => !!o);
  return out.slice(0, 6);
}

let client: Anthropic | null = null;
/** Opus plans 4–6 images for this listing. Null when the brain is off or the answer can't be used. */
export async function planCreatives(l: Listing, terms: TermLite[], kind: CreativeKind, note?: string): Promise<Concept[] | null> {
  if (!brainOn()) return null;
  const selling = terms.filter((t) => t.o > 0).sort((a, b) => b.sa - a.sa).slice(0, 10).map((t) => t.t);
  const input = [`Kind: ${kind}`, `Title: ${l.title}`, `Bullets:\n${l.bullets.map((b) => `- ${b}`).join("\n")}`, l.description ? `Description: ${l.description.slice(0, 1500)}` : "", `Searches that sell: ${selling.join("; ") || "(none yet)"}`, note ? `Seller's note: ${note.slice(0, 400)}` : ""].filter(Boolean).join("\n\n");
  try {
    const res = await (client ??= new Anthropic()).beta.messages.parse({
      model: "claude-opus-5-5", max_tokens: 6000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Plan) }, // briefs, not deep reasoning: low keeps the wait short (Praveen, Dec 8)
      system: [{ type: "text", text: CREATIVE_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: input }],
    });
    console.info(`[ai] ${CREATIVE_VERSION} in=${res.usage?.input_tokens ?? 0} out=${res.usage?.output_tokens ?? 0}`);
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    const c = cleanConcepts(res.parsed_output.concepts, kind);
    return c.length ? c : null;
  } catch (e) {
    console.warn(`[${CREATIVE_VERSION}] failed`, e instanceof Error ? e.message : e);
    return null;
  }
}

/** The DataDoe change that puts an image into listing slot 2–8 (Amazon's other_product_image_locator_1..7). */
export function imageSlotBody(sku: string, productType: string, country: string, slot: number, url: string) {
  const n = Math.min(8, Math.max(2, Math.round(slot))) - 1;
  const marketplace_id = MARKETPLACE[country.toUpperCase()];
  return { type: "AMAZON_LISTINGS_DETAILS_UPDATE" as const, details: { changes: [{ sku, productType, change: { parameterName: `other_product_image_locator_${n}`, operation: "REPLACE", value: [{ media_location: url, ...(marketplace_id ? { marketplace_id } : {}) }] } }] } };
}

export function newCreative(o: Omit<Creative, "id" | "at" | "status" | "images">): Creative {
  return { ...o, id: randomUUID(), at: new Date().toISOString(), status: "rendering", images: [], expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString() };
}

/** Which renderer is on: Gemini (Nano Banana Pro) first, Higgsfield as the fallback. */
export const imageEngine = (): "gemini" | "higgsfield" | null => (geminiOn() ? "gemini" : higgsfieldOn() ? "higgsfield" : null);

/**
 * Render one concept now with Gemini and store the results. Returns the public URLs (Higgsfield stays async and is
 * handled by the route's submit/status path).
 */
export async function renderWithGemini(wsId: string, c: Pick<Concept, "prompt" | "negative" | "aspect">, refs: string[]): Promise<{ ok: boolean; images: string[]; error?: string }> {
  const r = await generateImage({ prompt: c.prompt, negative: c.negative, refs, aspect: c.aspect, size: "2K" });
  if (!r.ok) return { ok: false, images: [], error: r.error };
  const urls = (await Promise.all(r.images.slice(0, 4).map((im) => storeImage(wsId, im.data, im.mimeType)))).filter((u): u is string => !!u);
  return urls.length ? { ok: true, images: urls } : { ok: false, images: [], error: "The image was made but couldn't be saved. Try again." };
}

export { listingImages } from "./listings";
