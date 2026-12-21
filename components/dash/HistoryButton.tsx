"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Waiting } from "@/components/Waiting";

// lib/history.ts importHistory: the change-history export and the campaign-names export in parallel (polled every 5 s),
// then one short Claude read of how the account was run. The route allows 5 minutes.
const STEPS = [
  { at: 0, text: "Asking Amazon for this account's change history and campaign names" },
  { at: 5, text: "Waiting for Amazon to build both reports (a big account takes longer)" },
  { at: 60, text: "Counting what was changed by hand and by rules" },
  { at: 65, text: "Writing my read of how the account was run" },
];

/** One-time "Before Rocco" read for an account connected before it ran on its own. */
export function HistoryButton({ token, account }: { token: string; account: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/w/history", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account }) }).then((x) => (x.status === 504 ? { ok: false, timeout: true } : x.json())).catch(() => ({ ok: false, error: "No connection. Check your internet and try again." }));
    if (r.ok) startTransition(() => { router.refresh(); setBusy(false); }); else if (r.timeout) { setErr("Amazon is slow today. If it doesn't show up in a few minutes, tap again."); setBusy(false); } else { setErr(r.error || "Something went wrong. Try again in a minute."); setBusy(false); }
  };
  if (busy || pending) return <Waiting active title={pending ? "Done. Loading your history on this page" : "Reading your account's history"} total={80} lateText="A big account's history can take a few minutes. You can leave this page; it'll be here when you're back." steps={pending ? [...STEPS, { at: 0, text: "Loading your history on this page" }] : STEPS} />;
  return (
    <div>
      <button type="button" className="btn" onClick={go}>Read my account&apos;s history →</button>
      {err && <p className="log-err" role="alert">{err}</p>}
    </div>
  );
}
