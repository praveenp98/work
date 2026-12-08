"use client";
import { useState } from "react";
import type { AutoRule, RuleKind } from "@/lib/controls";

const KIND_LABEL: Record<RuleKind, string> = { negative: "Negative keywords", bid: "Bid changes", budget: "Budget changes", pacing: "Budget pacing", placement: "Placement adjustments", ads_down: "Pause ads on out-of-stock items" };
const KINDS = Object.keys(KIND_LABEL) as RuleKind[];
type Acct = { id: string; name: string; pausedAt?: string; pausedBy?: string };
type Activity = Record<string, { total: number; today: number; last?: string }>;

const post = async (url: string, body: unknown) => (await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string; rules?: AutoRule[] } | null;

/**
 * Controls (owner and approvers): per-client pause, and auto-approve rules. Everything else waits for a tap.
 * Limits are clamped on the server to the hard caps (lib/amazon/caps.ts) whatever is typed here.
 */
export function ControlsCard({ token, accounts: a0, rules: r0, activity, canEdit }: { token: string; accounts: Acct[]; rules: AutoRule[]; activity: Activity; canEdit: boolean }) {
  const [accounts, setAccounts] = useState(a0);
  const [rules, setRules] = useState(r0);
  const [edit, setEdit] = useState<Partial<AutoRule> | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const name = (id: string) => (id === "*" ? "all accounts" : accounts.find((a) => a.id === id)?.name ?? "a removed account");

  async function pause(a: Acct, paused: boolean) {
    const d = await post("/api/w/pause", { t: token, accountId: a.id, paused });
    if (!d?.ok) return setMsg({ ok: false, text: d?.error ?? "Couldn't save. Try again." });
    setAccounts((L) => L.map((x) => (x.id === a.id ? { ...x, pausedAt: paused ? new Date().toISOString() : undefined, pausedBy: paused ? "you" : undefined } : x)));
    setMsg({ ok: true, text: paused ? `${a.name} is paused: Rocco makes no change there until you resume.` : `${a.name} is back on.` });
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const d = await post("/api/w/rules", { t: token, rule: edit });
    if (!d?.ok) return setMsg({ ok: false, text: d?.error ?? "Couldn't save. Try again." });
    setRules(d.rules ?? []); setEdit(null); setMsg({ ok: true, text: "Rule saved. It runs after tomorrow morning's check." });
  }
  async function remove(r: AutoRule) {
    const d = await post("/api/w/rules", { t: token, remove: r.id });
    if (!d?.ok) return setMsg({ ok: false, text: d?.error ?? "Couldn't delete. Try again." });
    setRules(d.rules ?? []); setMsg({ ok: true, text: `Deleted "${r.name}".` });
  }

  return (
    <div className="acc-card ctl">
      <h2>Controls</h2>
      <p className="fine">Every change waits for someone to approve it, unless a rule below approves it. Rules never go past Rocco&apos;s hard limits: bids ±20%, budgets up to double or +$200, 300 changes per account a day.</p>

      <h3>Pause a client</h3>
      {accounts.length ? <ul className="ctl-list">{accounts.map((a) => (
        <li key={a.id}><span><b>{a.name}</b>{a.pausedAt ? <> · <span className="tm-err">paused</span>{a.pausedBy ? ` by ${a.pausedBy}` : ""}</> : " · on"}</span>
          {canEdit && <button className="btn ghost small" onClick={() => pause(a, !a.pausedAt)}>{a.pausedAt ? "Resume" : "Pause"}</button>}</li>
      ))}</ul> : <p className="fine">No Amazon account connected yet.</p>}

      <h3>Auto-approve rules</h3>
      {rules.length ? <ul className="ctl-list">{rules.map((r) => (
        <li key={r.id}><span><b>{r.name}</b>{r.enabled ? "" : " (off)"} · {name(r.accountId)} · {r.kinds.map((k) => KIND_LABEL[k]).join(", ")} · {r.direction === "down" ? "cuts only" : `up to ±${Math.round(r.maxBidChangePct * 100)}% bids, +$${r.maxBudgetIncrease} budgets`} · max {r.maxPerDay}/day
          <br /><span className="fine">Made {activity[r.id]?.total ?? 0} change{activity[r.id]?.total === 1 ? "" : "s"} ({activity[r.id]?.today ?? 0} today){activity[r.id]?.last ? `, last ${new Date(activity[r.id].last!).toLocaleDateString()}` : ""} · set by {r.createdBy}</span></span>
          {canEdit && <span className="row" style={{ gap: 6 }}><button className="btn ghost small" onClick={() => setEdit(r)}>Edit</button><button className="btn ghost small" onClick={() => remove(r)}>Delete</button></span>}</li>
      ))}</ul> : <p className="fine">No rules: everything waits for a tap.</p>}

      {canEdit && !edit && <button className="btn ghost small" onClick={() => setEdit({ accountId: "*", kinds: ["negative"], direction: "down", maxBidChangePct: 0.2, maxBudgetIncrease: 50, maxPerDay: 25, enabled: true })}>Add a rule</button>}
      {edit && (
        <form className="ctl-form" onSubmit={save}>
          <label>Name <input className="input" maxLength={60} value={edit.name ?? ""} placeholder="e.g. Waste cuts for Client A" onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
          <label>Account <select className="input" value={edit.accountId} onChange={(e) => setEdit({ ...edit, accountId: e.target.value })}><option value="*">All accounts</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <fieldset><legend>Changes it approves</legend>{KINDS.map((k) => (
            <label key={k} className="ctl-chk"><input type="checkbox" checked={!!edit.kinds?.includes(k)} onChange={(e) => setEdit({ ...edit, kinds: e.target.checked ? [...(edit.kinds ?? []), k] : (edit.kinds ?? []).filter((x) => x !== k) })} /> {KIND_LABEL[k]}</label>
          ))}</fieldset>
          <label>Direction <select className="input" value={edit.direction} onChange={(e) => setEdit({ ...edit, direction: e.target.value as "down" | "any" })}><option value="down">Cuts only (lower bids and budgets, negatives)</option><option value="any">Raises too, within the limits below</option></select></label>
          {edit.direction === "any" && <>
            <label>Biggest bid change (%) <input className="input" type="number" min={1} max={20} value={Math.round((edit.maxBidChangePct ?? 0.2) * 100)} onChange={(e) => setEdit({ ...edit, maxBidChangePct: Number(e.target.value) / 100 })} /></label>
            <label>Biggest budget raise ($/day) <input className="input" type="number" min={0} max={200} value={edit.maxBudgetIncrease ?? 50} onChange={(e) => setEdit({ ...edit, maxBudgetIncrease: Number(e.target.value) })} /></label>
          </>}
          <label>Most changes a day <input className="input" type="number" min={1} max={100} value={edit.maxPerDay ?? 25} onChange={(e) => setEdit({ ...edit, maxPerDay: Number(e.target.value) })} /></label>
          <label className="ctl-chk"><input type="checkbox" checked={edit.enabled !== false} onChange={(e) => setEdit({ ...edit, enabled: e.target.checked })} /> On</label>
          <span className="row" style={{ gap: 8 }}><button className="btn small">Save rule</button><button type="button" className="btn ghost small" onClick={() => setEdit(null)}>Cancel</button></span>
          <p className="fine">Listing text, prices, new campaigns and removal orders always need a person.</p>
        </form>
      )}
      {msg && <p className={msg.ok ? "tm-ok" : "tm-err"} role="status">{msg.text}</p>}
    </div>
  );
}
