import { savingsOf } from "../savings";
import { verdictOf, VERDICT_LABEL } from "../controls";
import { makePdf, type PdfLine } from "../pdf";
import type { Action, Store, Workspace } from "../store/types";
import { latestRuns } from "../workspace";
import { visibleProposals } from "../plan-gate";

/**
 * The client report an agency sends each week: one account only (never another client's data), in the agency's
 * name, logo and colour, with no Rocco branding or links (channel protection: the client is the agency's client).
 * Rendered three ways from one model: the client portal (HTML), the weekly PDF, and the email body.
 */
export interface ClientReport {
  agency: string;
  logoUrl?: string;
  color: string;
  account: string;
  period: { from: string; to: string };
  kpis: { label: string; value: string }[];
  week: { made: number; kept: number; reversed: number; inconclusive: number; measuring: number; savedMonthly: number };
  changes: { when: string; what: string; verdict: string; money?: string; approvedBy?: string }[];
  next: string[];
}

export const DEFAULT_COLOR = "#1f3a5f";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** The agency's own name: white-label name, else the agency name on the account page, else a neutral label. */
export function brandOf(ws: Pick<Workspace, "whiteLabel" | "agencyName">): { agency: string; logoUrl?: string; color: string } {
  return { agency: ws.whiteLabel?.name || ws.agencyName || "Your account team", logoUrl: ws.whiteLabel?.logoUrl, color: ws.whiteLabel?.color || DEFAULT_COLOR };
}

/** What changed, in plain words (no internal codes). */
function what(a: Action): string {
  const p = a.proposal;
  const m = (n?: number) => (n == null ? "" : `$${n.toFixed(2)}`);
  switch (p.kind) {
    case "negative": return `Stopped paying for the search "${p.target}"`;
    case "bid": return `Bid on "${p.target}" ${m(p.current)} -> ${m(p.proposed)}`;
    case "budget": case "pacing": return `Daily budget on ${p.campaign || p.target} ${m(p.current)} -> ${m(p.proposed)}`;
    case "placement": return `${p.target} placement on ${p.campaign} ${p.current}% -> ${p.proposed}%`;
    case "harvest": return `New exact campaign for "${p.target}"`;
    case "rank": return `Started bidding on the search "${p.target}" (rank campaign)`;
    case "price": return `Price on ${p.target} ${m(p.current)} -> ${m(p.proposed)}`;
    case "ads_down": return `Paused ads on ${p.target} while it's out of stock`;
    default: return `${p.kind} change on ${p.target}`;
  }
}

export async function buildClientReport(store: Store, ws: Workspace, accountId: string, now = new Date()): Promise<ClientReport | null> {
  const acct = ws.amazon?.accounts?.find((a) => a.id === accountId);
  if (!acct) return null;
  const brand = acct.name;
  const from = new Date(now.getTime() - 7 * 86_400_000);
  // One account only: actions, snapshots and runs are all read with this account's own name.
  const [actions, snaps, runs] = await Promise.all([store.listActions(ws.id, { brand, limit: 300 }), store.listSnapshots(ws.id, { brand, limit: 50 }), latestRuns(store, ws, brand)]);
  const mine = actions.filter((a) => a.brand === brand);
  const week = mine.filter((a) => new Date(a.appliedAt) >= from || (a.result && new Date(a.result.checkedAt) >= from));
  const tally = { made: 0, kept: 0, reversed: 0, inconclusive: 0, measuring: 0 };
  for (const a of week) { if (new Date(a.appliedAt) >= from) tally.made++; tally[verdictOf(a)]++; }
  const latest = new Map<string, (typeof snaps)[number]>();
  for (const s of snaps) if (s.brand === brand && !latest.has(s.kind)) latest.set(s.kind, s);
  const st = latest.get("sp_search_term")?.stats, biz = latest.get("business_report")?.stats;
  const kpis: ClientReport["kpis"] = [];
  if (biz && Number(biz.sales) > 0) kpis.push({ label: "Total sales (30 days)", value: usd(Number(biz.sales)) });
  if (st && Number(st.spend) > 0) kpis.push({ label: "Ad spend (30 days)", value: usd(Number(st.spend)) });
  if (st && Number(st.sales) > 0) kpis.push({ label: "Ad sales (30 days)", value: usd(Number(st.sales)) });
  if (st && Number.isFinite(Number(st.acosPct))) kpis.push({ label: "ACoS", value: `${Math.round(Number(st.acosPct))}%` });
  if (st && biz && Number(biz.sales) > 0) kpis.push({ label: "TACoS", value: `${(Math.round((Number(st.spend) / Number(biz.sales)) * 1000) / 10).toFixed(1)}%` });
  const done = new Set(mine.map((a) => `${a.runId}:${a.code}`));
  const open = runs.flatMap((r) => visibleProposals(ws, r.proposals).filter((p) => !done.has(`${r.id}:${p.code}`)));
  return {
    ...brandOf(ws),
    account: brand,
    period: { from: day(from.toISOString()), to: day(now.toISOString()) },
    kpis,
    week: { ...tally, savedMonthly: savingsOf(week).total },
    changes: week.slice(0, 40).map((a) => ({ when: day(a.appliedAt), what: what(a), verdict: VERDICT_LABEL[verdictOf(a)], money: a.result?.savedEstimate ? `${a.result.savedEstimate > 0 ? "+" : ""}${usd(a.result.savedEstimate)}/mo` : undefined, approvedBy: a.approvedBy })),
    next: open.sort((a, b) => b.valueMonthly - a.valueMonthly).slice(0, 8).map((p) => `${p.reason}${p.valueMonthly >= 1 ? ` (~${usd(p.valueMonthly)}/mo)` : ""}`),
  };
}

const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const safeColor = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : DEFAULT_COLOR);
export const safeLogo = (u?: string) => (u && /^https:\/\/[^\s"'<>]{4,300}$/i.test(u) ? u : undefined);

/** The client portal page: plain HTML, the agency's brand only. The tracker script is the one non-agency tag (hackathon rule). */
export function reportHtml(r: ClientReport, o: { pdfHref?: string; tracker?: string } = {}): string {
  const c = safeColor(r.color), logo = safeLogo(r.logoUrl);
  const w = r.week;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<title>${h(r.account)} · ${h(r.agency)}</title>${o.tracker ?? ""}
<style>body{font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;margin:0;color:#1b1b1b;background:#f7f7f5}header{background:${c};color:#fff;padding:20px 24px;display:flex;gap:14px;align-items:center}header img{height:40px;background:#fff;border-radius:6px;padding:4px}main{max-width:860px;margin:0 auto;padding:20px}h1{margin:0;font-size:22px}h2{font-size:17px;margin:26px 0 8px}.k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.k div{background:#fff;border:1px solid #e4e4e0;border-radius:12px;padding:12px}.k b{display:block;font-size:20px}ul{padding-left:18px}li{margin:4px 0}.f{color:#666;font-size:13px}a.btn{display:inline-block;background:${c};color:#fff;padding:8px 14px;border-radius:10px;text-decoration:none}table{width:100%;border-collapse:collapse;background:#fff}td,th{border-bottom:1px solid #eee;padding:8px;text-align:left;font-size:14px}</style></head>
<body><header>${logo ? `<img src="${h(logo)}" alt="">` : ""}<div><h1>${h(r.account)}: weekly report</h1><div>${h(r.agency)} · ${h(r.period.from)} – ${h(r.period.to)}</div></div></header><main>
${o.pdfHref ? `<p><a class="btn" href="${h(o.pdfHref)}">Download PDF</a></p>` : ""}
<div class="k">${r.kpis.map((k) => `<div><span class="f">${h(k.label)}</span><b>${h(k.value)}</b></div>`).join("")}
<div><span class="f">Changes this week</span><b>${w.made}</b></div><div><span class="f">Kept (worked)</span><b>${w.kept}</b></div>${w.savedMonthly ? `<div><span class="f">Measured effect</span><b>${usd(w.savedMonthly)}/mo</b></div>` : ""}</div>
<h2>Changes made</h2>${r.changes.length ? `<table><tr><th>When</th><th>Change</th><th>Result after 7 days</th></tr>${r.changes.map((x) => `<tr><td>${h(x.when)}</td><td>${h(x.what)}${x.approvedBy ? `<br><span class="f">approved by ${h(x.approvedBy)}</span>` : ""}</td><td>${h(x.verdict)}${x.money ? ` (${h(x.money)})` : ""}</td></tr>`).join("")}</table>` : `<p class="f">No changes this week.</p>`}
<h2>Next up</h2>${r.next.length ? `<ul>${r.next.map((n) => `<li>${h(n)}</li>`).join("")}</ul>` : `<p class="f">Nothing queued.</p>`}
<p class="f">Prepared by ${h(r.agency)}.</p></main></body></html>`;
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

export function reportPdf(r: ClientReport): Buffer {
  const L: PdfLine[] = [
    { text: `${r.account}: weekly report`, size: 20, bold: true, gap: 6 },
    { text: `${r.agency} - ${r.period.from} to ${r.period.to}`, size: 10, color: [90, 90, 90] },
    { text: "", rule: true },
    ...r.kpis.map((k) => ({ text: `${k.label}: ${k.value}`, size: 11 })),
    { text: `Changes this week: ${r.week.made} - kept ${r.week.kept} - reversed ${r.week.reversed} - inconclusive ${r.week.inconclusive} - measuring ${r.week.measuring}${r.week.savedMonthly ? ` - measured effect ${usd(r.week.savedMonthly)}/mo` : ""}`, size: 11, bold: true, gap: 6 },
    { text: "Changes made", size: 14, bold: true, gap: 14 },
    ...(r.changes.length ? r.changes.map((x) => ({ text: `${x.when}  ${x.what} - ${x.verdict}${x.money ? ` (${x.money})` : ""}${x.approvedBy ? ` - approved by ${x.approvedBy}` : ""}`, size: 10, gap: 2 })) : [{ text: "No changes this week.", size: 10 }]),
    { text: "Next up", size: 14, bold: true, gap: 14 },
    ...(r.next.length ? r.next.map((n) => ({ text: `- ${n}`, size: 10, gap: 2 })) : [{ text: "Nothing queued.", size: 10 }]),
  ];
  return makePdf(L, { bar: rgb(safeColor(r.color)), footer: `Prepared by ${r.agency}` });
}

export function reportEmailHtml(r: ClientReport, portal?: string): string {
  const w = r.week;
  return `<div style="font:15px/1.5 system-ui,sans-serif;color:#1b1b1b"><div style="background:${safeColor(r.color)};color:#fff;padding:14px 18px;border-radius:10px 10px 0 0"><b>${h(r.account)}</b>: weekly report from ${h(r.agency)}</div>
<div style="padding:14px 18px;border:1px solid #e4e4e0;border-top:0;border-radius:0 0 10px 10px"><p>${w.made} change${w.made === 1 ? "" : "s"} this week · ${w.kept} kept${w.savedMonthly ? ` · measured effect ${usd(w.savedMonthly)}/mo` : ""}.</p>
${r.kpis.map((k) => `${h(k.label)}: <b>${h(k.value)}</b>`).join("<br>")}
<p>The full report is attached as a PDF.${portal ? ` <a href="${h(portal)}">See it online</a>.` : ""}</p><p style="color:#666;font-size:13px">Prepared by ${h(r.agency)}.</p></div></div>`;
}
