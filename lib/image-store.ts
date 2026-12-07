import { randomUUID } from "node:crypto";
import { supabaseEnv } from "./store";

/**
 * Public image hosting for the studio: Supabase Storage, bucket "creatives" (public read, created on first use).
 * Gemini returns image bytes; Amazon needs a public https URL to copy into a listing slot, and the seller's browser
 * needs one to show it. Paths are random (unguessable) per workspace. Server only (service key).
 */
export const BUCKET = "creatives";
const ext = (mt: string) => (mt.includes("png") ? "png" : mt.includes("webp") ? "webp" : "jpg");

async function ensureBucket(url: string, key: string) {
  await fetch(`${url}/storage/v1/bucket`, { method: "POST", headers: { Authorization: `Bearer ${key}`, apikey: key, "content-type": "application/json" }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: 20_000_000, allowed_mime_types: ["image/png", "image/jpeg", "image/webp"] }) }).catch(() => null);
}

export const publicUrl = (base: string, path: string) => `${base.replace(/\/$/, "")}/storage/v1/object/public/${BUCKET}/${path}`;

/** Store bytes, return the public URL (null if storage isn't configured or the upload fails). */
export async function storeImage(wsId: string, bytes: Buffer | ArrayBuffer, mimeType: string, folder = "img"): Promise<string | null> {
  const { url, key } = supabaseEnv();
  if (!url || !key) return null;
  const path = `${wsId.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64)}/${folder}/${randomUUID()}.${ext(mimeType)}`;
  const put = () => fetch(`${url}/storage/v1/object/${BUCKET}/${path}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, apikey: key, "content-type": mimeType, "x-upsert": "false", "cache-control": "31536000" }, body: new Blob([bytes instanceof Buffer ? new Uint8Array(bytes) : new Uint8Array(bytes)], { type: mimeType }) }).catch(() => null);
  let r = await put();
  if (r && !r.ok && [400, 404].includes(r.status)) { await ensureBucket(url, key); r = await put(); }
  return r?.ok ? publicUrl(url, path) : null;
}
