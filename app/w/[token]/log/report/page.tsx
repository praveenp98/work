import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasAccess } from "@/lib/access";
import { loadLog } from "@/lib/change-log";
import { hireUrl } from "@/lib/paywall";
import { AREAS } from "@/lib/rules/log-types";
import { alertsOf, flat, hurt, impactOf, impactText, toolKey, tzOf, type AccountLite } from "@/lib/rules/log-view";
import { getStore } from "@/lib/store";
import { loadWorkspaceForPage } from "@/lib/workspace-page";
import { PrintButton } from "@/components/logs/PrintButton";
import "@/app/logs.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Client change report · Rocco", robots: { index: false, follow: false } };

/**
 * Client report (Rocco Logs, for agencies): one account, one month, print-friendly. What changed, by which tool,
 * what Amazon recorded that no tool claimed, alerts, and how the account did. Server-rendered from the merged log.
 */
const monthOf = (s?: string) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(s ?? "") ? s! : new Date().toISOString().slice(0, 7));
const nextMonth = (m: string) => { const [y, mo] = m.split("-").map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`; };
const prevMonth = (m: string) => { const [y, mo] = m.split("-").map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`; };

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string; month?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const accounts: AccountLite[] = (ws.amazon?.accounts ?? []).map((a) => ({ id: a.id, name: a.name, country: a.country }));
  const acc = accounts.find((a) => a.id === sp.account) ?? accounts[0];
  const back = `/w/${token}/log`;
  if (!acc) return <section className="dash"><h1 className="dash-h1">Client report</h1><p className="muted">Connect an Amazon account first.</p></section>;
  if (!hasAccess(ws)) return (
    <section className="dash">
      <h1 className="dash-h1">Client report</h1>
      <p className="muted">A month of changes for one account, ready to print or send as PDF: what changed, which tool made it, what happened outside Rocco, and how the account did. Part of every paid plan. The change log itself stays free.</p>
      <p><a className="btn" href={hireUrl(ws)}>Hire Rocco</a> <Link className="linkbtn" href={back}>Back to the log</Link></p>
    </section>
  );
  const month = monthOf(sp.month);
  const start = `${month}-01T00:00:00.000Z`, end = `${nextMonth(month)}-01T00:00:00.000Z`;
  const rows = (await loadLog(store, ws, { since: start, accountId: acc.id })).filter((r) => r.at < end);
  const daily = ws.amazon?.daily?.[acc.id];
  const byTool: Record<string, number> = {};
  for (const r of rows) byTool[toolKey(r)] = (byTool[toolKey(r)] ?? 0) + 1;
  const byArea = AREAS.map((a) => ({ ...a, n: rows.filter((r) => r.area === a.id).length })).filter((a) => a.n);
  const outside = rows.filter((r) => r.outside);
  const alerts = alertsOf(rows, [acc], { now: new Date(end), days: 31 });
  const worked = rows.filter((r) => r.source === "rocco" && r.result === "worked").length;
  const worse = rows.filter((r) => r.result === "worse" || (r.source !== "rocco" && hurt(impactOf(r.at, daily)))).length;
  // The month's sales and ad numbers from the daily figures, when they're in.
  let s = 0, as = 0, asa = 0, days = 0;
  for (const [d, v] of Object.entries(daily ?? {})) if (d >= month && d < nextMonth(month)) { days++; s += v.s ?? 0; as += v.as ?? 0; asa += v.asa ?? 0; }
  const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
  const tz = tzOf(acc.country);
  const day = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso));
  const title = new Date(`${month}-15T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <section className="dash lg-report">
      <div className="lg-noprint lg-report-bar">
        <Link className="linkbtn" href={back}>← Change log</Link>
        <span className="fine">
          {accounts.length > 1 && <>Account: {accounts.map((a, i) => <span key={a.id}>{i ? " · " : ""}{a.id === acc.id ? <b>{a.name}</b> : <Link href={`?account=${encodeURIComponent(a.id)}&month=${month}`}>{a.name}</Link>}</span>)} · </>}
          <Link href={`?account=${encodeURIComponent(acc.id)}&month=${prevMonth(month)}`}>← {prevMonth(month)}</Link> · <Link href={`?account=${encodeURIComponent(acc.id)}&month=${nextMonth(month)}`}>{nextMonth(month)} →</Link>
        </span>
        <PrintButton />
      </div>

      <h1 className="dash-h1">{acc.name}: changes in {title}</h1>
      <p className="muted">Amazon {acc.country} · every change to the account this month, whichever tool made it. Times in the marketplace&apos;s time zone.</p>

      <div className="lg-kpis">
        <div><b>{rows.length}</b><span>changes</span></div>
        <div><b>{rows.filter((r) => r.source === "rocco").length}</b><span>by Rocco ({worked} worked)</span></div>
        <div><b>{outside.length}</b><span>outside Rocco</span></div>
        <div><b>{alerts.length}</b><span>alerts</span></div>
        {days > 0 && <div><b>{fmt(s)}</b><span>sales ({days} days)</span></div>}
        {asa > 0 && <div><b>{Math.round((as / asa) * 100)}%</b><span>ACoS</span></div>}
      </div>

      <h2 className="log-h">Who changed what</h2>
      <ul className="log-notes">
        {Object.entries(byTool).sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k}><b>{k}</b>: {v}</li>)}
        {!rows.length && <li>No changes logged this month.</li>}
      </ul>
      {byArea.length > 0 && <p className="fine">By kind: {byArea.map((a) => `${a.label} ${a.n}`).join(" · ")}{worse ? ` · ${worse} followed by a clearly worse week (account-wide)` : ""}</p>}

      {alerts.length > 0 && (<>
        <h2 className="log-h">Alerts</h2>
        <ul className="log-notes">{alerts.map((a) => <li key={a.rowId}>{a.text}</li>)}</ul>
      </>)}

      <h2 className="log-h">Every change</h2>
      {!rows.length ? <p className="muted">Nothing this month.</p> : (
        <table className="lg-table lg-print-table">
          <thead><tr><th>When</th><th>What</th><th>Change</th><th>By</th><th>Why / result</th></tr></thead>
          <tbody>{rows.map((r) => { const f = flat(r, [acc]); const imp = r.source !== "rocco" && r.confirmed ? impactOf(r.at, daily) : null; return (
            <tr key={r.id}>
              <td className="fine">{r.source === "snapshot_diff" ? `seen ${day(r.at)}` : day(r.at)}</td>
              <td>{f.area}: {f.entity}{f.campaign && f.campaign !== f.entity ? ` in “${f.campaign}”` : ""}</td>
              <td>{f.from || f.to ? `${f.from || "–"} → ${f.to || "–"}` : ""}</td>
              <td>{f.tool}{f.who ? ` (${f.who})` : ""}</td>
              <td className="fine">{[f.why, f.result && `result: ${f.result}`, imp && impactText(imp)].filter(Boolean).join(" · ")}</td>
            </tr>
          ); })}</tbody>
        </table>
      )}
      <p className="fine">Sources: Rocco&apos;s own changes; changes other tools reported; Amazon&apos;s ads change history (Sponsored Products and Brands); Amazon&apos;s ads settings checked about every 2 days (also Sponsored Display, shown as &ldquo;seen between&rdquo; two checks); a daily listing snapshot (title, bullets, search terms, description, price, status); listing change notices where switched on; coupon and promotion versions; a weekly A+ check. Account results are for the whole account, not one change.</p>
    </section>
  );
}
