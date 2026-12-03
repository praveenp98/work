import type { Metadata } from "next";
import { visitorPricing } from "@/lib/ppp-server";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { PricingPlans } from "@/components/PricingPlans";
import { SpendCompare } from "@/components/SpendCompare";
import { Urgency, ValueCalc } from "@/components/start/ValueCalc";
import { googleOn } from "@/lib/google";
import { PLAN, PRICE, RESELLER_PRICE } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { AGENCY } from "@/lib/tier";

export const metadata: Metadata = {
  title: "Pricing",
  description: `Hire Rocco, your AI Amazon manager. ${PRICE.line} Every morning: today's jobs, approved in one tap and made in Amazon.`,
  alternates: { canonical: "/pricing" },
};
export const revalidate = 60;

/** What's included, grouped the way a buyer thinks about it. */
const GROUPS: { t: string; ic: string; items: string[] }[] = [
  { t: "Every morning", ic: "☀️", items: ["Today's jobs, ranked by money, each with the reason", "One-tap restock, plus listing and Buy Box alerts", "A one-line brief: the most important thing today"] },
  { t: "Made in Amazon for you", ic: "✅", items: ["Block wasted searches, fix bids, move budgets", "New exact campaigns from searches that already sell", "Tidy campaigns: one naming system, one portfolio per product", "Every change checked first, logged and undoable"] },
  { t: "Gets sharper every week", ic: "🧠", items: ["Every change measured a week later", "Learns your style from what you skip and why", "Reads your account's history on day one", "Powered by Claude Opus 5.5, included (no AI plan of your own)"] },
  { t: "Your team, your way", ic: "💬", items: ["Teammates by email, every approval named", "Text me on iMessage, WhatsApp or Slack: questions answered from your account, approve with YES", "3 Amazon accounts, your currency, any marketplace (live changes verified in the US so far)"] },
];

const STEPS = [
  { n: "1", t: "Hire Rocco", d: "Sign up with Google, pick yearly or monthly. 1 minute." },
  { n: "2", t: "Connect Amazon, set your strategy", d: "Seller Central and Amazon Ads on Amazon's own sign-in, then profit or growth, your target, a budget limit, what never to cut. 3 minutes." },
  { n: "3", t: "Approve each morning", d: "First jobs usually within hours. Tap approve; I make the change." },
];

const FAQ = [
  { q: "What happens after I pay?", a: "You connect Amazon in about 2 minutes (Seller Central, then Amazon Ads) with Amazon's own sign-in. I start reading right away; your first jobs usually show up within hours." },
  { q: "What do I need?", a: "Your Seller Central login as the primary user (or a user with all permissions) and your Amazon Ads login. Works with every Amazon marketplace DataDoe connects; changes verified live in the US so far, other marketplaces in early access. No Claude or other AI needed." },
  { q: "Can you change things in my account?", a: "Only what you approve. Tap approve and I make that change in Amazon: checked with Amazon first, logged, and undoable. Nothing changes on its own unless you switch on autopilot yourself." },
  { q: "How many Amazon accounts?", a: "3 are included (each marketplace counts as one). Each extra account is +$49 a month, added from your dashboard. Agencies: same plan, add accounts as you go." },
  { q: "Can my team use it?", a: "Yes. Add teammates by email from your dashboard: they sign in with Google and land on the same Rocco. Every approval shows who made it. Remove someone anytime, or hand the whole Rocco over." },
  { q: "How does billing work?", a: `${PRICE.line} Cancel the renewal anytime from your receipt email or by writing to us.` },
  { q: "What is the money-back guarantee?", a: `If you don't like the fixes I give you in your first ${PLAN.guaranteeDays} days, email human@rocco.works and you get a full refund, yearly or monthly. No call, no forms.` },
  { q: "I sell arbitrage or wholesale. Which plan?", a: `Rocco Reseller: ${RESELLER_PRICE.line} It covers Buy Box price matches inside your min and max, aged stock, restock, stranded alerts, profit per SKU and a sourcing ROI check. No ad, listing or A+ work. Details at rocco.works/reseller.` },
  { q: "Is there a free plan?", a: "No plan, but a free audit: connect one Amazon account and I read it once and show you the jobs I'd do, with their value. It's read-only: nothing changes in Amazon until you hire me. Daily checks and approvals come with the plan." },
];

export default async function Page() {
  return (
    <section className="pr">
      <header className="pr-head">
        <span className="h5-kicker">Real work without the fluff</span>
        <h1>Hire Rocco. Or Rocco Reseller for arbitrage and wholesale.</h1>
        <p className="pr-sub">I find what to fix, you approve, I make the change in Amazon and check it worked.</p>
        <Urgency />
      </header>

      <PricingPlans google={googleOn()} annual={PRICE.annual} monthly={PRICE.monthly} perMonthAnnual={PRICE.perMonthAnnual} guaranteeDays={PLAN.guaranteeDays} where={await visitorPricing()} />

      <section className="pr-sec">
        <h2>Everything that&apos;s included</h2>
        <div className="pr-groups">
          {GROUPS.map((g) => (
            <div key={g.t} className="pr-group">
              <h3><span aria-hidden>{g.ic}</span> {g.t}</h3>
              <ul>{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="pr-sec">
        <h2>What happens after you pay</h2>
        <ol className="pr-steps">{STEPS.map((s) => <li key={s.n}><span>{s.n}</span><b>{s.t}</b><p>{s.d}</p></li>)}</ol>
      </section>

      <section className="pr-sec pr-second" aria-label="Rocco Reseller">
        <h2>For arbitrage and wholesale sellers</h2>
        <p>Don&apos;t run ads or own the brand? A smaller plan that covers your stock and prices.</p>
        <div className="pr-second-card">
          <p className="pc-name">Rocco Reseller</p>
          <p className="pr-second-price"><b>{RESELLER_PRICE.monthly}</b>/month, or {RESELLER_PRICE.annual}/year (2 months free)</p>
          <ul>
            <li>Buy Box lost: one-tap price match inside your min and max</li>
            <li>Aged stock before storage fees, restock in one tap</li>
            <li>Out of stock and stranded alerts, profit per SKU</li>
            <li>Sourcing check: ASINs + buy cost → fees, profit and ROI</li>
          </ul>
          <p className="fine">No ad jobs, listing copy, A+ or images. Same {PLAN.guaranteeDays}-day money-back guarantee.</p>
          <a className="btn" href="/reseller">See Rocco Reseller →</a>
        </div>
      </section>

      {/* Rocco Agency (lib/tier.ts AGENCY), third card, add-only. */}
      <section className="pr-sec pr-second" aria-label="Rocco Agency">
        <h2>For agencies with 10+ client accounts</h2>
        <p>Running Amazon ads for clients? Priced per Amazon account.</p>
        <div className="pr-second-card">
          <p className="pc-name">Rocco Agency</p>
          <p className="pr-second-price">from <b>${AGENCY.bands[2].perMonthYearlyCents / 100}</b>/account/month billed yearly</p>
          <ul>
            <li>{AGENCY.bands.map((b) => `${b.min}+ accounts: $${b.perMonthYearlyCents / 100}`).join(" · ")} per account/mo, yearly</li>
            <li>Everything in Hire Rocco on every account</li>
            <li>One agency login, named approvals, a client report per account</li>
          </ul>
          <p className="fine">Minimum {AGENCY.minSeats} accounts. Self-serve, no onboarding call. Same {PLAN.guaranteeDays}-day money-back guarantee.</p>
          <a className="btn" href="/agency">See Rocco Agency →</a>
        </div>
      </section>

      <section className="pr-sec">
        <h2>Flat. Not a cut of your ad spend.</h2>
        <SpendCompare title="AI PPC tools that charge a % of ad spend get pricier as you grow. Rocco doesn't." />
        <p className="fine"><a href="/compare/dr-ppc">Rocco vs Dr. PPC, side by side →</a> · <a href="/compare">vs every other tool →</a></p>
      </section>

      <section className="pr-sec">
        <h2>What it&apos;s worth</h2>
        <ValueCalc />
      </section>

      <section className="pr-sec pr-faq">
        <h2>Questions</h2>
        <Faq items={FAQ} title={null} />
        <p className="fine">More answers in <a href="/help">Help</a>, or email <a href="mailto:human@rocco.works">human@rocco.works</a>.</p>
      </section>

      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: "Rocco", description: SITE.description, brand: { "@type": "Brand", name: "Rocco" }, offers: [{ "@type": "Offer", name: "Yearly", price: (PLAN.annualCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/pricing` }, { "@type": "Offer", name: "Monthly", price: (PLAN.monthlyCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/pricing` }] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </section>
  );
}
