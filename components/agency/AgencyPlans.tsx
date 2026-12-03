"use client";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { AGENCY, agencyPrice } from "@/lib/tier";

/**
 * Rocco Agency price card (/agency): how many Amazon accounts (10–200), Yearly / Monthly, the per-account price band
 * and the total. Start: Google sign-up with intent=hire, the agency plan and seats → Dodo checkout with quantity =
 * accounts. Google off: /api/hire returns the same link. Products not set (`ready` false): "opening soon", never a
 * broken link.
 */
const usd = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;

export function AgencyPlans({ google, ready, guaranteeDays, soon }: { google: boolean; ready: boolean; guaranteeDays: number; soon?: boolean }) {
  // The typed value stays as typed (so "25" can be typed through "2"); the price uses it clamped to 10–200.
  const [raw, setRaw] = useState("10");
  const seats = Math.max(AGENCY.minSeats, Math.min(AGENCY.maxSeats, Math.round(Number(raw)) || AGENCY.minSeats));
  const [yearly, setYearly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const billing = yearly ? "annual" : "monthly";
  const plan = yearly ? "agency_annual" : "agency_monthly";
  const p = agencyPrice(seats, billing);
  const set = (v: number) => setRaw(String(Math.max(AGENCY.minSeats, Math.min(AGENCY.maxSeats, Math.round(v) || AGENCY.minSeats))));
  const label = `Start Rocco Agency · ${seats} accounts →`;
  const start = async () => {
    setBusy(true); setErr("");
    track("signup_started", { method: "email", tier: "agency", plan, seats });
    const d = (await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ plan, seats }) }).then((r) => r.json()).catch(() => null)) as { url?: string; error?: string } | null;
    if (d?.url) { window.location.href = d.url; return; }
    setBusy(false); setErr(d?.error ?? "Couldn't open checkout. Try again, or email human@rocco.works.");
  };
  return (
    <div className="pc ag-pc" id="start">
      <div className="pc-toggle" role="radiogroup" aria-label="Billing">
        <button role="radio" aria-checked={yearly} className={yearly ? "on" : ""} onClick={() => setYearly(true)}>Yearly <em>save ~17%</em></button>
        <button role="radio" aria-checked={!yearly} className={!yearly ? "on" : ""} onClick={() => setYearly(false)}>Monthly</button>
      </div>
      <div className="pc-card">
        <p className="pc-name">Rocco Agency</p>
        <label className="ag-seats">
          <span>Amazon accounts</span>
          <span className="ag-seats-row">
            <button type="button" className="ag-step" aria-label="Fewer accounts" onClick={() => set(seats - 1)} disabled={seats <= AGENCY.minSeats}>−</button>
            <input type="number" inputMode="numeric" min={AGENCY.minSeats} max={AGENCY.maxSeats} value={raw} onChange={(e) => setRaw(e.target.value.replace(/\D/g, "").slice(0, 3))} onBlur={() => setRaw(String(seats))} aria-label="Number of Amazon accounts" />
            <button type="button" className="ag-step" aria-label="More accounts" onClick={() => set(seats + 1)} disabled={seats >= AGENCY.maxSeats}>+</button>
          </span>
          <input type="range" min={AGENCY.minSeats} max={AGENCY.maxSeats} value={seats} onChange={(e) => set(Number(e.target.value))} aria-label="Amazon accounts slider" />
        </label>
        <p className="pc-price"><b>{usd(p.perAccountMonth)}</b><span>/account/month</span></p>
        <p className="pc-bill">{p.band}+ accounts tier · {yearly ? <>total <b>{usd(p.total)}/year</b> ({usd(p.totalPerMonth)}/month, billed yearly)</> : <>total <b>{usd(p.total)}/month</b>, billed monthly</>}</p>
        {!ready ? (
          <p className={`rs-soon${soon ? " on" : ""}`} role="status"><b>Opening very soon.</b> Want in first? Email a human at <a href="mailto:human@rocco.works?subject=Rocco%20Agency">human@rocco.works</a> and we&apos;ll tell you the day it opens.</p>
        ) : google ? (
          <a className="btn pc-cta" href={`/api/auth/google?intent=hire&plan=${plan}&seats=${seats}`} rel="nofollow" onClick={() => { setBusy(true); track("signup_started", { method: "google", tier: "agency", plan, seats }); }}>{busy ? "Opening Google…" : label}</a>
        ) : (
          <button className="btn pc-cta" disabled={busy} onClick={start}>{busy ? "Opening checkout…" : label}</button>
        )}
        {err && <p className="tm-err" role="status">{err}</p>}
        <p className="pc-guarantee">🛡️ <b>Try it for {guaranteeDays} days on your client accounts.</b> Not useful? Every cent back, one email, no call, no forms.</p>
        <ul className="pc-quick"><li>✓ Minimum {AGENCY.minSeats} accounts</li><li>✓ Add accounts any time</li><li>✓ No onboarding call</li></ul>
      </div>
    </div>
  );
}
