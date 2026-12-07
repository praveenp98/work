import type { Action, WriteLog, Workspace } from "./store/types";
import { approvalText } from "./amazon/guard";
import { VERDICT_LABEL, verdictOf } from "./controls";
import { makePdf, type PdfLine } from "./pdf";

/**
 * The full change log as a file the seller keeps (CSV for a spreadsheet, PDF to file away): every change Rocco made
 * (what, before → after, who proposed, who approved, the 7-day verdict and $) and every raw write to Amazon (type,
 * approval, ok / error). One team's data only; `accountId` narrows it to one account.
 */
export const LOG_COLUMNS = ["date", "account", "kind", "change", "target", "before", "after", "proposed_by", "approved_by", "result", "usd_per_month", "detail"] as const;
export type LogRow = Record<(typeof LOG_COLUMNS)[number], string>;

const iso = (s?: string) => (s ? s.slice(0, 16).replace("T", " ") : "");
const brief = (v: unknown) => { if (v === undefined || v === null) return ""; const s = typeof v === "string" ? v : JSON.stringify(v); return s.length > 300 ? `${s.slice(0, 297)}...` : s; };

export function logRows(ws: Pick<Workspace, "amazon">, actions: Action[], writes: WriteLog[], accountId?: string): LogRow[] {
  const accounts = ws.amazon?.accounts ?? [];
  const nameOf = (id?: string, brand?: string) => accounts.find((a) => a.id === id)?.name ?? brand ?? id ?? "";
  const idOf = (brand: string) => accounts.find((a) => a.name === brand)?.id;
  const rows: (LogRow & { _at: string })[] = [];
  for (const a of actions) {
    const acct = a.accountId ?? idOf(a.brand);
    if (accountId && acct !== accountId) continue;
    rows.push({
      _at: a.appliedAt, date: iso(a.appliedAt), account: nameOf(acct, a.brand), kind: "change", change: a.proposal.kind, target: a.proposal.target,
      before: a.proposal.current !== undefined ? String(a.proposal.current) : "", after: a.proposal.proposed !== undefined ? String(a.proposal.proposed) : "",
      proposed_by: a.proposedBy ?? "Rocco", approved_by: a.approvedBy ?? (a.note?.match(/approved by ([^·(]+?)\s*$/)?.[1] ?? ""),
      result: VERDICT_LABEL[verdictOf(a)], usd_per_month: a.result?.savedEstimate ? String(Math.round(a.result.savedEstimate)) : "", detail: a.result?.summary ?? a.proposal.reason ?? "",
    });
  }
  for (const w of writes) {
    if (accountId && w.accountId !== accountId) continue;
    rows.push({
      _at: w.at, date: iso(w.at), account: nameOf(w.accountId), kind: "amazon_write", change: w.type, target: w.code ?? "", before: brief(w.previous), after: brief(w.next),
      proposed_by: w.proposedBy ?? "", approved_by: approvalText(w.approval), result: w.ok ? "sent" : `failed: ${w.error ?? ""}`, usd_per_month: "", detail: `${w.items} item${w.items === 1 ? "" : "s"}${w.actionId ? ` · DataDoe action ${w.actionId}` : ""}`,
    });
  }
  return rows.sort((x, y) => y._at.localeCompare(x._at)).map(({ _at, ...r }) => { void _at; return r; });
}

const cell = (s: string) => { const v = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
/** CSV with a formula-injection guard (cells starting with = + - @ get a leading '). */
export const logCsv = (rows: LogRow[]) => [LOG_COLUMNS.join(","), ...rows.map((r) => LOG_COLUMNS.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";

export function logPdf(rows: LogRow[], o: { team: string; account?: string; now?: Date }): Buffer {
  const L: PdfLine[] = [
    { text: `Change log - ${o.account ?? o.team}`, size: 18, bold: true },
    { text: `Exported ${iso((o.now ?? new Date()).toISOString())} UTC · ${rows.length} entries`, size: 9, gap: 10 },
  ];
  for (const r of rows.slice(0, 2000)) {
    L.push({ text: `${r.date} · ${r.account} · ${r.change}${r.target ? ` · ${r.target}` : ""}`, bold: true, size: 10 });
    const ba = r.before || r.after ? `${r.before || "-"} -> ${r.after || "-"}` : "";
    L.push({ text: [r.kind === "change" ? ba : "", r.proposed_by && `proposed by ${r.proposed_by}`, r.approved_by && (r.kind === "change" ? `approved by ${r.approved_by}` : r.approved_by), r.result, r.usd_per_month && `$${r.usd_per_month}/mo`].filter(Boolean).join(" · "), size: 9 });
    if (r.detail) L.push({ text: r.detail, size: 8, gap: 6 });
  }
  if (rows.length > 2000) L.push({ text: `First 2,000 of ${rows.length} entries. The CSV has all of them.`, size: 9 });
  return makePdf(L, { footer: "Change log" });
}
