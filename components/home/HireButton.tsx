"use client";
import { useState } from "react";
import { track } from "@/lib/analytics";

/** Ask rocco.works for a checkout tagged with this browser's team (only on a real tap) and go there. */
export async function startHire(email?: string): Promise<void> {
  const d = (await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ email }) }).then((r) => r.json()).catch(() => null)) as { url?: string } | null;
  window.location.href = d?.url || "/pricing";
}

type Intent = { plan?: string; seats?: number; tier?: "reseller" };

/** Google sign-in that starts the free first look (lib/free-audit.ts) with the plan picked, if any. */
export const connectHref = (i: Intent = {}) => `/api/auth/google?intent=audit${i.tier ? `&tier=${i.tier}` : ""}${i.plan ? `&plan=${i.plan}` : ""}${i.seats ? `&seats=${i.seats}` : ""}`;

/** Without Google sign-in: create this browser's Rocco on the free first look, then go connect Amazon. */
export async function startConnect(i: Intent = {}): Promise<string | null> {
  const d = (await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ intent: "audit", ...i }) }).then((r) => r.json()).catch(() => null)) as { url?: string; error?: string } | null;
  if (d?.url) { window.location.href = d.url; return null; }
  return d?.error ?? "Couldn't start. Try again.";
}

/**
 * The main action everywhere (Dec 7): connect Amazon first, free. Sign in → connect Amazon through DataDoe → Rocco
 * loads the whole account read-only (jobs, history, profit, plan) → the seller pays at the first approval, on the
 * plan they picked here (plan/seats/tier ride along on the audit: lib/free-audit.ts noteAuditPlan).
 * `price` / `next` / `direct` are kept so older callers compile; checkout now opens at the first approval.
 */
export function HireButton({ label = "Connect your Amazon · free →", className = "btn hire-cta", google, plan, seats, tier }: { price?: string; next?: string; label?: string; className?: string; direct?: boolean; google?: boolean } & Intent) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const i = { plan, seats, tier };
  if (google) return <a className={className} href={connectHref(i)} rel="nofollow" data-track="audit_started" onClick={() => { setBusy(true); track("audit_clicked", { method: "google", ...(plan ? { plan } : {}) }); }}>{busy ? "Opening Google…" : label}</a>;
  return (
    <>
      <button className={className} disabled={busy} data-track="audit_started" onClick={async () => { setBusy(true); setErr(""); track("audit_clicked", { method: "email", ...(plan ? { plan } : {}) }); const e = await startConnect(i); if (e) { setBusy(false); setErr(e); } }}>{busy ? "One moment…" : label}</button>
      {err && <span className="err" role="status">{err}</span>}
    </>
  );
}

/** The trust line under every connect button: who the connection partner is, and what's free. */
export function ConnectNote({ className = "fine connect-note" }: { className?: string }) {
  return <span className={className}>🔒 Secure connection through <b>DataDoe</b>, an Amazon-approved data partner · Rocco reads everything free · you pay only when you approve the first change</span>;
}
