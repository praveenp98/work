import { hasAccess } from "@/lib/access";
import { loadInvoiceFile } from "@/lib/invoices";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";

/** GET /api/w/invoices/file?t=<token>&id=<invoice id>: the original invoice, only to the workspace that uploaded it. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const store = getStore();
  const ws = store && q.get("t") ? await loadWorkspace(store, q.get("t")!) : null;
  if (!ws || !hasAccess(ws)) return new Response("Not found", { status: 404 });
  const inv = (ws.amazon?.invoices ?? []).find((i) => i.id === q.get("id"));
  const f = inv ? await loadInvoiceFile(inv.file.path) : null;
  if (!inv || !f) return new Response("Not found", { status: 404 });
  const name = inv.file.name.replace(/[^\w .()-]/g, "") || "invoice";
  return new Response(new Blob([new Uint8Array(f.bytes)], { type: inv.file.type }), { headers: { "content-type": inv.file.type, "content-disposition": `inline; filename="${name}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
}
