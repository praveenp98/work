"use client";
import { useState } from "react";
import Link from "next/link";
import { track } from "@/lib/analytics";
import { HireButton } from "@/components/home/HireButton";

/**
 * /preview/home (proposed homepage, Dec 3): the three plans side by side with one Yearly / Monthly switch.
 * Every number comes from the page (lib/pricing.ts, lib/tier.ts). Each button goes to that plan's existing checkout path:
 *  - Hire Rocco: HireButton (sign-up sheet → Dodo checkout), same as /pricing.
 *  - Rocco Reseller: the same path as components/reseller/ResellerPlans (Google sign-up with the plan, or /api/hire).
 *  - Rocco Agency: the same path as components/agency/AgencyPlans with the minimum accounts; more accounts on /agency.
 * Products not set in Dodo yet (`ready` false): "Opening very soon" with a link to the plan page, never a broken link.
 */
type Card = { annual: string; monthly: string; perMonthAnnual: string };
type Agency = { minSeats: number; fromYearly: string; fromMonthly: string; bands: string };

export function StoryPlans({ google, hire, reseller, agency, guaranteeDays, resellerReady, agencyReady }: {
  google: boolean; hire: Card & { from: string }; reseller: Card; agency: Agency; guaranteeDays: number; resellerReady: boolean; agencyReady: boolean;
}) {
  const [yearly, setYearly] = useState(true);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const rPlan = yearly ? "reseller_annual" : "reseller_monthly";
  const aPlan = yearly ? "agency_annual" : "agency_monthly";
  const seats = agency.minSeats;

  const start = async (tier: "reseller" | "agency", plan: string, extra: Record<string, unknown> = {}) => {
    setBusy(tier); setErr("");
    track("audit_clicked", { method: "email", tier, plan, ...extra, from: "preview_home" });
    const d = (await fetch("/api/hire", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ intent: "audit", ...(tier === "reseller" ? { tier } : {}), plan, ...extra }) }).then((r) => r.json()).catch(() => null)) as { url?: string; error?: string } | null;
    if (d?.url) { window.location.href = d.url; return; }
    setBusy(""); setErr(d?.error ?? "Couldn't start. Try again, or email human@rocco.works.");
  };

  const soon = (href: string) => <p className="sv-soon" role="status"><b>Opening very soon.</b> <Link href={href}>Details →</Link></p>;

  return (
    <div className="sv-plans">
      <div className="pc-toggle" role="radiogroup" aria-label="Billing">
        <button role="radio" aria-checked={yearly} className={yearly ? "on" : ""} onClick={() => setYearly(true)}>Yearly <em>2 months free</em></button>
        <button role="radio" aria-checked={!yearly} className={!yearly ? "on" : ""} onClick={() => setYearly(false)}>Monthly</button>
      </div>

      <div className="sv-cards">
        <article className="sv-card">
          <p className="sv-for">Arbitrage &amp; wholesale</p>
          <h3>Rocco Reseller</h3>
          <p className="sv-price"><b>{yearly ? reseller.perMonthAnnual : reseller.monthly}</b><span>/month</span></p>
          <p className="sv-bill">{yearly ? `${reseller.annual} billed yearly` : "billed monthly · cancel anytime"}</p>
          <ul>
            <li>Buy Box lost: price match inside your min and max</li>
            <li>Aged stock before storage fees</li>
            <li>One-tap restock, stranded alerts, profit per SKU</li>
            <li>Sourcing check: fees, profit and ROI</li>
          </ul>
          {!resellerReady ? soon("/reseller") : google ? (
            <a className="btn ghost sv-cta" href={`/api/auth/google?intent=audit&tier=reseller&plan=${rPlan}`} rel="nofollow" onClick={() => { setBusy("reseller"); track("audit_clicked", { method: "google", tier: "reseller", plan: rPlan, from: "preview_home" }); }}>{busy === "reseller" ? "Opening Google…" : "Connect Amazon · free →"}</a>
          ) : (
            <button className="btn ghost sv-cta" disabled={!!busy} onClick={() => start("reseller", rPlan)}>{busy === "reseller" ? "One moment…" : "Connect Amazon · free →"}</button>
          )}
          <p className="fine sv-note">No ad, listing or A+ work. <Link href="/reseller">More →</Link></p>
        </article>

        <article className="sv-card sv-main">
          <span className="sv-badge">For brands &amp; vendors</span>
          <p className="sv-for">Sponsored Products + Seller Central</p>
          <h3>Hire Rocco</h3>
          <p className="sv-price"><b>{yearly ? hire.perMonthAnnual : hire.monthly}</b><span>/month</span></p>
          <p className="sv-bill">{yearly ? `${hire.annual} billed yearly` : "billed monthly · cancel anytime"}</p>
          <ul>
            <li>Every morning: today&apos;s jobs, ranked by dollars</li>
            <li>Search terms, bids, budgets, new exact campaigns</li>
            <li>Restock, listing text and A+ with your approval</li>
            <li>Everything in Rocco Reseller too</li>
            <li>Whole team, 3 Amazon accounts</li>
          </ul>
          <HireButton google={google} price={yearly ? `${hire.annual}/yr` : `${hire.monthly}/mo`} plan={yearly ? "annual" : "monthly"} label="Connect your Amazon · free →" className="btn hire-cta sv-cta" />
          <p className="fine sv-note">Flat price. Not a cut of your ad spend. <Link href="/pricing">More →</Link></p>
        </article>

        <article className="sv-card">
          <p className="sv-for">Agencies, {agency.minSeats}+ client accounts</p>
          <h3>Rocco Agency</h3>
          <p className="sv-price"><small>from</small><b>{yearly ? agency.fromYearly : agency.fromMonthly}</b><span>/account/mo</span></p>
          <p className="sv-bill">{yearly ? "billed yearly" : "billed monthly"} · {agency.bands}</p>
          <ul>
            <li>Everything in Hire Rocco on every account</li>
            <li>One agency login, named approvals</li>
            <li>A client report per account, your agency&apos;s name on it</li>
            <li>Minimum {agency.minSeats} accounts, add more any time</li>
          </ul>
          {!agencyReady ? soon("/agency") : google ? (
            <a className="btn ghost sv-cta" href={`/api/auth/google?intent=audit&plan=${aPlan}&seats=${seats}`} rel="nofollow" onClick={() => { setBusy("agency"); track("audit_clicked", { method: "google", tier: "agency", plan: aPlan, seats, from: "preview_home" }); }}>{busy === "agency" ? "Opening Google…" : "Connect Amazon · free →"}</a>
          ) : (
            <button className="btn ghost sv-cta" disabled={!!busy} onClick={() => start("agency", aPlan, { seats })}>{busy === "agency" ? "One moment…" : "Connect Amazon · free →"}</button>
          )}
          <p className="fine sv-note">More accounts? <Link href="/agency">Pick the number →</Link></p>
        </article>
      </div>
      {err && <p className="tm-err" role="status">{err}</p>}
      <p className="sv-guarantee">🛡️ <b>Every plan: {guaranteeDays}-day money-back guarantee.</b> Not useful? Every cent back, one email, no call, no forms. Cancel anytime. Secure checkout by Dodo Payments.</p>
    </div>
  );
}
