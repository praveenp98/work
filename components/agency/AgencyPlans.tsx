"use client";
import { ConnectNote } from "@/components/home/HireButton";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { AGENCY, agencyPrice, cheaperAt } from "@/lib/tier";

/**
 * Rocco Agency price card (/agency): how many Amazon accounts (10–200), Yearly / Monthly, the per-account price band
 * and the total. Start: Google sign-up with intent=audit, the agency plan and seats (free first look) → at the first approval, Dodo checkout with quantity =
 * accounts. Google off: /api/hire returns the same link. Products not set (`ready` false): "opening soon", never a
 * broken link.
 */
const usd = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;

/**
 * The Rocco Agency start button (also used by the /pricing plan chooser): Google on → sign-up with intent=audit, the
 * plan and seats; Google off → /api/hire with the plan and seats; products not set → "opening very soon" note.
 */
export function AgencyStart({ google, ready, plan, seats, label, soon }: { google: boolean; ready: boolean; plan: "agency_annual" | "agency_monthly"; seats: number; label: string; soon?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const start = async () => {
    setBusy(true); setErr("");
    track("audit_clicked", { method: "email", tier: "agency", plan, seats });
    const d = (await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ intent: "audit", plan, seats }) }).then((r) => r.json()).catch(() => null)) as { url?: string; error?: string } | null;
    if (d?.url) { window.location.href = d.url; return; }
    setBusy(false); setErr(d?.error ?? "Couldn't open checkout. Try again, or email human@rocco.works.");
  };
  return (
    <>
      {!ready ? (
        <p className={`rs-soon${soon ? " on" : ""}`} role="status"><b>Opening very soon.</b> Want in first? Email a human at <a href="mailto:human@rocco.works?subject=Rocco%20Agency">human@rocco.works</a> and we&apos;ll tell you the day it opens.</p>
      ) : google ? (
        <a className="btn pc-cta" href={`/api/auth/google?intent=audit&plan=${plan}&seats=${seats}`} rel="nofollow" onClick={() => { setBusy(true); track("audit_clicked", { method: "google", tier: "agency", plan, seats }); }}>{busy ? "Opening Google…" : label}</a>
      ) : (
        <button className="btn pc-cta" disabled={busy} onClick={start}>{busy ? "One moment…" : label}</button>
      )}
      {err && <p className="tm-err" role="status">{err}</p>}
    </>
  );
}

/** −/number/+ for the number of Amazon accounts (10–200). The typed value stays as typed; `seats` is it clamped. */
export function useSeats(initial: number = AGENCY.minSeats) {
  const [raw, setRaw] = useState(String(initial));
  const seats = Math.max(AGENCY.minSeats, Math.min(AGENCY.maxSeats, Math.round(Number(raw)) || AGENCY.minSeats));
  const set = (v: number) => setRaw(String(Math.max(AGENCY.minSeats, Math.min(AGENCY.maxSeats, Math.round(v) || AGENCY.minSeats))));
  return { raw, setRaw, seats, set };
}
export function SeatStepper({ s }: { s: ReturnType<typeof useSeats> }) {
  return (
    <span className="ag-seats-row">
      <button type="button" className="ag-step" aria-label="Fewer accounts" onClick={() => s.set(s.seats - 1)} disabled={s.seats <= AGENCY.minSeats}>−</button>
      <input type="number" inputMode="numeric" min={AGENCY.minSeats} max={AGENCY.maxSeats} value={s.raw} onChange={(e) => s.setRaw(e.target.value.replace(/\D/g, "").slice(0, 3))} onBlur={() => s.setRaw(String(s.seats))} aria-label="Number of Amazon accounts" />
      <button type="button" className="ag-step" aria-label="More accounts" onClick={() => s.set(s.seats + 1)} disabled={s.seats >= AGENCY.maxSeats}>+</button>
    </span>
  );
}

export function AgencyPlans({ google, ready, guaranteeDays, soon }: { google: boolean; ready: boolean; guaranteeDays: number; soon?: boolean }) {
  // The typed value stays as typed (so "25" can be typed through "2"); the price uses it clamped to 10–200.
  const st = useSeats();
  const { seats } = st;
  const [yearly, setYearly] = useState(true);
  const billing = yearly ? "annual" : "monthly";
  const plan = yearly ? "agency_annual" : "agency_monthly";
  const p = agencyPrice(seats, billing);
  const label = "Connect your first Amazon account · free →";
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
          <SeatStepper s={st} />
          <input type="range" min={AGENCY.minSeats} max={AGENCY.maxSeats} value={seats} onChange={(e) => st.set(Number(e.target.value))} aria-label="Amazon accounts slider" />
        </label>
        <p className="pc-price"><b>{usd(p.perAccountMonth)}</b><span>/account/month</span></p>
        <p className="pc-bill">{p.band}+ accounts tier · {yearly ? <>total <b>{usd(p.total)}/year</b> ({usd(p.totalPerMonth)}/month, billed yearly)</> : <>total <b>{usd(p.total)}/month</b>, billed monthly</>}</p>
        {(() => { const up = cheaperAt(seats, billing); return up ? <p className="pc-bill"><b>{up.seats} accounts cost less in total ({usd(up.total)})</b>: <button className="linkbtn" onClick={() => st.set(up.seats)}>switch to {up.seats}</button></p> : null; })()}
        <AgencyStart google={google} ready={ready} plan={plan} seats={seats} label={label} soon={soon} />
        <p className="pc-alt"><ConnectNote /> · checkout for {seats} accounts opens at your first approval</p>
        <p className="pc-guarantee">🛡️ <b>Try it for {guaranteeDays} days on your client accounts.</b> Not useful? Every cent back, one email, no call, no forms.</p>
        <ul className="pc-quick"><li>✓ Minimum {AGENCY.minSeats} accounts</li><li>✓ Add accounts any time</li><li>✓ No onboarding call</li></ul>
      </div>
    </div>
  );
}
