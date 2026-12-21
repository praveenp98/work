"use client";
import { useState } from "react";
import { Waiting } from "@/components/Waiting";

/** Approve (or, for a proposer, put forward) one client's changes from the all-clients queue. */
export function QueueApprove({ token, brand, codes, propose }: { token: string; brand: string; codes: string[]; propose: boolean }) {
  const [busy, setBusy] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function go() {
    if (!window.confirm(`${propose ? "Put forward" : "Make"} ${codes.length} change${codes.length === 1 ? "" : "s"} for ${brand}?`)) return;
    setBusy(true); setMsg(null);
    const d = (await fetch("/api/w/approve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, brand, codes }) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string; proposed?: string[]; results?: { status: string }[] } | null;
    if (!d?.ok || d.proposed || !d.results?.some((r) => r.status === "applied")) setBusy(false);
    if (!d?.ok) return setMsg({ ok: false, text: d?.error ?? "Couldn't reach Rocco. Try again." });
    if (d.proposed) return setMsg({ ok: true, text: `Put forward ${d.proposed.length}. An approver makes them.` });
    const made = d.results?.filter((r) => r.status === "applied").length ?? 0;
    setMsg({ ok: made > 0, text: `${made} made in Amazon${d.results && made < d.results.length ? `, ${d.results.length - made} need a look on the client's page` : ""}.` });
    if (made) { setReloading(true); setTimeout(() => window.location.reload(), 1500); }
  }
  // Same path as a job card's Approve (app/api/w/approve → lib/apply.ts): dry run, live write, up to 12 polls of Amazon's answer.
  const steps = propose
    ? [{ at: 0, text: "Saving what you put forward for an approver" }]
    : [
        { at: 0, text: "Checking these jobs still match today's numbers" },
        { at: 2, text: "Asking Amazon to check each change first (nothing changes yet)" },
        { at: 5, text: `Sending ${codes.length === 1 ? "the change" : `all ${codes.length} changes`} to Amazon` },
        { at: 8, text: "Waiting for Amazon's answer on each row" },
        { at: 24, text: "Saving each change to the change log with its undo" },
        ...(reloading ? [{ at: 0, text: "Loading the updated queue on this page" }] : []),
      ];
  return (
    <div>
      <div className="row" style={{ gap: 8, alignItems: "center" }}>
        <button className="btn small" disabled={busy} onClick={go}>{busy ? (propose ? "Saving…" : "Making…") : propose ? `Put forward ${codes.length}` : `Approve ${codes.length}`}</button>
        {msg && <span className={msg.ok ? "tm-ok" : "tm-err"} role="status">{msg.text}</span>}
      </div>
      {!propose && <Waiting active={busy} title={reloading ? "Done. Loading the updated queue" : `Making ${codes.length} change${codes.length === 1 ? "" : "s"} for ${brand}`} total={30} steps={steps} />}
    </div>
  );
}
