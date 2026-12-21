"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { track } from "@/lib/analytics";

type Plan = { id: string; summary: string; lines: string[] };

/**
 * Rocco Logs: "Put it back" for a change another tool made. Step 1 asks Rocco to build the reverse change and run
 * Amazon's free check (nothing changes). Step 2 is the normal approval: the same path as every Actions change
 * (checked again, made through the gateway, logged). A note is optional.
 */
export function PutBackButton({ token, id }: { token: string; id: string }) {
  const router = useRouter();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [account, setAccount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | "check" | "run">("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));

  async function check() {
    setBusy("check"); setErr(""); setMsg("");
    const d = await post("/api/w/log", { t: token, op: "putback", id });
    setBusy("");
    if (d.ok) { setPlan(d.plan); setAccount(d.account); track("log_putback_planned", {}); } else setErr(d.error ?? "Try again.");
  }
  async function run() {
    if (!plan) return;
    setBusy("run"); setErr("");
    if (note.trim()) await post("/api/w/log", { t: token, op: "note", id: plan.id, note });
    const d = await post("/api/w/actions", { t: token, account, op: "run", id: plan.id });
    setBusy("");
    if (d.ok) { setMsg(d.plan?.result ?? "Done in Amazon ✓"); setPlan(null); track("log_putback_done", {}); router.refresh(); } else setErr(d.error ?? "Amazon didn't take it. Try again.");
  }
  async function cancel() {
    if (plan) await post("/api/w/actions", { t: token, account, op: "cancel", id: plan.id });
    setPlan(null);
  }

  if (msg) return <p className="lg-pb-done" role="status">{msg}</p>;
  if (!plan) return (
    <span className="lg-pb">
      <button className="linkbtn" disabled={!!busy} onClick={check}>{busy === "check" ? "Checking with Amazon…" : "↩ Put it back"}</button>
      {err && <span className="err" role="alert"> {err}</span>}
    </span>
  );
  return (
    <div className="lg-pb-card">
      <p><b>{plan.summary}</b></p>
      <ul>{plan.lines.map((l) => <li key={l}>{l}</li>)}</ul>
      <p className="fine">Amazon&apos;s free check passed. Nothing has changed yet.</p>
      <label className="fine lg-pb-note">Note for the log (optional)
        <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Why it goes back" />
      </label>
      <div className="lg-pb-row">
        <button className="btn small" disabled={!!busy} onClick={run}>{busy === "run" ? "Putting it back in Amazon…" : "Approve: put it back"}</button>
        <button className="linkbtn" disabled={!!busy} onClick={cancel}>Cancel</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
