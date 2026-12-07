import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";
import { permit } from "@/lib/roles";
import { logCsv, logPdf, logRows } from "@/lib/log-export";

/** Download the change log: GET ?t=<link>&format=csv|pdf[&account=<id>]. Anyone on the team who can view. */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const store = getStore();
  const t = u.searchParams.get("t");
  const ws = store && t ? await loadWorkspace(store, t) : null;
  if (!store || !ws) return new Response("Not found", { status: 404 });
  const no = await permit(ws, "view");
  if (no) return new Response(no, { status: 403 });
  const account = u.searchParams.get("account") || undefined;
  const acc = account ? ws.amazon?.accounts?.find((a) => a.id === account) : undefined;
  if (account && !acc) return new Response("No such account", { status: 404 });
  const [actions, writes] = await Promise.all([store.listActions(ws.id, { limit: 5000 }), store.listWrites(ws.id, { accountId: account, limit: 5000 })]);
  const rows = logRows(ws, actions, writes, account);
  const day = new Date().toISOString().slice(0, 10);
  const name = `change-log-${(acc?.name ?? "all-accounts").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase()}-${day}`;
  if (u.searchParams.get("format") === "pdf") {
    return new Response(new Uint8Array(logPdf(rows, { team: "All accounts", account: acc?.name })), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}.pdf"`, "cache-control": "no-store" } });
  }
  return new Response(logCsv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}.csv"`, "cache-control": "no-store" } });
}
