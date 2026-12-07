import { getStore } from "@/lib/store";
import { readLink } from "@/lib/agency/links";
import { buildClientReport, reportHtml, reportPdf } from "@/lib/agency/report";
import { trackerTag } from "@/lib/tracker";

/**
 * The client portal: /c/<signed code>. One account, read-only, in the agency's brand, with no Rocco header, footer,
 * name or links (a route handler, so the site layout isn't used). ?pdf=1 downloads the same report as a PDF.
 * The code names the team, the account and a version: the agency revokes every old link by making a new one.
 */
export const dynamic = "force-dynamic";

const notFound = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain", "x-robots-tag": "noindex" } });

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const d = readLink("portal", code);
  const store = getStore();
  if (!d?.account || !store) return notFound();
  const ws = await store.getWorkspaceById(d.ws);
  const p = ws?.portals?.[d.account];
  if (!ws || !p || p.v !== d.v || !ws.amazon?.accounts?.some((a) => a.id === d.account)) return notFound();
  const r = await buildClientReport(store, ws, d.account);
  if (!r) return notFound();
  const headers = { "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" };
  if (new URL(req.url).searchParams.get("pdf")) {
    const file = `${r.account.replace(/[^A-Za-z0-9]+/g, "-").slice(0, 40) || "report"}-weekly.pdf`;
    return new Response(new Uint8Array(reportPdf(r)), { headers: { ...headers, "content-type": "application/pdf", "content-disposition": `attachment; filename="${file}"` } });
  }
  return new Response(reportHtml(r, { pdfHref: `?pdf=1`, tracker: trackerTag() }), { headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
}
