"use client";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { AuditButton } from "@/components/home/AuditButton";

/**
 * Rocco Reseller price card (/reseller, /pricing): Yearly / Monthly switch, one CTA, the guarantee under it.
 * Google on: sign up with intent=hire and the reseller plan, straight to its Dodo checkout. Google off: /api/hire with
 * the plan returns the checkout link. Products not set in Dodo yet (`ready` false): a plain "coming soon" note with
 * the human email, never a broken link.
 */
/**
 * The Rocco Reseller start button (also used by the /pricing plan chooser): Google on → sign-up with intent=hire and
 * the plan; Google off → /api/hire with the plan; products not set → "opening very soon" note.
 */
export function ResellerStart({ google, ready, plan, label, soon }: { google: boolean; ready: boolean; plan: "reseller_annual" | "reseller_monthly"; label: string; soon?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const start = async () => {
    setBusy(true); setErr("");
    track("signup_started", { method: "email", tier: "reseller", plan });
    const d = (await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ plan }) }).then((r) => r.json()).catch(() => null)) as { url?: string; error?: string } | null;
    if (d?.url) { window.location.href = d.url; return; }
    setBusy(false); setErr(d?.error ?? "Couldn't open checkout. Try again, or email human@rocco.works.");
  };
  return (
    <>
      {!ready ? (
        <p className={`rs-soon${soon ? " on" : ""}`} role="status"><b>Opening very soon.</b> Want in first? Email a human at <a href="mailto:human@rocco.works?subject=Rocco%20Reseller">human@rocco.works</a> and we&apos;ll tell you the day it opens.</p>
      ) : google ? (
        <a className="btn pc-cta" href={`/api/auth/google?intent=hire&plan=${plan}`} rel="nofollow" onClick={() => { setBusy(true); track("signup_started", { method: "google", tier: "reseller", plan }); }}>{busy ? "Opening Google…" : label}</a>
      ) : (
        <button className="btn pc-cta" disabled={busy} onClick={start}>{busy ? "Opening checkout…" : label}</button>
      )}
      {err && <p className="tm-err" role="status">{err}</p>}
    </>
  );
}

export function ResellerPlans({ google, ready, annual, monthly, perMonthAnnual, guaranteeDays, soon, compact }: { google: boolean; ready: boolean; annual: string; monthly: string; perMonthAnnual: string; guaranteeDays: number; soon?: boolean; compact?: boolean }) {
  const [yearly, setYearly] = useState(true);
  const plan = yearly ? "reseller_annual" : "reseller_monthly";
  const label = `Start Rocco Reseller · ${yearly ? `${annual}/yr` : `${monthly}/mo`} →`;
  return (
    <div className="pc rs-pc" id="start">
      <div className="pc-toggle" role="radiogroup" aria-label="Billing">
        <button role="radio" aria-checked={yearly} className={yearly ? "on" : ""} onClick={() => setYearly(true)}>Yearly <em>2 months free</em></button>
        <button role="radio" aria-checked={!yearly} className={!yearly ? "on" : ""} onClick={() => setYearly(false)}>Monthly</button>
      </div>
      <div className={`pc-card${compact ? " rs-small" : ""}`}>
        <p className="pc-name">Rocco Reseller</p>
        <p className="pc-price"><b>{yearly ? perMonthAnnual : monthly}</b><span>/month</span></p>
        <p className="pc-bill">{yearly ? `${annual} billed yearly · 2 months free` : "billed monthly · cancel anytime"}</p>
        <ResellerStart google={google} ready={ready} plan={plan} label={label} soon={soon} />
        <p className="pc-alt"><AuditButton google={google} tier="reseller" /></p>
        <p className="pc-guarantee">🛡️ <b>Try it for {guaranteeDays} days on your own account.</b> Not useful? Every cent back, one email, no call, no forms.</p>
        <ul className="pc-quick"><li>✓ Seller Central only, no Ads needed</li><li>✓ You approve every price change</li><li>✓ Cancel anytime</li></ul>
      </div>
    </div>
  );
}
