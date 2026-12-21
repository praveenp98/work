"use client";
import { track } from "@/lib/analytics";
import { officeAct } from "@/lib/client/office";
import { money, USD, type Currency } from "@/lib/currency";
import { useState } from "react";
import { Waiting } from "@/components/Waiting";
import { CATS, type Job, type JobCat } from "@/lib/jobs";
import { RestockPanel, type RestockCtx } from "./RestockPanel";
import { TrialSheet } from "./TrialSheet";

type Res = { status: "applied" | "manual" | "failed" | "queued"; how?: string; reason?: string };
const REASONS = [
  { id: "done", icon: "✅", label: "Already done" },
  { id: "strategy", icon: "🧭", label: "Not my strategy" },
  { id: "risky", icon: "⚠️", label: "Too risky right now" },
  { id: "numbers", icon: "🔢", label: "Numbers look off" },
  { id: "later", icon: "⏰", label: "Not now" },
];
const LEARN: Record<string, string> = {
  done: "Got it, already handled. I won't count that against this kind of fix.",
  strategy: "Noted. Say it twice for this kind of fix and I'll stop suggesting it.",
  risky: "Fair. I'll only bring these back when the case is stronger.",
  numbers: "Thanks for flagging it. I'll double-check my math on this one.",
  later: "Okay. It'll come back tomorrow if it still matters.",
};

const post = (url: string, body: object) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null);

/**
 * Today's work as jobs (lib/jobs.ts): "Block 6 searches that waste money", "New exact campaign: 3 proven searches",
 * "Restock 2 products". One Approve per job (untick anything you don't want). direct = Rocco makes it in Amazon;
 * otherwise exact steps + "I've made these changes". locked = free read-only audit: every approve opens the hire sheet.
 */
export function JobCards({ token, brand, jobs, direct, cur = USD, restock, week, following, locked }: { token: string; brand: string; jobs: Job[]; direct: boolean; cur?: Currency; restock?: RestockCtx; week?: { found: number; value: number; approved: number; cooling: number }; following?: string; locked?: { url: string; price: string; found?: string; name?: string } }) {
  const $ = (n: number) => money(n, cur);
  const [res, setRes] = useState<Record<string, Res>>({});
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [thanks, setThanks] = useState<{ title: string; reason: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const visible = jobs.filter((j) => !skipped.has(j.id));
  const openAuto = visible.filter((j) => j.mode === "auto" && j.codes.some((c) => !res[c]));
  const [sheet, setSheet] = useState(false);
  const hire = (from: string) => { track("audit_hire_clicked", { from }); setSheet(true); };

  async function approve(job: Job, codes: string[]) {
    if (locked) return hire(job.kind); // free audit: read-only, nothing is sent
    if (!codes.length) return;
    setBusy(job.id);
    officeAct("dock", `Taking “${job.title}” to Amazon…`);
    if (job.mode === "create") {
      const d = (await post("/api/w/create-campaign", { t: token, brand, codes })) as { status?: Res["status"]; reason?: string; done?: string[] } | null;
      const r: Res = d?.status ? { status: d.status, reason: d.status === "applied" ? `Done: ${d.done?.join(", ")}.` : d.reason } : { status: "failed", reason: "Couldn't reach Rocco. Try again." };
      setRes((x) => ({ ...x, ...Object.fromEntries(codes.map((c) => [c, r])) }));
      officeAct(r.status === "applied" ? "lab" : "bell", r.status === "applied" ? `Created “${job.title}” in Amazon ✓ I'll judge it once 2 weeks of data are in.` : `Couldn't make “${job.title}”: ${r.reason ?? "try again"}`);
    } else {
      const d = (await post("/api/w/approve", { t: token, brand, codes, keys: job.keys, kind: job.kind, mode: job.mode })) as { results?: ({ code: string } & Res)[]; approved?: string[]; locked?: string[]; stale?: boolean; error?: string } | null;
      if (!d) setNote((n) => ({ ...n, [job.id]: "The connection dropped before Amazon answered. Some changes may already be made: refresh in a minute and check the change log before trying again." }));
      else if (d.error && !d.results) setNote((n) => ({ ...n, [job.id]: d.error! }));
      else setRes((x) => {
        const n = { ...x };
        for (const r of d.results ?? []) n[r.code] = { status: r.status, how: r.how, reason: r.reason };
        for (const c of d.approved ?? []) n[c] = { status: "queued" };
        return n;
      });
      const ok = (d?.results ?? []).filter((r) => r.status === "applied").map((r) => r.code);
      const bad = (d?.results ?? []).filter((r) => r.status === "failed").map((r) => r.code);
      officeAct(ok.length ? "lab" : "bell", ok.length ? `Made ${ok.length} change${ok.length === 1 ? "" : "s"} in Amazon (“${job.title}”) ✓ I'll judge the result once 2 weeks of data are in.` : bad.length ? `Amazon said no to ${bad.length === 1 ? "one change" : `${bad.length} changes`} in “${job.title}”. Details on the card.` : d ? "Saved your approval." : "Couldn't reach Amazon. Try again.");
      if (d?.locked?.length) setNote((n) => ({ ...n, [job.id]: "These unlock when you hire Rocco." }));
    }
    setBusy(null);
  }
  async function made(job: Job, codes: string[]) {
    if (locked) return hire("made");
    setBusy(job.id);
    const d = (await post("/api/w/applied", { t: token, brand, codes })) as { ok?: boolean; logged?: string[] } | null;
    setBusy(null);
    if (d?.ok) setRes((x) => ({ ...x, ...Object.fromEntries((d.logged ?? codes).map((c) => [c, { status: "applied" as const }])) }));
  }
  function skip(job: Job, reason?: string) {
    track("job_skipped", { kind: job.kind, reason: reason ?? "none" });
    setSkipped((s) => new Set([...s, job.id]));
    setThanks({ title: job.title, reason: reason ? LEARN[reason] : "Skipped. It'll come back if it still matters." });
    if (job.codes.length) post("/api/w/skip", { t: token, brand, codes: job.codes, reason });
  }
  // Approve every one-tap job in one section (Praveen, Dec 8: one place per kind of change, never a global "approve everything").
  async function approveCat(cat: JobCat) {
    if (locked) return hire(`approve_${cat}`);
    for (const j of openAuto.filter((x) => x.cat === cat)) await approve(j, j.codes.filter((c) => !res[c]));
  }
  const sections = CATS.map((c) => ({ ...c, jobs: visible.filter((j) => j.cat === c.id) })).filter((c) => c.jobs.length);

  return (
    <div className="tw">
      <div className="tw-head">
        <div>
          <h2>Today&apos;s work</h2>
          {(() => {
            // Live counts: they always add up to what's on screen and change as jobs are approved or skipped.
            const isDone = (j: Job) => j.codes.length > 0 && j.codes.every((c) => res[c]?.status === "applied");
            const left = visible.filter((j) => !isDone(j));
            const tap = left.filter((j) => j.mode === "auto").length, make = left.filter((j) => j.mode === "create").length, you = left.filter((j) => j.mode === "manual").length, done = visible.length - left.length;
            const parts = [tap && `${tap} one-tap`, make && `${make} new campaign${make === 1 ? "" : "s"} to review`, you && `${you} step${you === 1 ? "" : "s"} for you`, done && `${done} done ✓`].filter(Boolean);
            return parts.length ? <p className="rd-split">{parts.join(" · ")}</p> : null;
          })()}
          {following && <p className="rd-split">Following your strategy: {following}</p>}
          {week && week.found > 0 && <p className="rd-split">This week: {week.found} distinct fix{week.found === 1 ? "" : "es"} found · {week.approved} approved{week.cooling ? ` · ${week.cooling} on hold while I measure last week's changes` : ""}</p>}
        </div>
      </div>
      {sections.map((sec, si) => {
        const auto = openAuto.filter((j) => j.cat === sec.id);
        const n = auto.reduce((t, j) => t + j.codes.filter((c) => !res[c]).length, 0);
        return (
          <section key={sec.id} className="tw-sec" aria-labelledby={`cat-${sec.id}`}>
            <div className="tw-cat">
              <div><h3 id={`cat-${sec.id}`}>{sec.title} <small>{sec.jobs.length}</small></h3><p>{sec.blurb}</p></div>
              {auto.length > 1 && <button className="btn small ghost" disabled={!!busy} onClick={() => approveCat(sec.id)}>Approve all {n} {sec.id === "waste" ? "blocks" : "changes"}</button>}
            </div>
            <ul className="tw-list">
              {sec.jobs.map((j, i) => <JobCard key={j.id} restock={restock} cur={cur} job={j} first={si === 0 && i === 0} res={res} busy={busy === j.id} anyBusy={!!busy} direct={direct} note={note[j.id]} onApprove={(c) => approve(j, c)} onMade={(c) => made(j, c)} onSkip={(r) => skip(j, r)} />)}
            </ul>
          </section>
        );
      })}
      {thanks && <p className="tw-thanks" role="status"><span aria-hidden>🧠</span> <b>{thanks.title}</b>: {thanks.reason}</p>}
      {locked && <TrialSheet url={locked.url} price={locked.price} found={locked.found} name={locked.name} open={sheet} audit onClose={() => setSheet(false)} />}
      {locked && <p className="fine">Free audit: read-only, nothing changes in Amazon. Hire me, tap approve, and I make these changes: checked first, logged, and undoable.</p>}
    </div>
  );
}

function JobCard({ restock, cur, job, first, res, busy, anyBusy, direct, note, onApprove, onMade, onSkip }: { restock?: RestockCtx; cur: Currency; job: Job; first: boolean; res: Record<string, Res>; busy: boolean; anyBusy: boolean; direct: boolean; note?: string; onApprove: (codes: string[]) => void; onMade: (codes: string[]) => void; onSkip: (reason?: string) => void }) {
  const $ = (n: number) => money(n, cur);
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState<Set<string>>(() => new Set(job.codes));
  const [how, setHow] = useState(false);
  const [asking, setAsking] = useState(false);
  const rs = job.codes.map((c) => res[c]).filter(Boolean) as Res[];
  const state = !rs.length ? null : rs.some((r) => r.status === "failed") ? "failed" : rs.some((r) => r.status === "manual") ? "manual" : rs.every((r) => r.status === "applied") ? "applied" : "queued";
  const chosen = job.codes.filter((c) => on.has(c));
  const shownItems = open ? job.items : job.items.slice(0, 3);
  const steps = [...new Set(job.codes.map((c) => res[c]?.how).filter(Boolean))].slice(0, 3);
  const reason = rs.find((r) => r.reason)?.reason;
  const doneCount = rs.filter((r) => r.status === "applied").length;
  const rsOn = job.kind === "restock" && !!restock && job.items.some((i) => i.sku);
  const verb = job.mode === "create" ? "Create campaign" : chosen.length === job.codes.length ? `Approve${job.codes.length > 1 ? ` all ${job.codes.length}` : ""}` : `Approve ${chosen.length}`;

  const [exp, setExp] = useState(false);
  const primary = !state && (
    job.mode === "manual"
      ? <button className="btn ghost small" onClick={() => { setExp(true); setHow(true); }}>{rsOn ? "Plan shipment" : "Show steps"}</button>
      : <button className="btn small" disabled={anyBusy || !chosen.length} onClick={() => onApprove(chosen)}>{busy ? (direct ? (job.mode === "create" ? "Creating…" : "Making it…") : "…") : verb}</button>
  );

  return (
    <li id={`job-${job.kind}`} className={`tw-job tw-c${exp ? " is-open" : ""}${state ? ` is-${state}` : ""}${first && !state ? " is-first" : ""}`}>
      <div className="tw-row">
        <span className="tw-ic" aria-hidden>{job.icon}</span>
        <button className="tw-main" onClick={() => setExp((e) => !e)} aria-expanded={exp}>
          <span className="tw-title"><b>{job.title}</b>{job.why && first && <span className="tw-pick">Rocco&apos;s pick</span>}</span>
          <span className="tw-why">{job.why ?? job.summary}</span>
        </button>
        <div className="tw-right">
          {job.acos && <span className="tw-val" title={`Last 30 days on what this job touches: ${$(job.acos.spend)} ad spend, ${$(job.acos.sales)} ad sales`}>{job.acos.sales > 0 ? <>{Math.round((job.acos.spend / job.acos.sales) * 100)}%<small> ACoS</small></> : <>{$(job.acos.spend)}<small> spent, 0 sales</small></>}</span>}
          {primary}
          <button className={`tw-chev${exp ? " on" : ""}`} onClick={() => setExp((e) => !e)} aria-expanded={exp} aria-label={exp ? "Hide details" : "Show details"}>▾</button>
          {!state && <button className="tw-skip" onClick={() => setAsking(true)} aria-label="Skip">Skip</button>}
        </div>
      </div>

      {exp && (
        <div className="tw-body">
          {job.action && <div className="tw-does"><b>{job.mode === "manual" ? "What to do" : "What happens in Amazon"}</b><p>{job.action}</p></div>}
          {job.manualWhy && !rsOn && <p className="tw-manual">{job.manualWhy}</p>}
          {job.mode !== "manual" && <p className="tw-guard"><span>✓ Checked with Amazon first</span><span>⏱ Judged after 14 days</span><span>{["bids_down", "bids_up", "budget_up", "budget_down", "pacing", "daypart", "placement"].includes(job.kind) ? "↩ Undo armed" : "↩ Logged with undo steps"}</span></p>}
          {job.explain && (
            <dl className="tw-explain">
              <div><dt>Why</dt><dd>{job.explain.why}</dd></div>
              <div><dt>Expected</dt><dd>{job.explain.effect}</dd></div>
              <div><dt>Cap</dt><dd>{job.explain.cap}</dd></div>
            </dl>
          )}
          {job.mode === "create" && <p className="fine">New Sponsored Products campaign, $10–50/day, exact match. The searches stop in the old campaign.</p>}
          {rsOn && <RestockPanel ctx={restock!} items={job.items} />}
          {!rsOn && job.items.length > 0 && (
            <ul className="tw-items">
              {shownItems.map((it) => (
                <li key={it.code}>
                  {job.mode !== "manual" && !state ? (
                    <label><input type="checkbox" checked={on.has(it.code)} onChange={() => setOn((s) => { const n = new Set(s); if (n.has(it.code)) n.delete(it.code); else n.add(it.code); return n; })} /> <span className="ji-l">{it.label}</span></label>
                  ) : <span className="ji-l">{it.label}</span>}
                  {it.tag && it.tag !== "new" && <span className={`ji-tag t-${it.tag}`}>{it.tag === "repeat" ? "suggested before" : "follow-up: changed before, still off target"}</span>}
                  {it.detail && <span className="ji-d">{it.detail}</span>}
                  {it.why && <span className="ji-why">{it.why}</span>}
                </li>
              ))}
              {job.items.length > 3 && <li className="tw-more"><button className="linkbtn" onClick={() => setOpen((o) => !o)}>{open ? "Show less" : `Show all ${job.items.length}`}</button></li>}
            </ul>
          )}
          {how && !state && job.steps && <p className="tw-steps"><b>How:</b> {job.steps}</p>}
        </div>
      )}

      {state === "applied" && <p className="tw-done"><span className="rd-tick" aria-hidden>✓</span> {job.mode === "create" ? reason : `Live in Amazon: ${doneCount} change${doneCount === 1 ? "" : "s"}.`} I&apos;ll judge the results once 2 weeks of data are in.</p>}
      {/* Bulk-sheet view (Praveen, Dec 8): every row's own outcome, live or not made with Amazon's reason. */}
      {state && job.mode !== "create" && rs.length > 1 && (state === "failed" || rs.some((r) => r.status !== rs[0].status)) && (
        <div className="tw-sheet">
          <p className="tw-sheet-h"><b className="ok">{doneCount} live</b>{rs.length - doneCount > 0 && <> · <b className="bad">{rs.filter((r) => r.status === "failed").length} not made</b></>}{rs.some((r) => r.status === "manual") && <> · {rs.filter((r) => r.status === "manual").length} for you</>}</p>
          <table className="tw-sheet-t"><thead><tr><th>Change</th><th>Status</th></tr></thead><tbody>
            {job.items.filter((it) => res[it.code]).map((it) => { const r = res[it.code]!; return (
              <tr key={it.code} className={`s-${r.status}`}><td><b>{it.label}</b>{it.detail && <small>{it.detail}</small>}</td><td>{r.status === "applied" ? <span className="pill ok">Live</span> : r.status === "failed" ? <><span className="pill bad">Not made</span><small>{r.reason}</small></> : <><span className="pill">For you</span><small>{r.reason}</small></>}</td></tr>
            ); })}
          </tbody></table>
        </div>
      )}
      {job.mode === "create" && (state === "manual" || state === "failed") && (
        <div className="tw-how">
          <p>⚠️ {reason ?? "Amazon didn't take it."} Nothing half-made is left running.</p>
          <button className="btn small" disabled={anyBusy} onClick={() => onApprove(job.codes)}>Try again</button>
        </div>
      )}
      {job.mode !== "create" && (state === "manual" || state === "queued") && (
        <div className="tw-how">
          <p>{reason ? `${reason} ` : ""}{direct ? "" : "Approved. "}<b>How:</b> {steps.length ? steps.join(" ") : job.steps ?? "Make these in the Ads console."}</p>
          <button className="btn ghost small" disabled={anyBusy} onClick={() => onMade(job.codes)}>I&apos;ve made these changes</button>
        </div>
      )}
      {state === "failed" && job.mode !== "create" && rs.length <= 1 && <p className="rd-fail">⚠️ {reason}</p>}
      {note && <p className="err">{note}</p>}

      {/* Timings from the routes: approve = dry run + live write + up to 12 polls of Amazon's per-row answer (lib/apply.ts);
          create = an advertised-products report (lib/datadoe-sync exportCsv) then 5 writes, each dry run + live + poll (lib/create-campaign.ts). */}
      {job.mode === "create"
        ? <Waiting active={busy} title="Creating the campaign in Amazon" total={job.kind === "new_campaign" ? 90 : 50} steps={job.kind === "new_campaign" ? [
            { at: 0, text: "Asking Amazon which product these searches sell through" },
            { at: 25, text: "Creating the campaign, checked with Amazon first" },
            { at: 37, text: "Adding the ad group" },
            { at: 49, text: "Adding your product ad" },
            { at: 61, text: "Adding each winner as an exact keyword or product target" },
            { at: 73, text: "Blocking them in the old campaign so you don't pay twice" },
            { at: 85, text: "Saving it to your change log" },
          ] : [
            { at: 0, text: "Creating the campaign, checked with Amazon first" },
            { at: 12, text: job.kind === "rank" ? "Adding an ad group for each product" : "Adding the ad group" },
            { at: 24, text: "Adding your product ads" },
            { at: 36, text: job.kind === "rank" ? "Adding each search as an exact keyword at the bid shown" : "Targeting your own product pages" },
            { at: 46, text: "Saving it to your change log" },
          ]} />
        : direct
          ? <Waiting active={busy} title={`Making ${chosen.length} change${chosen.length === 1 ? "" : "s"} in Amazon`} total={30} steps={[
              { at: 0, text: "Checking these jobs still match today's numbers" },
              { at: 2, text: "Asking Amazon to check each change first (nothing changes yet)" },
              { at: 5, text: `Sending ${chosen.length === 1 ? "the change" : `all ${chosen.length} changes`} to Amazon` },
              { at: 8, text: "Waiting for Amazon's answer on each row" },
              { at: 24, text: "Saving each change to your change log with its undo" },
            ]} />
          : busy && <p className="fine" role="status">Saving your approval…</p>}
      {asking && !state && (
        <div className="tw-ask" role="group" aria-label="Why skip?">
          <p><b>Why skip this?</b> One tap, and I&apos;ll work more like you.</p>
          <div className="tw-reasons">
            {REASONS.map((r) => <button key={r.id} className="tw-reason" onClick={() => onSkip(r.id)}><span aria-hidden>{r.icon}</span> {r.label}</button>)}
          </div>
          <button className="linkbtn muted" onClick={() => onSkip()}>Just skip</button>
        </div>
      )}
    </li>
  );
}
