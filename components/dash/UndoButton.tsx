"use client";
import { useRouter } from "next/navigation";
import { officeAct } from "@/lib/client/office";
import { useState, useTransition } from "react";
import { Waiting } from "@/components/Waiting";
import { track } from "@/lib/analytics";

/** Change log: put a bid or budget back in Amazon (lib/undo.ts). */
export function UndoButton({ token, id, what }: { token: string; id: string; what: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState("");
  async function go() {
    if (!confirm(`Undo in Amazon: ${what}?`)) return;
    setBusy(true); setErr("");
    const d = await fetch("/api/w/undo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, id }) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));
    setBusy(false);
    if (d.ok) { track("change_undone", { auto: false }); officeAct("dock", `Undid ${what} in Amazon`); startTransition(() => router.refresh()); } else setErr(d.error ?? "Try again.");
  }
  return (
    <span className="undo">
      <button className="linkbtn" disabled={busy || pending} onClick={go}>{busy || pending ? "Undoing…" : "↩ Undo"}</button>
      {/* app/api/w/undo → lib/undo.ts: (a lookup for a negative's ID), dry run, live write; then the change log redraws. */}
      <Waiting active={busy || pending} title={`Undoing in Amazon: ${what}`} total={12} steps={[
        { at: 0, text: "Building the reverse change" },
        { at: 1, text: "Checking it with Amazon first (nothing changes yet)" },
        { at: 4, text: "Putting it back in Amazon" },
        { at: 7, text: "Logging the undo" },
        ...(pending && !busy ? [{ at: 0, text: "Loading the updated change log" }] : []),
      ]} />
      {err && <span className="err" role="alert"> {err}</span>}
    </span>
  );
}
