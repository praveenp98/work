import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";

/**
 * GET /api/w/creative/file?t=<token>&id=<creative id>&i=<image index>
 * Serves one made image as a real download (Content-Disposition: attachment). A plain link to the storage URL
 * opens a new tab, because browsers ignore `download` on another site's file. Only images Rocco made for this
 * workspace can be fetched (the URL comes from the record, never from the request).
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const store = getStore();
  const ws = store && q.get("t") ? await loadWorkspace(store, q.get("t")!) : null;
  if (!ws) return new Response("Not found", { status: 404 });
  const rec = (ws.amazon?.creatives ?? []).find((c) => c.id === q.get("id"));
  const url = rec?.images[Math.max(0, Number(q.get("i") ?? 0) | 0)];
  if (!rec || !url || !/^https:\/\//.test(url)) return new Response("Not found", { status: 404 });
  const r = await fetch(url, { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return new Response("That image isn't available any more.", { status: 410 });
  const type = r.headers.get("content-type") ?? "image/png";
  const ext = type.includes("jpeg") ? "jpg" : type.includes("webp") ? "webp" : "png";
  const name = `${rec.sku}-${rec.kind === "aplus" ? "aplus" : "image"}-${String(rec.concept.slot).replace(/[^\w-]/g, "")}-${rec.concept.title.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40)}.${ext}`;
  return new Response(r.body, { headers: { "content-type": type, "content-disposition": `attachment; filename="${name}"`, "cache-control": "private, no-store" } });
}
