"use client";
import { useState } from "react";

/** Tick a 90-day plan step done on a saved kit (app/api/w/launch-kit op "done"). Saves right away; undo by unticking. */
export function DoneTick({ token, kit, step, initial }: { token: string; kit: string; step: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <label className="lk-tickdone">
      <input type="checkbox" checked={on} disabled={busy} onChange={async (e) => {
        const next = e.target.checked;
        setOn(next); setBusy(true); setErr("");
        const r = await fetch("/api/w/launch-kit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, op: "done", id: kit, step, done: next }) }).then((x) => x.json()).catch(() => ({ ok: false }));
        setBusy(false);
        if (!r.ok) { setOn(!next); setErr("Couldn't save. Try again."); }
      }} />
      {busy ? "Saving…" : on ? "Done" : "Mark done"}
      {err && <span className="lk-err" role="alert"> {err}</span>}
    </label>
  );
}
