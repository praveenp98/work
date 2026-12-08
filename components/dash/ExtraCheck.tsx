"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** "Check now" for the Health / Vendor / Brand defense pages: one DataDoe export, then the page redraws. */
export function ExtraCheck({ token, accountId, kind, label = "Check now", force = true }: { token: string; accountId: string; kind: "health" | "vendor" | "defense"; label?: string; force?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    const r = await fetch("/api/w/extra", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, accountId, kind, force }) }).then((x) => x.json()).catch(() => ({ ok: false }));
    setBusy(false);
    if (!r.ok) setErr(r.error ?? "Try again in a minute.");
    router.refresh();
  }
  return (
    <span className="xc">
      <button className="btn small ghost" disabled={busy} onClick={go}>{busy ? "Asking Amazon (up to 3 minutes)…" : label}</button>
      {err && <span className="fine err" role="status"> {err}</span>}
    </span>
  );
}
