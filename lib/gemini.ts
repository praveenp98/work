/**
 * Google Gemini image generation: Nano Banana Pro (gemini-3-pro-image). Server only. Key: GEMINI_API_KEY.
 * REST: POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent, header x-goog-api-key.
 * Request (checked Dec 7 against @google/genai 3.7.0's wire converters and Google's Nano Banana cookbook):
 *   { contents: [{ role: "user", parts: [{ text }, { inlineData: { mimeType, data: <base64> } }, …] }],
 *     generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1", imageSize: "2K" } } }
 * Response: candidates[].content.parts[] — images as { inlineData: { mimeType, data } }; text and thought parts
 * ({ thought: true }) can be mixed in and are skipped. Blocks: promptFeedback.blockReason, or a candidate finishReason
 * other than STOP (SAFETY, IMAGE_SAFETY, PROHIBITED_CONTENT, …) with no image.
 * Synchronous (no polling). Images come back as bytes, so Rocco stores them (lib/image-store.ts) to get a public URL.
 * Price (Dec 6): ~$0.134 per 1K/2K image, ~$0.24 at 4K.
 */
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_MODEL = () => process.env.GEMINI_IMAGE_MODEL || "gemini-3-pro-image";
export const geminiOn = () => !!process.env.GEMINI_API_KEY;

/** Aspect ratios Nano Banana Pro takes. */
export const GEMINI_ASPECTS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"] as const;
export type GeminiAspect = (typeof GEMINI_ASPECTS)[number];
/** Our studio's aspects → the nearest one Gemini takes (7:9 and 9:7 aren't offered). */
export function geminiAspect(a: string): GeminiAspect {
  if ((GEMINI_ASPECTS as readonly string[]).includes(a)) return a as GeminiAspect;
  return a === "7:9" ? "3:4" : a === "9:7" ? "4:3" : "1:1";
}

export interface InputImage { mimeType: string; data: string }
export interface GeminiImage { mimeType: string; data: Buffer }
export interface GeminiResult { ok: boolean; images: GeminiImage[]; error?: string; blocked?: boolean }

/** The request body (pure; tested). The product photo(s) go after the text, as Google's edit examples do. */
export function buildImageRequest(o: { prompt: string; negative?: string; refs: InputImage[]; aspect: string; size?: "1K" | "2K" | "4K" }) {
  const text = [
    o.prompt.trim(),
    "Use the attached photo as the exact product: keep its shape, colours, label and proportions unchanged. Do not add any text, logos, badges or watermarks to the image.",
    o.negative ? `Avoid: ${o.negative.trim()}` : "",
  ].filter(Boolean).join("\n\n").slice(0, 8000);
  return {
    contents: [{ role: "user", parts: [{ text }, ...o.refs.slice(0, 3).map((r) => ({ inlineData: { mimeType: r.mimeType, data: r.data } }))] }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: geminiAspect(o.aspect), imageSize: o.size ?? "2K" } },
  };
}

type Part = { text?: string; thought?: boolean; inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string } };
type Resp = { candidates?: { content?: { parts?: Part[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string; blockReasonMessage?: string }; error?: { message?: string; status?: string } };

/** Response JSON → images (pure; tested). Accepts camelCase and snake_case parts. */
export function parseImageResponse(b: Resp): GeminiResult {
  if (b.error) return { ok: false, images: [], error: `Gemini: ${String(b.error.message ?? b.error.status ?? "error").slice(0, 200)}` };
  if (b.promptFeedback?.blockReason) return { ok: false, blocked: true, images: [], error: "Google's safety filter turned this image down. Try a different idea." };
  const images: GeminiImage[] = [];
  let finish = "";
  for (const c of b.candidates ?? []) {
    finish ||= c.finishReason ?? "";
    for (const p of c.content?.parts ?? []) {
      if (p.thought) continue;
      const d = p.inlineData?.data ?? p.inline_data?.data;
      const mt = p.inlineData?.mimeType ?? p.inline_data?.mime_type ?? "image/png";
      if (d && /^image\//.test(mt)) images.push({ mimeType: mt, data: Buffer.from(d, "base64") });
    }
  }
  if (images.length) return { ok: true, images };
  if (/SAFETY|PROHIBITED|BLOCK|RECITATION/i.test(finish)) return { ok: false, blocked: true, images: [], error: "Google's safety filter turned this image down. Try a different idea." };
  return { ok: false, images: [], error: `Gemini returned no image${finish ? ` (${finish})` : ""}. Try again or change the idea.` };
}

/** Fetch a product photo (Amazon image URL or our stored reference) as base64. */
export async function fetchRef(url: string): Promise<InputImage | null> {
  if (!/^https:\/\//.test(url)) return null;
  const r = await fetch(url, { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  const mimeType = (r.headers.get("content-type") ?? "image/jpeg").split(";")[0].trim();
  if (!/^image\/(jpeg|jpg|png|webp)$/.test(mimeType)) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.byteLength > 7_000_000) return null;
  return { mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType, data: buf.toString("base64") };
}

/** One render. Takes 20–90 s; callers keep maxDuration high. */
export async function generateImage(o: { prompt: string; negative?: string; refs: string[]; aspect: string; size?: "1K" | "2K" | "4K" }): Promise<GeminiResult> {
  const refs = (await Promise.all(o.refs.filter((u) => /^https:\/\//.test(u)).slice(0, 3).map(fetchRef))).filter((x): x is InputImage => !!x);
  if (!refs.length) return { ok: false, images: [], error: "Couldn't load the product photo. Pick another one or upload it." };
  const res = await fetch(`${BASE}/${encodeURIComponent(GEMINI_MODEL())}:generateContent`, {
    method: "POST", cache: "no-store",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY ?? "", "content-type": "application/json" },
    body: JSON.stringify(buildImageRequest({ ...o, refs })),
    signal: AbortSignal.timeout(170_000),
  }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: e instanceof Error ? e.message : "no answer" } }) }) as unknown as Response);
  const body = (await res.json().catch(() => ({}))) as Resp;
  if (!res.ok && !body.error) return { ok: false, images: [], error: `Gemini ${res.status}. Try again in a minute.` };
  return parseImageResponse(body);
}
