"use client";
import { useState } from "react";
import { Waiting } from "@/components/Waiting";
import type { ListingMonth, ListingMonthPast } from "@/lib/listing-calendar";
import { wordDiff, type OwnEvent, type SeasonMoment } from "@/lib/rules/listing-calendar";
import { OwnEvents } from "./OwnEvents";
import { words } from "@/lib/rules/rank";

type Strip = { month: string; label: string; events: { id: string; name: string; kind: string; start: string }[] }[];
type Account = { id: string; name: string };

const pct = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.1 ? 1 : 0)}%`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const monthName = (ym: string) => new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const ORDER: Record<string, number> = { own: 0, peak: 1, gifting: 2, holiday: 3 };
const STATUS: Record<ListingMonth["status"], string> = { draft: "Waiting for your yes", approved: "Sent to Amazon", live: "Live", skipped: "Skipped this month", undone: "Put back" };

type Res = { ok: boolean; error?: string; months?: Record<string, ListingMonth>; month?: ListingMonth; lines?: { part: string; ok: boolean; error?: string }[] };
async function post(body: Record<string, unknown>): Promise<Res> {
  try {
    const r = await fetch("/api/w/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as Partial<Res>;
    return { ...j, ok: r.ok && j.ok !== false };
  } catch { return { ok: false, error: "Couldn't reach Rocco. Try again in a minute." }; }
}

/** The listing calendar: the year ahead, this month's plan per product, the diff, the approval, Undo and results. */
export function ListingCalendar({ token, account, strip, moment, months: initial, past, canApprove, hire, hasProducts, events = [], products = [], canEditEvents = false, count = 3 }: { token: string; account: Account; strip: Strip; moment: SeasonMoment | null; months: ListingMonth[]; past: Record<string, ListingMonthPast[]>; canApprove: boolean; hire?: string; hasProducts: boolean; events?: OwnEvent[]; products?: { sku: string; title: string }[]; canEditEvents?: boolean; count?: number }) {
  const [months, setMonths] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const thisMonth = strip[0]?.month;

  async function plan() {
    setBusy(true); setErr("");
    const r = await post({ t: token, account: account.id, op: "plan" });
    if (r.months) setMonths(Object.values(r.months).sort((a, b) => b.at.localeCompare(a.at)));
    if (!r.ok) setErr(r.error ?? "Couldn't plan right now. Try again in a minute.");
    setBusy(false);
  }
  const replace = (m: ListingMonth) => setMonths((all) => all.map((x) => (x.plan.sku === m.plan.sku ? m : x)));

  return (
    <div className="lc">
      <ol className="lc-strip" aria-label="Your next 12 months">
        {strip.map((s, i) => (
          <li key={s.month} className={`${i === 0 ? "now" : ""}${moment && s.events.some((e) => e.id === moment.id) ? " next" : ""}`}>
            <b>{s.label}</b>
            {[...s.events].sort((a, b) => (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9)).slice(0, 3).map((e) => <span key={e.id + e.start} className={`k-${e.kind}`} title={e.start}>{e.name}</span>)}
            {s.events.length > 3 && <span className="fine">+{s.events.length - 3} more</span>}
          </li>
        ))}
      </ol>
      <p className="lc-legend fine"><span className="k-peak">Amazon sale</span><span className="k-gifting">Gifting</span>{strip.some((s) => s.events.some((e) => e.kind === "holiday")) && <span className="k-holiday">US holiday</span>}<span className="k-own">Yours</span></p>
      {moment && <p className="lc-moment"><b>{moment.name}</b> starts in {moment.daysToStart} days. Rocco re-plans three weeks before each Amazon sale, gifting day, holiday and event of your own, so your listing speaks to it while shoppers are searching.</p>}
      <OwnEvents token={token} accountId={account.id} products={products} initial={events} canEdit={canEditEvents} />

      <div className="lc-head">
        <h2>{thisMonth ? monthName(thisMonth) : "This month"}</h2>
        <button className="btn small" onClick={plan} disabled={busy || !hasProducts}>{busy ? "Planning…" : months.some((m) => m.month === thisMonth) ? "Plan again from the live listing" : "Plan this month now"}</button>
      </div>
      <Waiting active={busy} title="Planning this month's listing" total={180} steps={[
        { at: 0, text: `Reading your ${count} best sellers' live listings from Amazon` },
        { at: 10, text: "Asking Amazon for this month's and last month's searches (Search Query Performance)" },
        { at: 50, text: "Reading the same weeks last year and Brand Analytics" },
        { at: 95, text: "Comparing every search with your title, bullets and hidden search terms" },
        { at: 110, text: "Writing this month's new bullet for each product" },
        { at: 160, text: "Loading the plan on this page" },
      ]} />
      {!hasProducts && <p className="fine">Your products appear after the next data pull (profit per product in DataDoe). Then Rocco plans your {count} best sellers.</p>}
      {err && <p className="lc-err" role="alert">{err}</p>}
      {!months.length && hasProducts && !err && (
        <div className="rd-empty"><b>No plan yet for {monthName(thisMonth ?? new Date().toISOString().slice(0, 7))}.</b><span>Rocco reads Search Query Performance and Brand Analytics for your {count} best sellers, then shows you this month&apos;s listing next to the live one. Reading only: nothing changes in Amazon.</span></div>
      )}
      {months.map((m) => <MonthCard key={m.plan.sku} m={m} token={token} account={account} canApprove={canApprove} hire={hire} past={past[m.plan.sku] ?? []} onChange={replace} />)}
      <p className="fine">Rocco changes only the seasonal layer: the order of your bullets, one new bullet and the hidden search terms. A+ and secondary images come as ideas you choose to make in the image studio.</p>
    </div>
  );
}

function TitleLocked({ title, locked }: { title: string; locked: string[] }) {
  const lock = new Set(locked);
  return <p className="lc-title">{title.split(/\s+/).map((w, i) => { const k = words(w)[0]; return <span key={i} className={k && lock.has(k) ? "lc-lock" : ""}>{w} </span>; })}</p>;
}

function Diff({ before, after, locked = [] }: { before: string; after: string; locked?: string[] }) {
  return <span className="lc-diff">{wordDiff(before, after, locked).map((t, i) => t.kind === "same" ? <span key={i} className={t.locked ? "lc-lock" : ""}>{t.text} </span> : t.kind === "add" ? <ins key={i}>{t.text} </ins> : <del key={i}>{t.text} </del>)}</span>;
}

function MonthCard({ m, token, account, canApprove, hire, past, onChange }: { m: ListingMonth; token: string; account: Account; canApprove: boolean; hire?: string; past: ListingMonthPast[]; onChange: (m: ListingMonth) => void }) {
  const p = m.plan;
  const draft = m.status === "draft";
  const orderChanged = p.bulletOrder.some((x, i) => x !== i);
  const bulletsChange = orderChanged || m.draft.newBullet !== undefined;
  const keywordsChange = m.draft.keywords.trim() !== m.before.keywords.trim();
  const [parts, setParts] = useState<{ bullets: boolean; keywords: boolean }>({ bullets: bulletsChange, keywords: keywordsChange });
  const [newText, setNewText] = useState(m.draft.newBullet !== undefined ? m.draft.bullets[m.draft.newBullet] : "");
  const [kw, setKw] = useState(m.draft.keywords);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const [going, setGoing] = useState<"approve" | "skip" | "undo" | "">("");
  async function act(op: "approve" | "skip" | "undo") {
    setBusy(true); setMsg(""); setGoing(op);
    const bullets = m.draft.newBullet !== undefined ? m.draft.bullets.map((b, i) => (i === m.draft.newBullet ? newText.trim() || b : b)) : m.draft.bullets;
    const chosen = (Object.keys(parts) as ("bullets" | "keywords")[]).filter((k) => parts[k]);
    const r = await post({ t: token, account: account.id, op, sku: p.sku, ...(op === "approve" ? { parts: chosen, bullets, keywords: kw } : {}) });
    if (r.month) onChange(r.month);
    const failed = r.lines?.filter((l) => !l.ok) ?? [];
    setMsg(r.ok ? (op === "approve" ? `Done. ${failed.length ? `${failed.map((l) => l.part).join(", ")} not changed: ${failed[0].error}` : "Amazon can take a few hours to show the new text."}` : op === "undo" ? "Put back. Amazon can take a few hours to show the old text." : "Skipped. Rocco plans again next month.") : r.error ?? "Something went wrong. Nothing was changed.");
    setBusy(false); setGoing("");
  }

  return (
    <article className={`lc-card s-${m.status}`}>
      <header className="lc-card-head">
        <div><h3>{m.before.title.slice(0, 110)}</h3><p className="fine">SKU {p.sku} · {p.asin} · planned {day(m.at)}</p></div>
        <span className="lc-status">{STATUS[m.status]}</span>
      </header>

      {m.result && (
        <p className={`lc-result v-${m.result.verdict}`}>{m.result.line}{m.result.verdict === "worse" && (m.status === "live" || m.status === "approved") && canApprove && <> <button className="btn small" onClick={() => act("undo")} disabled={busy}>Put the old text back</button></>}</p>
      )}

      <h4>What shoppers searched vs what your listing says</h4>
      <div className="lc-tw">
        <table className="lc-t">
          <thead><tr><th>Search</th><th>Searches</th><th>vs the 4 weeks before</th><th>Your clicks</th><th>Your buys</th><th>Your listing never says</th></tr></thead>
          <tbody>
            {p.searches.slice(0, 8).map((s) => (
              <tr key={s.search} className={s.rising ? "up" : ""}>
                <td className="lc-q">{s.search}{s.source === "ba" && <span className="fine"> (Brand Analytics)</span>}{s.source === "tool" && <span className="fine"> (from {s.tool || "your tool"})</span>}</td>
                <td data-l="Searches">{s.volume ? s.volume.toLocaleString("en-US") : "–"}</td>
                <td data-l="vs 4 weeks before">{s.change === undefined ? (s.rising ? "new" : "–") : Math.round(s.change * 100) === 0 ? "same" : s.change >= 3 ? `▲ ${Math.round((s.change + 1) * 10) / 10}×` : `${s.change > 0 ? "▲" : "▼"} ${Math.abs(Math.round(s.change * 100))}%`}</td>
                <td data-l="Your clicks">{s.source === "sqp" ? pct(s.clickShare) : "–"}</td>
                <td data-l="Your buys">{s.source === "sqp" ? pct(s.buyShare) : "–"}</td>
                <td data-l={s.missing.length ? "Never says" : undefined} className="lc-miss">{s.missing.length ? s.missing.map((w) => <span key={w} className="lc-chip">{w}</span>) : <span className="fine">all in your listing</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine">{p.data.sqp ? <>From Amazon Search Query Performance{p.data.lastYear ? ", compared with the same weeks last year" : ""}{p.data.ba ? " and Brand Analytics" : ""}</> : p.data.ba ? "From Brand Analytics" : "No Amazon search data yet"}{p.data.tools ? `${p.data.sqp || p.data.ba ? ", plus" : ":"} searches your other tools handed over in Claude` : ""}. Your share = your clicks or purchases out of everyone&apos;s on that search.</p>
      {p.moment && <p className="lc-moment"><b>{p.moment.name}</b> in {p.moment.daysToStart} days.{p.moment.evidence.length ? ` Your shoppers already search "${p.moment.evidence[0]}".` : ""}</p>}

      <h4>This month&apos;s listing</h4>
      <div className="lc-kept">
        <span className="fine">Kept as is (the words shoppers already find you with):</span>
        <TitleLocked title={m.before.title} locked={p.locked.titleWords} />
        <span className="fine">Main image and price: kept.</span>
      </div>
      <ol className="lc-bullets">
        {m.draft.bullets.map((b, i) => {
          const from = p.bulletOrder[i];
          if (i === m.draft.newBullet) return (
            <li key={i} className="new">
              <span className="lc-tag">New this month</span>
              {draft && canApprove ? <textarea value={newText} onChange={(e) => setNewText(e.target.value)} rows={3} maxLength={500} aria-label="New bullet" /> : <ins>{b}</ins>}
              {from !== undefined && m.before.bullets[from] && <p className="fine">Replaces: <del>{m.before.bullets[from]}</del></p>}
            </li>
          );
          return <li key={i}>{from !== undefined && from !== i && <span className="lc-tag moved">Moved up from #{from + 1}</span>}<span>{b}</span></li>;
        })}
      </ol>
      <div className="lc-kw">
        <span className="fine">Hidden search terms:</span>
        {draft && canApprove ? <input value={kw} onChange={(e) => setKw(e.target.value)} maxLength={300} aria-label="Hidden search terms" /> : null}
        <p><Diff before={m.before.keywords} after={kw} /></p>
      </div>
      {p.changes.length > 0 && <ul className="lc-why">{p.changes.map((c) => <li key={c.kind}>{c.why}</li>)}</ul>}
      {p.suggestions.length > 0 && <details className="lc-ideas"><summary>Ideas Rocco doesn&apos;t change for you</summary><ul>{p.suggestions.map((s) => <li key={s}>{s}</li>)}</ul></details>}

      {draft && (
        <div className="lc-approve">
          <h4>This month&apos;s changes</h4>
          {!p.changes.length ? <p className="fine">Your listing already covers this month&apos;s searches. Nothing to change.</p> : (
            <>
              <div className="lc-parts">
                {bulletsChange && <label><input type="checkbox" checked={parts.bullets} onChange={(e) => setParts({ ...parts, bullets: e.target.checked })} /> Bullets (order + the new bullet)</label>}
                {keywordsChange && <label><input type="checkbox" checked={parts.keywords} onChange={(e) => setParts({ ...parts, keywords: e.target.checked })} /> Hidden search terms</label>}
              </div>
              <div className="lc-actions">
                {canApprove
                  ? <button className="btn" onClick={() => act("approve")} disabled={busy || !(parts.bullets || parts.keywords)}>{busy ? "Putting it live…" : "Put these changes live"}</button>
                  : hire ? <a className="btn" href={hire}>Hire Rocco to put it live</a> : null}
                {canApprove && <button className="btn ghost small" onClick={() => act("skip")} disabled={busy}>Skip this month</button>}
                <Waiting active={busy && going === "approve"} title="Putting this month's listing live" total={150} steps={[
                  { at: 0, text: "Checking the live listing hasn't changed since Rocco planned it" },
                  { at: 8, text: "Amazon checks the new text first (a preview, nothing changes yet)" },
                  { at: 55, text: "Sending the change to your listing" },
                  { at: 120, text: "Amazon confirms it took the change" },
                ]} />
              </div>
              <p className="fine">Amazon checks every change first. Rocco keeps the old text, and Undo puts it back in one tap. Rocco checks your share of clicks and purchases after 14 and 28 days.</p>
            </>
          )}
        </div>
      )}
      {(m.status === "live" || m.status === "approved") && (
        <div className="lc-approve">
          <p className="fine">Live since {m.liveAt ? day(m.liveAt) : "today"}{m.approvedBy ? `, approved by ${m.approvedBy}` : ""}. {m.result ? "" : "Rocco checks the result after 14 days."}</p>
          {canApprove && m.result?.verdict !== "worse" && <button className="btn ghost small" onClick={() => act("undo")} disabled={busy}>Undo: put the old text back</button>}
        </div>
      )}
      {msg && <p className="lc-msg" role="status">{msg}</p>}
      {past.length > 0 && <p className="fine">Earlier: {past.slice(-3).map((x) => `${monthName(x.month)} ${STATUS[x.status].toLowerCase()}${x.result ? ` (${x.result.verdict.replace(/_/g, " ")})` : ""}`).join(" · ")}</p>}
    </article>
  );
}
