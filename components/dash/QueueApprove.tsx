"use client";
import { useState } from "react";

/** Approve (or, for a proposer, put forward) one client's changes from the all-clients queue. */
export function QueueApprove({ token, brand, codes, propose }: { token: string; brand: string; codes: string[]; propose: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function go() {
    if (!window.confirm(`${propose ? "Put forward" : "Make"} ${codes.length} change${codes.length === 1 ? "" : "s"} for ${brand}?`)) return;
    setBusy(true); setMsg(null);
    const d = (await fetch("/api/w/approve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, brand, codes }) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string; proposed?: string[]; results?: { status: string }[] } | null;
    setBusy(false);
    if (!d?.ok) return setMsg({ ok: false, text: d?.error ?? "Couldn't reach Rocco. Try again." });
    if (d.proposed) return setMsg({ ok: true, text: `Put forward ${d.proposed.length}. An approver makes them.` });
    const made = d.results?.filter((r) => r.status === "applied").length ?? 0;
    setMsg({ ok: made > 0, text: `${made} made in Amazon${d.results && made < d.results.length ? `, ${d.results.length - made} need a look on the client's page` : ""}.` });
    if (made) setTimeout(() => window.location.reload(), 1500);
  }
  return (
    <div className="row" style={{ gap: 8, alignItems: "center" }}>
      <button className="btn small" disabled={busy} onClick={go}>{busy ? "Working…" : propose ? `Put forward ${codes.length}` : `Approve ${codes.length}`}</button>
      {msg && <span className={msg.ok ? "tm-ok" : "tm-err"} role="status">{msg.text}</span>}
    </div>
  );
}
