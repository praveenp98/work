"use client";
import { useState } from "react";
import { AgencyStart, SeatStepper, useSeats } from "@/components/agency/AgencyPlans";
import { AuditButton } from "@/components/home/AuditButton";
import { HireButton } from "@/components/home/HireButton";
import { ResellerStart } from "@/components/reseller/ResellerPlans";
import { ALL_PLANS_LINE, HIRE_LIST, planCards, type Period, type PlanCard } from "@/lib/plan-cards";
import { fmtLocal } from "@/lib/ppp";
import { PRICE } from "@/lib/pricing";
import type { Where } from "@/components/start/PlanPicker";

/**
 * /pricing: one chooser for all three plans (Dec 3, 2026). One Yearly / Monthly switch for the three cards; each card
 * keeps its plan's existing checkout path (Hire Rocco: the hire sheet; Reseller and Agency: their own start buttons,
 * the same ones /reseller and /agency use). Card text and prices come from lib/plan-cards.ts.
 */
export function PlanChooser({ google, resellerReady, agencyReady, where }: { google: boolean; resellerReady: boolean; agencyReady: boolean; where?: Where | null }) {
  const [period, setPeriod] = useState<Period>("annual");
  const yearly = period === "annual";
  const st = useSeats();
  const L = where?.local ?? null;
  const hireLocal = L ? { annual: fmtLocal(L.annual, L), monthly: fmtLocal(L.monthly, L), perMonthAnnual: fmtLocal(L.annual / 12, L) } : null;
  const cards = planCards(period, { seats: st.seats, hireLocal });

  const cta = (c: PlanCard) => {
    if (c.key === "full") {
      const price = yearly ? `${hireLocal?.annual ?? PRICE.annual}/yr` : `${hireLocal?.monthly ?? PRICE.monthly}/mo`;
      return (
        <>
          <HireButton google={google} price={price} label="Hire Rocco →" className="btn pc-cta" />
          <p className="pc-alt"><AuditButton google={google} /></p>
        </>
      );
    }
    if (c.key === "reseller") {
      const plan = yearly ? "reseller_annual" : "reseller_monthly";
      return (
        <>
          <ResellerStart google={google} ready={resellerReady} plan={plan} label="Start Rocco Reseller →" />
          <p className="pc-alt"><AuditButton google={google} tier="reseller" /></p>
        </>
      );
    }
    return (
      <>
        <div className="pch-seats"><span>Amazon accounts</span><SeatStepper s={st} /></div>
        <AgencyStart google={google} ready={agencyReady} plan={yearly ? "agency_annual" : "agency_monthly"} seats={st.seats} label="Start Rocco Agency →" />
        <p className="pc-alt"><a className="linkbtn h5-audit" href="/agency">Price table and FAQ for agencies →</a></p>
      </>
    );
  };

  return (
    <div className="pch">
      <div className="pc-toggle" role="radiogroup" aria-label="Billing for all plans">
        <button role="radio" aria-checked={yearly} className={yearly ? "on" : ""} onClick={() => setPeriod("annual")}>Yearly <em>2 months free</em></button>
        <button role="radio" aria-checked={!yearly} className={!yearly ? "on" : ""} onClick={() => setPeriod("monthly")}>Monthly</button>
      </div>
      <div className="pch-cards">
        {cards.map((c) => (
          <article key={c.key} className={`pch-card pch-${c.key}`} data-plan={c.key} aria-labelledby={`pch-${c.key}-name`}>
            {c.badge && <span className="pch-badge">{c.badge}</span>}
            <h2 className="pch-name" id={`pch-${c.key}-name`}>{c.name}</h2>
            <p className="pch-who">{c.who}</p>
            <p className="pch-price"><b>{c.price}</b><span>{c.per}</span></p>
            <p className="pch-bill">{c.bill}</p>
            <div className="pch-cta">{cta(c)}</div>
            <ul className="pch-feat">{c.features.map((f) => <li key={f}>{f}</li>)}</ul>
          </article>
        ))}
      </div>
      <p className="pch-all">🛡️ {ALL_PLANS_LINE}</p>
      <p className="pch-more"><a href="#compare">Not sure? Compare plans ↓</a></p>
      <p className="fine pc-local">{L ? `Hire Rocco local price for ${where!.name}, charged in ${L.currency} (list price ${HIRE_LIST}).` : where ? `Prices in USD. In ${where.name}? Checkout shows your price in your own currency, often lower.` : "Prices in USD; checkout shows your local price."} Secure checkout by Dodo Payments.</p>
    </div>
  );
}
