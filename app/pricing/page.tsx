import type { Metadata } from "next";
import { offer } from "@/lib/offer";
import { LAUNCH_KIT } from "@/lib/tier";
import { MAKEOVER } from "@/lib/makeover";
import Link from "next/link";
import { visitorPricing } from "@/lib/ppp-server";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { PlanChooser } from "@/components/PlanChooser";
import { SpendCompare } from "@/components/SpendCompare";
import { Urgency } from "@/components/start/ValueCalc";
import { googleOn } from "@/lib/google";
import { agencyOn, resellerOn } from "@/lib/payments";
import { PLAN_NAME, PLAN_ORDER } from "@/lib/plan-cards";
import { COMPARE_ROWS } from "@/lib/plan-compare";
import { dollars, KIT_PRICE, LISTINGS_PRICE, LOGS_PRICE, PLAN, PRICE, RESELLER_PRICE } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { STATUS } from "@/lib/status";
import { AGENCY, LISTINGS, LOGS, RESELLER } from "@/lib/tier";

const AGENCY_FROM = dollars(Math.min(...AGENCY.bands.map((b) => b.perMonthYearlyCents)));

export const metadata: Metadata = {
  title: "Pricing: Rocco Reseller, Hire Rocco, Rocco Agency",
  description: `Three plans, one switch. Rocco Reseller for arbitrage and wholesale (${RESELLER_PRICE.monthly}/mo), Hire Rocco for brands and vendors (${PRICE.monthly}/mo or ${PRICE.annual}/yr), Rocco Agency per client account (from ${AGENCY_FROM}/account). ${PLAN.guaranteeDays}-day money-back guarantee.`,
  alternates: { canonical: "/pricing" },
};
export const revalidate = 60;

const STEPS = [
  { n: "1", t: "Pick a plan", d: "Sign up with Google, pick yearly or monthly. 1 minute." },
  { n: "2", t: "Connect Amazon, set your strategy", d: "Seller Central (plus Amazon Ads on Hire Rocco and Agency) on Amazon's own sign-in, then your targets and what never to cut. 3 minutes." },
  { n: "3", t: "Approve each morning", d: "First jobs usually within hours. Tap approve; I make the change." },
];

const FAQ = [
  { q: "Which plan is right for me?", a: `Arbitrage or wholesale, no ads: Rocco Reseller (Buy Box price match, aged stock, restock, profit per SKU, sourcing check). Brand owner running Sponsored Products: Hire Rocco, which also includes everything in Rocco Reseller. Agency or freelancer with ${AGENCY.minSeats}+ client accounts: Rocco Agency, priced per account. Upgrade from your dashboard any time.` },
  { q: "What happens after I pay?", a: "You connect Amazon in about 2 minutes (Seller Central, then Amazon Ads if your plan has ad jobs) with Amazon's own sign-in. I start reading right away; your first jobs usually show up within hours." },
  { q: "What do I need?", a: "Your Seller Central login as the primary user (or a user with all permissions), and your Amazon Ads login for Hire Rocco and Rocco Agency. Works with every Amazon marketplace DataDoe connects; changes verified live in the US so far, other marketplaces in early access. No Claude or other AI needed." },
  { q: "Can you change things in my account?", a: "Only what you approve. Tap approve and I make that change in Amazon: checked with Amazon first, logged, and undoable. Nothing changes on its own unless you switch on autopilot yourself (ad jobs, Hire Rocco and Rocco Agency)." },
  { q: "How many Amazon accounts?", a: `Hire Rocco and Rocco Reseller: 3 are included (each marketplace counts as one). Each extra account is +$49 a month, added from your dashboard. Rocco Agency: one per account you pay for, minimum ${AGENCY.minSeats}.` },
  { q: "Can my team use it?", a: "Yes, on every plan. Add teammates by email from your dashboard: they sign in with Google and land on the same Rocco. Every approval shows who made it. Remove someone anytime, or hand the whole Rocco over." },
  { q: "How does billing work?", a: `Hire Rocco: ${PRICE.line} Rocco Reseller: ${RESELLER_PRICE.line} Rocco Agency: per Amazon account, billed yearly or monthly. Cancel the renewal anytime from your receipt email or by writing to us.` },
  { q: "What is the money-back guarantee?", a: `On every plan: if you don't like the fixes I give you in your first ${PLAN.guaranteeDays} days, email human@rocco.works and you get a full refund, yearly or monthly. No call, no forms.` },
  { q: "Is there a free plan?", a: "No plan, but a free audit: connect one Amazon account and I read it once and show you the jobs I'd do, with their value. It's read-only: nothing changes in Amazon until you pick a plan. Daily checks and approvals come with the plan." },
];

export default async function Page() {
  return (
    <section className="pr pr-all">
      <header className="pr-head">
        <span className="h5-kicker">Three plans, one switch</span>
        <h1>Pick the Rocco that fits how you sell.</h1>
        <p className="pr-sub">Every morning I find what to fix, you approve, I make the change in Amazon and check it worked.</p>
      </header>

      <section id="plans" className="pr-plans-sec" aria-label="Plans">
        <PlanChooser google={googleOn()} resellerReady={resellerOn()} agencyReady={agencyOn()} where={await visitorPricing()} />
      </section>

      <section className="pr-sec" aria-label="Smaller plans">
        <h2>Just the listings, just the log, or one new product</h2>
        <div className="nt-grid">
          <Link href="/listings" className="nt-card">
            <span className="chip ai">{LISTINGS_PRICE.monthly}/mo or {LISTINGS_PRICE.annual}/yr</span>
            <h3>{LISTINGS.name}</h3>
            <p>{LISTINGS.listings} listings planned every month from Amazon&apos;s search data and the season (more at ${LISTINGS.extraListingCents / 100} each), plus one full makeover a month: images 2 to 7 and an A+ page. Each change waits for your yes; listing writes have {STATUS.listing_copy.note}. AI shopping check, change log. No ad jobs.</p>
            <b>See Rocco Listings</b>
          </Link>
          <Link href="/logs" className="nt-card">
            <span className="chip">{LOGS_PRICE.monthly} per account/mo, {LOGS.minSeats}+</span>
            <h3>{LOGS.name}</h3>
            <p>One change log for every account and every tool your team uses, with alerts, filters and exports. Read only.</p>
            <b>See Rocco Logs</b>
          </Link>
          <Link href="/launch" className="nt-card">
            <span className="chip">{KIT_PRICE} once</span>
            <h3>Launch kit</h3>
            <p>A product not on Amazon yet: listing copy, listing images and an A+ page from your photos, plus the free 90-day plan and checklist.</p>
            <b>See the launch kit</b>
          </Link>
        </div>
      </section>

      <Urgency />

      <section id="compare" className="pr-sec">
        <h2>Compare plans</h2>
        <div className="pch-cmp">
          <table className="cmp-t">
            <thead><tr><th scope="col">Feature</th>{PLAN_ORDER.map((k) => <th key={k} scope="col">{PLAN_NAME[k]}</th>)}</tr></thead>
            <tbody>
              {COMPARE_ROWS.map((r) => (
                <tr key={r.label}><th scope="row">{r.label}</th>{PLAN_ORDER.map((k) => <td key={k} data-label={PLAN_NAME[k]} className={r.cells[k] === "—" ? "no" : undefined}>{r.cells[k]}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine rs-center">More on each: <Link href="/reseller">Rocco Reseller</Link> · <Link href="/agency">Rocco Agency</Link> · <Link href="/help">Help</Link> · <a href="#plans">Back to plans ↑</a></p>
      </section>

      <section className="pr-sec">
        <h2>What happens after you pay</h2>
        <ol className="pr-steps">{STEPS.map((s) => <li key={s.n}><span>{s.n}</span><b>{s.t}</b><p>{s.d}</p></li>)}</ol>
      </section>

      <section className="pr-sec">
        <h2>Flat. Not a cut of your ad spend.</h2>
        <SpendCompare title="AI PPC tools that charge a % of ad spend get pricier as you grow. Rocco doesn't." />
        <p className="fine"><a href="/compare/dr-ppc">Rocco vs Dr. PPC, side by side →</a> · <a href="/compare">vs every other tool →</a></p>
      </section>

      <section className="pr-sec pr-faq">
        <h2>Questions</h2>
        <Faq items={FAQ} title={null} />
        <p className="fine">More answers in <a href="/help">Help</a>, or email <a href="mailto:human@rocco.works">human@rocco.works</a>.</p>
      </section>

      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: "Rocco", description: SITE.description, brand: { "@type": "Brand", name: "Rocco" }, offers: [
        offer("Hire Rocco, yearly", PLAN.annualCents, `${SITE.url}/pricing`, "P1Y"),
        offer("Hire Rocco, monthly", PLAN.monthlyCents, `${SITE.url}/pricing`, "P1M"),
        offer("Rocco Reseller, yearly", RESELLER.annualCents, `${SITE.url}/reseller`, "P1Y"),
        offer("Rocco Reseller, monthly", RESELLER.monthlyCents, `${SITE.url}/reseller`, "P1M"),
        offer("Rocco Listings, yearly", LISTINGS.annualCents, `${SITE.url}/listings`, "P1Y"),
        offer("Rocco Listings, monthly", LISTINGS.monthlyCents, `${SITE.url}/listings`, "P1M"),
        offer("Rocco Logs, per Amazon account per month", LOGS.monthlyCents, `${SITE.url}/logs`, "P1M", "per Amazon account"),
        offer("Rocco Logs, per Amazon account per year", LOGS.annualCents, `${SITE.url}/logs`, "P1Y", "per Amazon account"),
        offer("Launch kit, one time", LAUNCH_KIT.cents, `${SITE.url}/launch`),
        offer("A+ skill, per listing", MAKEOVER.priceUsd * 100, `${SITE.url}/aplus-skill`),
        { "@type": "AggregateOffer", name: "Rocco Agency, per Amazon account per month", lowPrice: (Math.min(...AGENCY.bands.map((b) => b.perMonthYearlyCents)) / 100).toFixed(2), highPrice: (Math.max(...AGENCY.bands.map((b) => b.monthlyCents)) / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/agency` },
      ] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </section>
  );
}
