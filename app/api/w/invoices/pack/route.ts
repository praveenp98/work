import { hasAccess } from "@/lib/access";
import { buildPack } from "@/lib/invoice-pack";
import { loadInvoiceFile, packInvoices } from "@/lib/invoices";
import { getStore } from "@/lib/store";
import { can } from "@/lib/tier";
import { trackServer } from "@/lib/track-server";
import { loadWorkspace } from "@/lib/workspace";

export const maxDuration = 60;

/**
 * GET /api/w/invoices/pack?t=<token>&account=<id>&asin=<ASIN>: one PDF with a cover page and every invoice from the
 * last 365 days that has a line for this ASIN (lib/invoice-pack.ts). The seller uploads it in Seller Central.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const store = getStore();
  const ws = store && q.get("t") ? await loadWorkspace(store, q.get("t")!) : null;
  if (!ws || !hasAccess(ws) || !can(ws, "invoices")) return new Response("Not found", { status: 404 });
  const account = ws.amazon?.accounts?.find((a) => a.id === q.get("account")) ?? ws.amazon?.accounts?.[0];
  const asin = String(q.get("asin") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!account || !/^[A-Z0-9]{10}$/.test(asin)) return new Response("Not found", { status: 404 });
  const invoices = packInvoices((ws.amazon?.invoices ?? []).filter((i) => i.account === account.id), asin);
  if (!invoices.length) return new Response("No invoices from the last 365 days are matched to this ASIN yet.", { status: 404 });
  const files = new Map<string, { bytes: Uint8Array; type: string }>();
  for (const inv of invoices) { const f = await loadInvoiceFile(inv.file.path); if (f) files.set(inv.file.path, f); }
  const title = ws.amazon?.products?.[account.id]?.items.find((p) => p.asin === asin)?.title ?? "";
  const { pdf, skipped } = await buildPack({ asin, title, invoices, files });
  trackServer(ws.id, "invoice_pack", { invoices: invoices.length, skipped: skipped.length });
  return new Response(new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="invoices-${asin}.pdf"`, "cache-control": "private, no-store", ...(skipped.length ? { "x-rocco-skipped": String(skipped.length) } : {}) } });
}
