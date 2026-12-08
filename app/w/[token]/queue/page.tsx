import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { latestRuns, loadWorkspace } from "@/lib/workspace";
import { visibleProposals } from "@/lib/plan-gate";
import { respectStrategy } from "@/lib/strategy";
import { respectStockAndBox } from "@/lib/ad-holds";
import { modeOf, MODE_DEFAULTS } from "@/lib/modes";
import { kindOf } from "@/lib/jobs";
import { QueueApprove } from "@/components/dash/QueueApprove";
import { allows, personRole } from "@/lib/roles";
import { actor } from "@/lib/team";
import type { Proposal } from "@/lib/rules/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "All clients · Rocco", robots: { index: false, follow: false } };

type Row = { account: { id: string; name: string; paused: boolean; mode: string }; p: Proposal; runId: string; proposedBy?: string };
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/**
 * Agency queue: every client's open changes in one list. Filters (query string): account, kind, min ($/mo),
 * proposed=1 (only changes a proposer put forward). Each account's rows are approved together; a paused client's
 * rows can't be approved until it's resumed. Each account's data is read with its own name only.
 */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string; kind?: string; min?: string; proposed?: string }> }) {
  const { token } = await params;
  const q = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspace(store, token) : null;
  if (!store || !ws) notFound();
  const me = await actor();
  const role = me ? personRole(ws, me.email) ?? "link" : "link";
  const canApprove = allows(role, "approve", !!ws.signInRequired);
  const canPropose = role === "proposer";
  const accounts = ws.amazon?.accounts ?? [];
  const rows: Row[] = [];
  for (const a of accounts) {
    const runs = await latestRuns(store, ws, a.name);
    const done = new Set((await store.listActions(ws.id, { brand: a.name })).map((x) => `${x.runId}:${x.code}`));
    const prop = new Map((ws.proposed ?? []).filter((x) => x.brand === a.name).map((x) => [`${x.runId}:${x.code}`, x.by]));
    for (const r of runs) for (const p of respectStockAndBox(ws, a.id, respectStrategy(ws.brands[a.name], visibleProposals(ws, r.proposals)).kept, { mode: modeOf(ws, a), stockDays: ws.brands[a.name]?.stockDays }).kept) {
      if (done.has(`${r.id}:${p.code}`)) continue;
      rows.push({ account: { id: a.id, name: a.name, paused: !!a.pausedAt, mode: MODE_DEFAULTS[modeOf(ws, a)].label }, p, runId: r.id, proposedBy: prop.get(`${r.id}:${p.code}`) });
    }
  }
  const kinds = [...new Set(rows.map((r) => kindOf(r.p)))].sort();
  const min = Number(q.min) || 0;
  const shown = rows.filter((r) => (!q.account || r.account.id === q.account) && (!q.kind || kindOf(r.p) === q.kind) && r.p.valueMonthly >= min && (!q.proposed || !!r.proposedBy))
    .sort((x, y) => (y.proposedBy ? 1 : 0) - (x.proposedBy ? 1 : 0) || y.p.valueMonthly - x.p.valueMonthly);
  const byAccount = new Map<string, Row[]>();
  for (const r of shown) byAccount.set(r.account.id, [...(byAccount.get(r.account.id) ?? []), r]);
  const total = shown.reduce((t, r) => t + r.p.valueMonthly, 0);

  return (
    <section className="dash queue">
      <h1 className="dash-h1">All clients</h1>
      <p className="muted">{shown.length} open change{shown.length === 1 ? "" : "s"} across {byAccount.size} client{byAccount.size === 1 ? "" : "s"}{total >= 1 ? `, worth ~${usd(total)}/mo` : ""}. {canApprove ? "Approve a client's changes together, or open the client to pick one by one." : canPropose ? "You're a proposer: put changes forward and an approver makes them." : "You can view this queue."}</p>
      <form className="q-filters" method="get">
        <label>Client <select name="account" defaultValue={q.account ?? ""}><option value="">All</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Kind <select name="kind" defaultValue={q.kind ?? ""}><option value="">All</option>{kinds.map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
        <label>Worth at least ($/mo) <input name="min" type="number" min={0} defaultValue={q.min ?? ""} /></label>
        <label className="q-chk"><input type="checkbox" name="proposed" value="1" defaultChecked={!!q.proposed} /> Put forward by a proposer</label>
        <button className="btn ghost small">Filter</button>
      </form>
      {!accounts.length && <p className="muted">No client accounts connected yet. <Link href={`/w/${token}/account`}>Make a client invite link</Link>.</p>}
      {[...byAccount.entries()].map(([id, list]) => {
        const a = list[0].account;
        return (
          <div key={id} className="q-acct">
            <div className="q-head"><h2>{a.name}</h2><span className="fine">{a.mode} mode{a.paused ? " · paused" : ""}</span><Link className="fine" href={`/w/${token}?brand=${encodeURIComponent(a.name)}`}>Open →</Link></div>
            <table className="q-table"><tbody>{list.map((r) => (
              <tr key={`${r.runId}:${r.p.code}`}><td className="fix-code">{r.p.code}</td><td>{r.p.reason}{r.p.campaign ? <span className="fine"> · {r.p.campaign}</span> : null}{r.proposedBy && <span className="fine"> · put forward by {r.proposedBy}</span>}</td><td>{kindOf(r.p)}</td><td>{r.p.valueMonthly >= 1 ? `~${usd(r.p.valueMonthly)}/mo` : ""}</td></tr>
            ))}</tbody></table>
            {(canApprove || canPropose) && !a.paused && <QueueApprove token={token} brand={a.name} codes={list.map((r) => r.p.code)} propose={canPropose} />}
            {a.paused && <p className="fine">Paused: resume this client on the Account page to make changes.</p>}
          </div>
        );
      })}
    </section>
  );
}
