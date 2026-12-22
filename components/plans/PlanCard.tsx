"use client";
import { useState } from "react";
import { ConnectNote } from "@/components/home/HireButton";
import { track } from "@/lib/analytics";
import { MAKEOVER } from "@/lib/makeover";
import { cleanLogSeats, LISTINGS, LOGS } from "@/lib/tier";

/**
 * Price card for the two smaller plans (Dec 21, 2026; lib/tier.ts LISTINGS / LOGS): Yearly / Monthly, and for Rocco
 * Logs how many Amazon accounts (min 5). Start = the free first look with the plan picked (Google sign-up or
 * /api/hire, like components/agency/AgencyPlans.tsx); checkout opens at the first paid step. Products not set in
 * Dodo (`ready` false): "opening soon", never a broken link.
 */
const usd = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
const usd2 = (c: number) => `$${(c / 100).toFixed(2).replace(/\.00$/, "")}`;

export function PlanCard({ kind, google, ready, soon }: { kind: "listings" | "logs"; google: boolean; ready: boolean; soon?: boolean }) {
  const [billing, setBilling] = useState<"annual" | "monthly">("annual");
  const [seats, setSeats] = useState<number>(LOGS.minSeats);
  const [lists, setLists] = useState<number>(LISTINGS.listings);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const P = kind === "listings" ? LISTINGS : LOGS;
  const n = kind === "logs" ? cleanLogSeats(seats) : 1;
  const plan = `${kind}_${billing}` as const;
  const per = billing === "annual" ? P.annualCents : P.monthlyCents;
  const total = per * n;
  const label = kind === "listings" ? "See my listing plan free" : "Start my change log free";
  const extra = kind === "listings" ? Math.max(0, lists - LISTINGS.listings) : 0;
  const extraMonthly = extra * LISTINGS.extraListingCents;

  const start = async () => {
    setBusy(true); setErr("");
    track("audit_clicked", { method: "email", tier: kind, plan, ...(kind === "logs" ? { seats: n } : {}) });
    const d = (await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ intent: "audit", plan, ...(kind === "logs" ? { seats: n } : {}) }) }).then((r) => r.json()).catch(() => null)) as { url?: string; error?: string } | null;
    if (d?.url) { window.location.href = d.url; return; }
    setBusy(false); setErr(d?.error ?? "Couldn't start. Try again, or email human@rocco.works.");
  };

  return (
    <div className="pl-card">
      <div className="pl-bill" role="radiogroup" aria-label="Billing">
        {(["annual", "monthly"] as const).map((b) => (
          <button key={b} type="button" role="radio" aria-checked={billing === b} className={billing === b ? "on" : ""} onClick={() => setBilling(b)}>{b === "annual" ? "Yearly, 2 months free" : "Monthly"}</button>
        ))}
      </div>
      {kind === "logs" && (
        <label className="pl-seats">Amazon accounts
          <span className="pl-step">
            <button type="button" aria-label="One fewer account" onClick={() => setSeats(Math.max(LOGS.minSeats, n - 1))} disabled={n <= LOGS.minSeats}>−</button>
            <input inputMode="numeric" value={seats} onChange={(e) => setSeats(Number(e.target.value.replace(/\D/g, "")) || LOGS.minSeats)} onBlur={() => setSeats(n)} aria-label="Amazon accounts" />
            <button type="button" aria-label="One more account" onClick={() => setSeats(n + 1)}>+</button>
          </span>
        </label>
      )}
      {kind === "listings" && (
        <label className="pl-seats">Listings Rocco plans each month
          <span className="pl-step">
            <button type="button" aria-label="One fewer listing" onClick={() => setLists(Math.max(LISTINGS.listings, lists - 1))} disabled={lists <= LISTINGS.listings}>−</button>
            <input inputMode="numeric" value={lists} onChange={(e) => setLists(Number(e.target.value.replace(/\D/g, "")) || LISTINGS.listings)} onBlur={() => setLists(Math.max(LISTINGS.listings, Math.min(500, lists)))} aria-label="Listings planned each month" />
            <button type="button" aria-label="One more listing" onClick={() => setLists(Math.min(500, lists + 1))}>+</button>
          </span>
        </label>
      )}
      <p className="pl-price">
        {/* Yearly shows the exact amount charged ($390 / $490), not a rounded monthly figure that doesn't multiply back (fix plan P0-10). */}
        <b>{usd(billing === "annual" ? P.annualCents : P.monthlyCents)}</b>
        <span>{kind === "logs" ? " per account" : ""}{billing === "annual" ? ` a year (${usd2(P.annualCents / 12)} a month)` : " a month"}</span>
      </p>
      <p className="fine pl-total">{billing === "annual" ? `${usd(total)} a year` : `${usd(total)} a month`}{kind === "logs" ? ` for ${n} accounts (minimum ${LOGS.minSeats})` : ""}{extra ? `, plus ${usd(extraMonthly)} a month for ${extra} extra listing${extra > 1 ? "s" : ""}` : ""}. 14-day money-back guarantee.</p>
      {kind === "listings" && (
        <ul className="pl-incl">
          <li><b>{LISTINGS.listings} listings planned every month</b>, your best sellers first. Each extra listing {usd(LISTINGS.extraListingCents)} a month{extra ? "; you add them from your dashboard after you start" : ""}.</li>
          <li><b>1 full makeover a month</b> for one product: listing images 2 to 7 and an A+ page. Unused ones carry over; more are ${MAKEOVER.priceUsd} each.</li>
          <li>Rewrite, keyword watch, AI shopping check and the change log, on every listing.</li>
        </ul>
      )}
      {!ready ? (
        <p className={`rs-soon${soon ? " on" : ""}`} role="status"><b>Opening very soon.</b> Want in first? Email <a href={`mailto:human@rocco.works?subject=${encodeURIComponent(P.name)}`}>human@rocco.works</a> and we&apos;ll tell you the day it opens.</p>
      ) : google ? (
        <a className="btn hire-cta" href={`/api/auth/google?intent=audit&plan=${plan}${kind === "logs" ? `&seats=${n}` : ""}`} rel="nofollow" onClick={() => { setBusy(true); track("audit_clicked", { method: "google", tier: kind, plan }); }}>{busy ? "Opening Google…" : label}</a>
      ) : (
        <button className="btn hire-cta" disabled={busy} onClick={start}>{busy ? "Setting up your free look…" : label}</button>
      )}
      {ready && <p className="fine pl-how">{kind === "listings" ? "Connect Amazon (read-only) and see this month's plan for your listings first. You pay when you put the first change live." : "Connect Amazon and see your change history first. You pay to keep the log running."}</p>}
      {err && <p className="tm-err" role="status">{err}</p>}
      {kind === "logs"
        ? <span className="fine connect-note">🔒 Secure connection through <b>DataDoe</b>, an Amazon-approved data partner · Rocco shows the change history Amazon already has free · you pay to keep the log running</span>
        : <ConnectNote />}
    </div>
  );
}
