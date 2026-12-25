"use client";
import { useState } from "react";
import { track } from "@/lib/track";

/** The library's two prices, straight to checkout. Prices come from lib/pricing.ts through the page. */
export function BuyLibrary({ annual, monthly, signIn }: { annual: string; monthly: string; signIn: boolean }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function buy(plan: "annual" | "monthly") {
    setBusy(plan); setError("");
    track("hire_click", { plan: `tactics_${plan}` });
    const res = await fetch("/api/tactics/checkout", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ plan }) }).catch(() => null);
    const r = (await res?.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
    if (r?.ok && r.url) { location.assign(r.url); return; }
    setError(r?.error ?? "That didn't go through. Try again.");
    setBusy("");
  }
  return (
    <>
      <div className="tc-buy">
        <button className="btn" disabled={!!busy} onClick={() => buy("annual")}>{busy === "annual" ? "Opening checkout…" : `Open everything, ${annual} a year`}</button>
        <button className="tc-alt" disabled={!!busy} onClick={() => buy("monthly")}>{busy === "monthly" ? "Opening checkout…" : `or ${monthly} a month`}</button>
      </div>
      {error && <p className="tc-error" role="alert">{error}</p>}
      {signIn && <p className="fine">Already have it? <a href="/api/auth/google?intent=signin&to=tactics" rel="nofollow">Sign in</a> to open it here.</p>}
    </>
  );
}
