"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Waiting, type WaitStep } from "@/components/Waiting";

/* lib/extra-data.ts loadExtra: health = 1 DataDoe export, vendor = 3 in parallel, brand defense = the Brand Analytics
   export (the biggest table). Each export is posted, then polled every 5 s (lib/datadoe-sync.ts exportCsv). */
const STEPS: Record<"health" | "vendor" | "defense", { total: number; steps: WaitStep[] }> = {
  health: { total: 60, steps: [{ at: 0, text: "Asking Amazon for your account health report" }, { at: 5, text: "Waiting for Amazon to build the report" }, { at: 50, text: "Reading the alerts and the numbers Amazon judges you on" }] },
  vendor: { total: 90, steps: [{ at: 0, text: "Asking Amazon for purchase orders, remittances and your vendor list" }, { at: 5, text: "Waiting for Amazon to build all three reports" }, { at: 75, text: "Matching orders to payments" }] },
  defense: { total: 150, steps: [{ at: 0, text: "Asking Amazon for Brand Analytics: who shows up on your searches" }, { at: 5, text: "Waiting for Amazon to build the report (it is the biggest one)" }, { at: 130, text: "Finding the searches for your brand where competitors take clicks" }] },
};

/** "Check now" for the Health / Vendor / Brand defense pages: one DataDoe export, then the page redraws. */
export function ExtraCheck({ token, accountId, kind, label = "Check now", force = true }: { token: string; accountId: string; kind: "health" | "vendor" | "defense"; label?: string; force?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    const r = await fetch("/api/w/extra", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, accountId, kind, force }) }).then((x) => x.json()).catch(() => ({ ok: false }));
    setBusy(false);
    if (!r.ok) setErr(r.error ?? "Try again in a minute.");
    startTransition(() => router.refresh());
  }
  return (
    <span className="xc">
      <button className="btn small ghost" disabled={busy || pending} onClick={go}>{busy || pending ? "Checking…" : label}</button>
      {err && <span className="fine err" role="status"> {err}</span>}
      <Waiting active={busy || pending} title={pending && !busy ? "Done. Loading the result on this page" : "Checking with Amazon"} total={STEPS[kind].total} steps={[...STEPS[kind].steps, ...(pending && !busy ? [{ at: 0, text: "Loading the result on this page" }] : [])]} />
    </span>
  );
}
