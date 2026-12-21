import { loadLog } from "./change-log";
import { logQuery, logSince } from "./log-query";
import { permit } from "./roles";
import { filterRows, flat, LOG_FIELDS, sortRows, toCsv, toMarkdown, type AccountLite } from "./rules/log-view";
import { getStore } from "./store";
import { loadWorkspace } from "./workspace";

/** The merged change log as a file (route handlers app/w/[token]/log.{csv,json,md}), with the page's filters. */
export async function logDownload(req: Request, token: string, format: "csv" | "json" | "md"): Promise<Response> {
  const store = getStore();
  const ws = store ? await loadWorkspace(store, token) : null;
  if (!store || !ws) return new Response("Not found", { status: 404 });
  const no = await permit(ws, "view");
  if (no) return new Response(no, { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { filter, sort } = logQuery(sp);
  const accounts: AccountLite[] = (ws.amazon?.accounts ?? []).map((a) => ({ id: a.id, name: a.name, country: a.country }));
  const rows = sortRows(filterRows(await loadLog(store, ws, { since: logSince(filter), limit: 5000 }), filter, accounts), sort, (id) => ws.amazon?.daily?.[id]);
  const acc = accounts.find((a) => a.id === filter.account);
  const name = `rocco-log-${(acc?.name ?? "all-accounts").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}`;
  const head = (type: string, ext: string) => ({ "content-type": type, "content-disposition": `attachment; filename="${name}.${ext}"`, "cache-control": "no-store", "x-robots-tag": "noindex" });
  if (format === "json") {
    const body = { generated: new Date().toISOString(), fields: LOG_FIELDS, notes: "Sources: Rocco, changes other tools reported, Amazon's ads change history (Sponsored Products and Brands, exact time), Amazon's ads settings checked about every 2 days (Sponsored Products, Brands and Display; at = when the change was first seen, seen_from = the check before), a daily listing snapshot, listing change notices (where switched on in DataDoe), coupon and promotion versions, and a weekly A+ check.", changes: rows.map((r) => ({ id: r.id, ...flat(r, accounts) })) };
    return new Response(JSON.stringify(body, null, 2), { headers: head("application/json; charset=utf-8", "json") });
  }
  if (format === "md") return new Response(toMarkdown(rows, accounts, { title: `Change log${acc ? `: ${acc.name}` : ""}` }), { headers: head("text/markdown; charset=utf-8", "md") });
  return new Response(toCsv(rows, accounts), { headers: head("text/csv; charset=utf-8", "csv") });
}
