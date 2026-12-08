import type { Metadata } from "next";
import Link from "next/link";
import { HireButton } from "@/components/home/HireButton";
import { AuditButton } from "@/components/home/AuditButton";
import { StoryPlans } from "@/components/preview/StoryPlans";
import { googleOn } from "@/lib/google";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { agencyOn, resellerOn } from "@/lib/payments";
import { PRICE, RESELLER_PRICE } from "@/lib/pricing";
import { AGENCY } from "@/lib/tier";
import "./story.css";

/**
 * PROPOSED homepage (Praveen, Dec 3: "someone landing on rocco.works understands everything in 1 minute and goes
 * directly to pay"). Preview only: noindex, not in the sitemap or llms.txt, nothing links here. The live homepage
 * (app/page.tsx) is unchanged. Copy, reasons and what changes if approved: docs/STORY-REVAMP.md.
 * Seven short sections, ~60 seconds of scrolling. Server-rendered; client JS only for the buttons and the plan switch.
 * The hackathon tracker comes from the root layout.
 */
export const revalidate = 60;
export const metadata: Metadata = {
  title: { absolute: "Rocco: homepage preview" },
  description: "Proposed homepage, preview only.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

const usd = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
const [A10, , A50] = AGENCY.bands;

/** Section 2: typical leaks. Plain descriptions, no statistics. */
const LEAKS: { ic: string; t: string; d: string; fix: string }[] = [
  { ic: "✂️", t: "Searches that click but never buy", d: "You pay for every click. Some searches collect clicks for weeks and never turn into an order.", fix: "Rocco finds them and blocks them in one tap." },
  { ic: "📉", t: "Bids that overspend", d: "A bid set months ago keeps paying top price on a search that no longer earns it, while winners sit starved.", fix: "Rocco moves bids down or up, capped and explained." },
  { ic: "📦", t: "Running out of stock", d: "Out of stock means no sales until the next shipment lands, and your spot in search can slip while you wait.", fix: "Rocco warns early and lines up the restock." },
  { ic: "🏷️", t: "Losing the Buy Box", d: "Another seller undercuts you or an offer goes inactive, and sales stop on a listing that looks fine.", fix: "Rocco flags it, says why, and matches inside your min and max." },
];

/** Section 4: the first 14 days. */
const DAYS: { d: string; t: string; p: string }[] = [
  { d: "Day 0", t: "Connect and set your goal", p: "Pay, connect Amazon in about 2 minutes, tell Rocco profit or growth, your target ACoS and a budget limit. A first look at your listings and Amazon's own issue flags shows right away while your history loads." },
  { d: "Day 1", t: "First jobs", p: "Usually within hours of connecting. Each job has the reason and a dollar estimate. Approve what you agree with, skip the rest and say why." },
  { d: "Day 14", t: "First measured results", p: "Rocco judges each change once it has two weeks of data and tells you if it worked. Something got worse? Undo it, or let Rocco undo it for you." },
  { d: `Day ${GUARANTEE_DAYS}`, t: "Decide", p: `Keep going, or email human@rocco.works for every cent back. ${GUARANTEE_DAYS}-day money-back guarantee, no call, no forms.` },
];

/** Section 6: why it's safe. */
const TRUST: { ic: string; t: string; d: string }[] = [
  { ic: "🔐", t: "Official Amazon data", d: "You sign in on Amazon's own page through DataDoe, an Amazon-approved data partner. No scraping. Rocco never sees your password." },
  { ic: "👍", t: "Nothing changes without you", d: "By default every change waits for your tap. Autopilot is off until you switch it on. Each change is checked with Amazon first." },
  { ic: "↩️", t: "Logged and undoable", d: "Every change is in the log with who approved it. Bids, budgets and listing text undo in one tap; Rocco tells you before you approve anything that can't." },
  { ic: "🛡️", t: `${GUARANTEE_DAYS}-day money back, cancel anytime`, d: "Not useful? One email, every cent back. Cancel the renewal whenever you like." },
  { ic: "🧰", t: "Self-serve software", d: "No sales call, no onboarding call. A human answers email at human@rocco.works, usually the same day." },
  { ic: "🌱", t: "Early access, said plainly", d: "Rocco is new. Live changes are verified in the US so far; other marketplaces are in early access. Results vary by account. Not affiliated with Amazon." },
];

export default function PreviewHome() {
  const google = googleOn();
  return (
    <div className="sv">
      {/* 1. Hero (0–5s): who, promise, price, two buttons, routes for resellers and agencies. */}
      <section className="sv-sec sv-hero" aria-labelledby="sv-h1">
        <div className="sv-hero-copy">
          <span className="h5-kicker">For brand owners spending $3,000+ a month on Sponsored Products</span>
          <h1 id="sv-h1">Your Amazon ads, managed every morning. You just tap approve.</h1>
          <p className="sv-lede">Rocco finds where your Amazon account leaks money, lines up the fixes each morning with a dollar estimate, and makes each one in Amazon when you approve it.</p>
          <p className="sv-priceline"><b>{PRICE.annual}/year</b> or <b>{PRICE.monthly}/month</b> · {GUARANTEE_DAYS}-day money-back guarantee · cancel anytime</p>
          <div className="sv-ctas">
            <HireButton google={google} label="Connect your Amazon · free →" className="btn hire-cta" />
            <AuditButton google={google} className="btn ghost sv-audit" />
          </div>
          <p className="fine sv-under">Free first look: connect Amazon, see the jobs Rocco would do. Read-only, no card.</p>
          <p className="sv-routes">
            <Link href="/reseller">Arbitrage or wholesale? <b>Rocco Reseller, {RESELLER_PRICE.from} →</b></Link>
            <Link href="/agency">Agency with {AGENCY.minSeats}+ client accounts? <b>Rocco Agency →</b></Link>
          </p>
        </div>
        <div className="sv-hero-vis" aria-label="Sample of Rocco's morning jobs, made-up numbers">
          <div className="lh sv-board">
            <div className="lh-chrome" aria-hidden><span /><span /><span /><em>rocco.works · Today <small>sample account · made-up numbers</small></em></div>
            <div className="lh-jobs">
              <div className="lh-h"><b>Today&apos;s work</b><span className="lh-saved">3 jobs · ~$1,480/mo</span></div>
              <div className="lh-job s-done"><span className="lh-ic" aria-hidden>✂️</span><div><b>Block 6 searches that waste money</b><small>Clicks, no orders · ~$310/mo</small></div><span className="lh-btn">✓ Done in Amazon</span></div>
              <div className="lh-job s-open"><span className="lh-ic" aria-hidden>🌱</span><div><b>Exact campaign for 4 searches that sell</b><small>12 orders at 14% ACoS · ~$640/mo</small></div><span className="lh-btn">Approve</span></div>
              <div className="lh-job s-open"><span className="lh-ic" aria-hidden>📦</span><div><b>Restock Bamboo Board 3-pack</b><small>Runs out in 9 days · ~$530/mo of sales</small></div><span className="lh-btn">Approve</span></div>
            </div>
          </div>
        </div>
        <a className="sv-next" href="#problem">The story in 60 seconds ↓</a>
      </section>

      {/* 2. The problem (5–15s): typical leaks, no statistics. */}
      <section className="sv-sec sv-soft" id="problem" aria-labelledby="sv-h2">
        <div className="sv-head">
          <span className="kicker">The problem</span>
          <h2 className="sv-h" id="sv-h2">Every Amazon account leaks a little money every day.</h2>
          <p className="sv-sub">Nobody has time to check every search term, bid and stock level each morning. These are the usual leaks:</p>
        </div>
        <ul className="sv-leaks">
          {LEAKS.map((l) => (
            <li key={l.t}>
              <span className="sv-ic" aria-hidden>{l.ic}</span>
              <b>{l.t}</b>
              <p>{l.d}</p>
              <p className="sv-fix">{l.fix}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. How it works (15–30s): 3 steps, each with a small visual. */}
      <section className="sv-sec" id="how" aria-labelledby="sv-h3">
        <div className="sv-head">
          <span className="kicker">How it works</span>
          <h2 className="sv-h" id="sv-h3">Connect once. Approve each morning.</h2>
        </div>
        <ol className="sv-steps">
          <li>
            <span className="sv-n">1</span>
            <b>Connect Amazon</b>
            <p>About 2 minutes on Amazon&apos;s own sign-in. Official data only. Nothing changes until you approve.</p>
            <div className="sv-mini sv-connect" aria-hidden>
              <span>✓ Seller Central</span><span>✓ Amazon Ads</span><small>via DataDoe · your password stays with Amazon</small>
            </div>
          </li>
          <li>
            <span className="sv-n">2</span>
            <b>Rocco lines up the jobs</b>
            <p>Every morning: the few jobs worth doing, ranked by dollars, each with the reason.</p>
            <div className="sv-mini" aria-hidden>
              <div className="lh-job s-open"><span className="lh-ic">📉</span><div><b>Lower 3 bids that overspend</b><small>ACoS 52% vs 30% target · ~$180/mo</small></div><span className="lh-btn">Approve</span></div>
              <small className="sv-sample">sample · made-up numbers</small>
            </div>
          </li>
          <li>
            <span className="sv-n">3</span>
            <b>You tap approve. Rocco makes the change.</b>
            <p>Made in Amazon, logged, undoable, measured over two weeks. Prefer hands-off? Switch on autopilot inside your limits.</p>
            <div className="sv-mini sv-log" aria-hidden>
              <span className="sv-log-ok">✓ Done in Amazon</span>
              <small>You approved · logged · check in 7 days · <u>Undo</u></small>
              <small className="sv-sample">sample</small>
            </div>
          </li>
        </ol>
      </section>

      {/* 4. What can happen (30–40s): the first 14 days. */}
      <section className="sv-sec sv-soft" aria-labelledby="sv-h4">
        <div className="sv-head">
          <span className="kicker">What happens next</span>
          <h2 className="sv-h" id="sv-h4">Your first {GUARANTEE_DAYS} days.</h2>
        </div>
        <ol className="sv-days">
          {DAYS.map((x) => <li key={x.d}><span className="sv-day">{x.d}</span><b>{x.t}</b><p>{x.p}</p></li>)}
        </ol>
        <p className="fine sv-honest">Early access: Rocco is new and results vary by account. We&apos;ll show real, dated results here as soon as the first accounts have them.</p>
      </section>

      {/* 5. Choose your plan (40–55s): same constants as /pricing, each button to its existing checkout path. */}
      <section className="sv-sec" id="price" aria-labelledby="sv-h5">
        <div className="sv-head">
          <span className="kicker">Choose your plan</span>
          <h2 className="sv-h" id="sv-h5">Pick the one that fits. Start today.</h2>
        </div>
        <StoryPlans
          google={google}
          hire={{ annual: PRICE.annual, monthly: PRICE.monthly, perMonthAnnual: PRICE.perMonthAnnual, from: PRICE.from }}
          reseller={{ annual: RESELLER_PRICE.annual, monthly: RESELLER_PRICE.monthly, perMonthAnnual: RESELLER_PRICE.perMonthAnnual }}
          agency={{ minSeats: AGENCY.minSeats, fromYearly: usd(A10.perMonthYearlyCents), fromMonthly: usd(A10.monthlyCents), bands: `${usd(A50.perMonthYearlyCents)} at ${A50.min}+ yearly` }}
          guaranteeDays={GUARANTEE_DAYS}
          resellerReady={resellerOn()}
          agencyReady={agencyOn()}
        />
      </section>

      {/* 6. Trust (55–60s). */}
      <section className="sv-sec sv-soft" aria-labelledby="sv-h6">
        <div className="sv-head">
          <span className="kicker">Why it&apos;s safe</span>
          <h2 className="sv-h" id="sv-h6">Your account, your call.</h2>
        </div>
        <ul className="sv-trust">
          {TRUST.map((t) => <li key={t.t}><span className="sv-ic" aria-hidden>{t.ic}</span><b>{t.t}</b><p>{t.d}</p></li>)}
        </ul>
      </section>

      {/* 7. Footer CTA. */}
      <section className="sv-sec sv-end" aria-labelledby="sv-h7">
        <h2 className="sv-h" id="sv-h7">Put Rocco to work tomorrow morning.</h2>
        <p className="sv-sub">{PRICE.annual}/year or {PRICE.monthly}/month. {GUARANTEE_DAYS} days to decide, every cent back if it isn&apos;t useful.</p>
        <HireButton google={google} label="Connect your Amazon · free →" className="btn hire-cta sv-big" />
        <p className="sv-end-alt">Not sure yet? <AuditButton google={google} /> <span className="fine">Read-only, no card.</span></p>
        <p className="fine">Not affiliated with Amazon.</p>
      </section>
    </div>
  );
}
