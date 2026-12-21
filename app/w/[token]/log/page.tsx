import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HistoryButton } from "@/components/dash/HistoryButton";
import { UndoButton } from "@/components/dash/UndoButton";
import { CANT_UNDO, canUndo, reversePlan } from "@/lib/undo";
import { VERDICT_LABEL, verdictOf } from "@/lib/controls";
import { hasAccess, isAudit } from "@/lib/access";
import { changeLine } from "@/lib/history";
import { currencyOf, localize, money as fmtMoney } from "@/lib/currency";
import type { Proposal } from "@/lib/rules/types";
import { getStore } from "@/lib/store";
import { LogTimeline } from "@/components/logs/LogTimeline";
import "@/app/logs.css";
import { hireUrl } from "@/lib/paywall";
import { tierOf } from "@/lib/tier";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Change log · Rocco", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = { applied: "⏳ being checked", worked: "✅ worked", no_effect: "➖ no effect", worse: "⚠️ worse", not_enough_data: "⏳ more data", reverted: "↩️ reverted" };
const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const money = (n?: number) => (n == null ? "" : `$${n.toFixed(n % 1 ? 2 : 0)}`);
/** A change in plain words: what changed and where. */
function changeWords(p: Proposal): string {
  const where = p.campaign ? ` in ${p.campaign}` : "";
  switch (p.kind) {
    case "negative": return `Blocked the search “${p.target}”${where}`;
    case "bid": return p.current != null && p.proposed != null ? `Bid ${money(p.current)} → ${money(p.proposed)} on “${p.target}”${where}` : `Bid change on “${p.target}”${where}`;
    case "budget": return p.current != null && p.proposed != null ? `Daily budget ${money(p.current)} → ${money(p.proposed)} on ${p.campaign || p.target}` : `Budget change on ${p.campaign || p.target}`;
    case "harvest": return `New exact campaign for “${p.target}”`;
    case "rank": return `Started bidding on the search “${p.target}” (rank campaign)`;
    case "placement": return p.current != null && p.proposed != null ? `${p.target} adjustment ${p.current}% → ${p.proposed}% on ${p.campaign || p.target}` : `Placement change on ${p.campaign || p.target}`;
    case "pacing": return p.current != null && p.proposed != null ? `Daily budget ${money(p.current)} → ${money(p.proposed)} on ${p.campaign || p.target} (it kept running out)` : `Budget change on ${p.campaign || p.target}`;
    case "daypart": return `Budget rule on ${p.campaign || p.target}: +${p.rule?.raisePct ?? "?"}% on ${(p.rule?.days ?? []).map((d) => d.slice(0, 3).toLowerCase()).join(", ") || "every day"}${p.rule?.hours ? ` ${p.rule.hours.start.slice(0, 5)}–${p.rule.hours.end.slice(0, 5)}` : ""}`;
    case "ads_down": return `Eased ads on ${p.target} (stock running low)`;
    case "price": return p.current != null && p.proposed != null ? `Price ${money(p.current)} → ${money(p.proposed)} on ${p.target} (${p.reason})` : `Price change on ${p.target}`;
    case "removal": return `Removal order: ${p.proposed ?? "?"} unit${p.proposed === 1 ? "" : "s"} of ${p.target} (${p.reason}). Not undoable once Amazon starts it`;
    default: return `Cleaned up ${p.target}${where}`;
  }
}

/** Who proposed and who approved the change: the fields saved since Dec 7, else read from the note. */
function source(note?: string, a?: { proposedBy?: string; approvedBy?: string }): string {
  if (a?.approvedBy) return `${a.proposedBy ?? "Rocco"} proposed · approved by ${a.approvedBy}`;
  if (!note) return "Approved";
  const who = note.match(/approved by ([^·(]+?)\s*$/)?.[1];
  if (/by text/.test(note) && /Rocco/.test(note)) return "Rocco · approved by text";
  if (/new exact campaign/.test(note)) return `Rocco · new campaign${who ? ` · approved by ${who}` : ""}`;
  if (/Rocco/.test(note)) return `Rocco · approved${who ? ` by ${who}` : ""} on the dashboard`;
  return "By hand";
}

/**
 * Everything that changed in the account, newest first: Rocco's changes (who approved, the verdict once there's enough data),
 * campaign tidy-ups, and "Before Rocco" (Amazon's own change history from before Rocco was hired).
 */
type Sp = { status?: string; kind?: string; sort?: string; q?: string } & Record<string, string | undefined>;
const STATUS_FILTERS: { k: string; label: string; match: (st: string) => boolean }[] = [
  { k: "all", label: "All", match: () => true },
  { k: "waiting", label: "⏳ Being checked", match: (st) => st === "applied" || st === "not_enough_data" },
  { k: "worked", label: "✅ Worked", match: (st) => st === "worked" },
  { k: "no_effect", label: "➖ No effect", match: (st) => st === "no_effect" },
  { k: "worse", label: "⚠️ Worse", match: (st) => st === "worse" },
  { k: "reverted", label: "↩️ Reverted", match: (st) => st === "reverted" },
];
const KIND_LABEL: Record<string, string> = { negative: "Blocked searches", bid: "Bids", budget: "Budgets", pacing: "Budgets", harvest: "New campaigns", placement: "Placements", daypart: "Schedules", ads_down: "Low stock", price: "Prices", removal: "Removals" };
const kindOf = (k: string) => KIND_LABEL[k] ?? "Other";
const SORTS: { k: string; label: string }[] = [{ k: "new", label: "Newest" }, { k: "old", label: "Oldest" }, { k: "worth", label: "Biggest first" }, { k: "result", label: "Best result" }];

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Sp> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const actions = await store.listActions(ws.id, { limit: 500 });
  const accounts = ws.amazon?.accounts ?? [];
  const curOf = (brand: string) => currencyOf(accounts.find((x) => x.name === brand)?.country);
  // 7-day measurement: kept / reversed / inconclusive, with the money it moved.
  const tally = { kept: { n: 0, usd: 0 }, reversed: { n: 0, usd: 0 }, inconclusive: { n: 0, usd: 0 }, measuring: { n: 0, usd: 0 } };
  for (const a of actions) { const v = tally[verdictOf(a)]; v.n++; v.usd += a.result?.savedEstimate ?? 0; }
  const tidies = accounts.flatMap((a) => { const d = ws.tidy?.[a.id]?.done; return d ? [{ a, d }] : []; });
  // Filters and sort (Dec 8): plain links + a GET search box, so they work without JavaScript and can be shared.
  const status = STATUS_FILTERS.find((f) => f.k === sp.status) ?? STATUS_FILTERS[0];
  const kinds = [...new Set(actions.map((a) => kindOf(a.proposal.kind)))].sort();
  const kind = kinds.includes(sp.kind ?? "") ? sp.kind! : "";
  const sort = SORTS.find((x) => x.k === sp.sort)?.k ?? "new";
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 80);
  const hit = (a: (typeof actions)[number]) => !q || `${a.proposal.target} ${a.proposal.campaign ?? ""} ${a.code} ${a.brand}`.toLowerCase().includes(q);
  const shown = actions
    .filter((a) => status.match(a.status) && (!kind || kindOf(a.proposal.kind) === kind) && hit(a))
    .sort((a, b) => sort === "old" ? a.appliedAt.localeCompare(b.appliedAt)
      : sort === "worth" ? (b.proposal.valueMonthly ?? 0) - (a.proposal.valueMonthly ?? 0)
      : sort === "result" ? (b.result?.savedEstimate ?? -Infinity) - (a.result?.savedEstimate ?? -Infinity)
      : b.appliedAt.localeCompare(a.appliedAt));
  const filtered = status.k !== "all" || !!kind || !!q;
  const href = (o: Partial<Sp>) => { const u = new URLSearchParams(); const m = { status: status.k, kind, sort, q: sp.q ?? "", ...o }; for (const [k, v] of Object.entries(m)) if (v && v !== "all" && !(k === "sort" && v === "new")) u.set(k, v); const s2 = u.toString(); return `/w/${token}/log${s2 ? `?${s2}` : ""}`; };
  const count = (f: (typeof STATUS_FILTERS)[number]) => actions.filter((a) => f.match(a.status) && (!kind || kindOf(a.proposal.kind) === kind) && hit(a)).length;

  return (
    <section className="dash">
      <h1 className="dash-h1">Change log</h1>
      <p className="muted">Every change in your Amazon account, whichever tool made it: Rocco, the tools that report to Rocco, and the changes Amazon recorded that no tool claimed. Rocco&apos;s own changes also show whether they worked once enough data came in (two weeks for bids and budgets).</p>

      {!hasAccess(ws) && (
        <p className="log-keep">
          <a className="btn" href={hireUrl(ws)}>{tierOf(ws) === "logs" ? "Keep the log running: start Rocco Logs" : tierOf(ws) === "listings" ? "Keep the log running: start Rocco Listings" : "Keep the log running: hire Rocco"}</a>
          {" "}<span className="fine">The free first look shows what Amazon already recorded. The daily check and alerts run on a plan.</span>
        </p>
      )}

      <LogTimeline store={store} ws={ws} token={token} sp={sp} />

      <h2 className="log-h">Rocco&apos;s changes in detail</h2>
      <p className="fine">Download Rocco&apos;s changes with their results: <a href={`/api/w/log-export?t=${token}&format=csv`}>CSV</a> · <a href={`/api/w/log-export?t=${token}&format=pdf`}>PDF</a>{accounts.length > 1 && <> · one account (CSV): {accounts.map((a, i) => <span key={a.id}>{i ? ", " : ""}<a href={`/api/w/log-export?t=${token}&format=csv&account=${encodeURIComponent(a.id)}`}>{a.name}</a></span>)}</>}</p>

      {actions.length > 0 && (
        <p className="log-tally">
          <b>{VERDICT_LABEL.kept}</b>: {tally.kept.n}{tally.kept.usd > 0 ? ` (~$${Math.round(tally.kept.usd)}/mo saved or earned)` : ""} · <b>{VERDICT_LABEL.inconclusive}</b>: {tally.inconclusive.n} · <b>{VERDICT_LABEL.reversed}</b>: {tally.reversed.n} · <b>{VERDICT_LABEL.measuring}</b>: {tally.measuring.n}
        </p>
      )}

      {actions.length > 0 && (
        <div className="log-filters">
          <nav className="log-chips" aria-label="Filter by result">{STATUS_FILTERS.map((f) => { const n = count(f); return (f.k === "all" || n > 0) && <Link key={f.k} href={href({ status: f.k })} className={f.k === status.k ? "on" : ""}>{f.label} <small>{n}</small></Link>; })}</nav>
          {kinds.length > 1 && <nav className="log-chips" aria-label="Filter by type"><Link href={href({ kind: "" })} className={!kind ? "on" : ""}>Every type</Link>{kinds.map((k) => <Link key={k} href={href({ kind: k })} className={k === kind ? "on" : ""}>{k}</Link>)}</nav>}
          <form className="log-search" action={`/w/${token}/log`} method="get">
            {status.k !== "all" && <input type="hidden" name="status" value={status.k} />}
            {kind && <input type="hidden" name="kind" value={kind} />}
            <input type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Search a keyword, ASIN or campaign" aria-label="Search changes" />
            <select name="sort" defaultValue={sort} aria-label="Sort">{SORTS.map((x) => <option key={x.k} value={x.k}>{x.label}</option>)}</select>
            <button className="btn ghost">Apply</button>
            {filtered && <Link className="linkbtn" href={`/w/${token}/log`}>Clear</Link>}
          </form>
          <p className="fine">{shown.length} of {actions.length} change{actions.length === 1 ? "" : "s"}{filtered ? " match" : ""}.</p>
        </div>
      )}
      {actions.length === 0 && !tidies.length ? <p className="muted">Nothing yet. Approve a job on your dashboard and it shows up here.</p> : (
        <ul className="loglist">
          {!filtered && tidies.map(({ a, d }) => (
            <li key={`tidy-${a.id}`}>
              <div className="log-top"><span className="fix-code">🗂️</span><span className="status applied">Tidy</span><span className="fine">{when(d.at)} · {a.name}</span></div>
              <p className="log-what">Tidied campaigns: {[d.renamed.length && `${d.renamed.length} renamed`, d.portfolios.length && `${d.portfolios.length} portfolio${d.portfolios.length === 1 ? "" : "s"}`, d.paused.length && `${d.paused.length} idle paused`].filter(Boolean).join(", ") || "no changes"}</p>
              <p className="fine">Rocco · approved{d.by ? ` by ${d.by}` : ""} on the dashboard · <Link href={`/w/${token}/tidy`}>undo on the Tidy page</Link></p>
            </li>
          ))}
          {filtered && !shown.length && <li className="muted">No changes match. <Link href={`/w/${token}/log`}>Show all</Link></li>}
          {shown.map((a) => (
            <li key={a.id}>
              <div className="log-top"><span className="fix-code">{a.code}</span><span className={`status ${a.status}`}>{STATUS[a.status]}</span><span className="fine">{when(a.appliedAt)} · {a.brand}</span></div>
              <p className="log-what">{localize(changeWords(a.proposal), curOf(a.brand))}{a.proposal.valueMonthly > 0 && <span className="log-worth"> · worth ~{fmtMoney(a.proposal.valueMonthly, curOf(a.brand))}/mo</span>}</p>
              <p className="fine">{source(a.note, a)} · <b>{VERDICT_LABEL[verdictOf(a)]}</b>{a.result?.savedEstimate ? ` (${a.result.savedEstimate > 0 ? "+" : ""}${fmtMoney(a.result.savedEstimate, curOf(a.brand))}/mo)` : ""} · {localize(a.result?.summary ?? `I check the result after ${when(a.followUpAt)}.`, curOf(a.brand))}</p>
              {hasAccess(ws) && canUndo(a) && <UndoButton token={token} id={a.id} what={localize(reversePlan(a.proposal)!.back, curOf(a.brand))} />}
            </li>
          ))}
        </ul>
      )}

      <h2 className="log-h">What can&apos;t be undone</h2>
      <ul className="log-notes">{CANT_UNDO.map((c) => <li key={c.what}><b>{c.what}</b>: {c.instead}</li>)}</ul>

      {(ws.controlLog?.length ?? 0) > 0 && (
        <>
          <h2 className="log-h">Controls</h2>
          <p className="muted">Pauses, rules and stops: who did what, and when.</p>
          <ul className="log-notes">{[...ws.controlLog!].reverse().slice(0, 100).map((c, i) => <li key={i}>{when(c.at)} · {c.by} {c.what}{c.account ? ` (${c.account})` : ""}</li>)}</ul>
        </>
      )}

      <h2 className="log-h">Before Rocco</h2>
      <p className="muted">What was changed in your ads before you hired me, from Amazon&apos;s own change history (Sponsored Products and Brands). I read it once so I know how the account was run.</p>
      {!accounts.length ? <p className="muted">Connect your Amazon and I&apos;ll read it.</p> : accounts.map((a) => {
        const h = ws.history?.[a.id];
        return (
          <div key={a.id} className="log-past">
            {accounts.length > 1 && <p className="log-acc">{a.name}</p>}
            {!h ? (hasAccess(ws) || isAudit(ws) ? <HistoryButton token={token} account={a.id} /> : <p className="muted">Hire Rocco and I&apos;ll read it when you connect.</p>) : (
              <>
                {h.read && <p className="log-read">🧠 {h.read}</p>}
                <ul className="log-notes">{h.summary.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                {h.changes.length > 0 && (
                  <details className="log-more">
                    <summary>See all {h.summary.total} changes</summary>
                    <ul className="loglist">
                      {h.changes.map((c, i) => <li key={i}><div className="log-top"><span className="fine">{when(c.at)}</span></div><p className="log-what">{changeLine(c)}</p></li>)}
                    </ul>
                    {h.summary.total > h.changes.length && <p className="fine">Showing the latest {h.changes.length}.</p>}
                  </details>
                )}
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
