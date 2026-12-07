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
import { loadWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Change log · Rocco", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = { applied: "⏳ checking in a week", worked: "✅ worked", no_effect: "➖ no effect", worse: "⚠️ worse", not_enough_data: "⏳ more data", reverted: "↩️ reverted" };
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
 * Everything that changed in the account, newest first: Rocco's changes (who approved, the result a week later),
 * campaign tidy-ups, and "Before Rocco" (Amazon's own change history from before Rocco was hired).
 */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const store = getStore();
  const ws = store ? await loadWorkspace(store, token) : null;
  if (!store || !ws) notFound();
  const actions = await store.listActions(ws.id, { limit: 500 });
  const accounts = ws.amazon?.accounts ?? [];
  const curOf = (brand: string) => currencyOf(accounts.find((x) => x.name === brand)?.country);
  // 7-day measurement: kept / reversed / inconclusive, with the money it moved.
  const tally = { kept: { n: 0, usd: 0 }, reversed: { n: 0, usd: 0 }, inconclusive: { n: 0, usd: 0 }, measuring: { n: 0, usd: 0 } };
  for (const a of actions) { const v = tally[verdictOf(a)]; v.n++; v.usd += a.result?.savedEstimate ?? 0; }
  const tidies = accounts.flatMap((a) => { const d = ws.tidy?.[a.id]?.done; return d ? [{ a, d }] : []; });

  return (
    <section className="dash">
      <h1 className="dash-h1">Change log</h1>
      <p className="muted">Every change in your Amazon: what changed, who approved it, and whether it worked when I checked a week later.</p>
      <p className="fine">Download it all: <a href={`/api/w/log-export?t=${token}&format=csv`}>CSV</a> · <a href={`/api/w/log-export?t=${token}&format=pdf`}>PDF</a>{accounts.length > 1 && <> · one account (CSV): {accounts.map((a, i) => <span key={a.id}>{i ? ", " : ""}<a href={`/api/w/log-export?t=${token}&format=csv&account=${encodeURIComponent(a.id)}`}>{a.name}</a></span>)}</>}</p>

      {actions.length > 0 && (
        <p className="log-tally">
          <b>{VERDICT_LABEL.kept}</b>: {tally.kept.n}{tally.kept.usd > 0 ? ` (~$${Math.round(tally.kept.usd)}/mo saved or earned)` : ""} · <b>Reversed</b>: {tally.reversed.n} · <b>Inconclusive</b>: {tally.inconclusive.n} · <b>Measuring</b>: {tally.measuring.n}
        </p>
      )}

      <h2 className="log-h">Rocco&apos;s changes</h2>
      {actions.length === 0 && !tidies.length ? <p className="muted">Nothing yet. Approve a job on your dashboard and it shows up here.</p> : (
        <ul className="loglist">
          {tidies.map(({ a, d }) => (
            <li key={`tidy-${a.id}`}>
              <div className="log-top"><span className="fix-code">🗂️</span><span className="status applied">Tidy</span><span className="fine">{when(d.at)} · {a.name}</span></div>
              <p className="log-what">Tidied campaigns: {[d.renamed.length && `${d.renamed.length} renamed`, d.portfolios.length && `${d.portfolios.length} portfolio${d.portfolios.length === 1 ? "" : "s"}`, d.paused.length && `${d.paused.length} idle paused`].filter(Boolean).join(", ") || "no changes"}</p>
              <p className="fine">Rocco · approved{d.by ? ` by ${d.by}` : ""} on the dashboard · <Link href={`/w/${token}/tidy`}>undo on the Tidy page</Link></p>
            </li>
          ))}
          {actions.map((a) => (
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
