import type { Metadata } from "next";
import { offer } from "@/lib/offer";
import Link from "next/link";
import { AgencyPlans } from "@/components/agency/AgencyPlans";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { brandAdsLong } from "@/lib/brand-ads-copy";
import { googleOn } from "@/lib/google";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { agencyOn } from "@/lib/payments";
import { PRICE } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { AGENCY } from "@/lib/tier";

/**
 * /agency: Rocco Agency, per Amazon account for freelancers and agencies running 10+ client accounts (lib/tier.ts
 * AGENCY; Praveen, Dec 3, 2026). Server-rendered, indexable, Product + FAQ JSON-LD. The tracker comes from the layout.
 */
export const revalidate = 60;
const usd = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
const [B10, B25, B50] = AGENCY.bands;
const TITLE = "Rocco Agency: Amazon PPC and account management software for agencies, per account";
const DESC = `For Amazon ads freelancers and agencies running ${AGENCY.minSeats}+ client accounts. Everything in Hire Rocco on every account, one login, named approvals, a client report per account. From ${usd(B50.perMonthYearlyCents)}/account/month billed yearly.`;
export const metadata: Metadata = { title: TITLE, description: DESC, alternates: { canonical: "/agency" }, openGraph: { title: TITLE, description: DESC, url: `${SITE.url}/agency`, images: ["/opengraph-image"] } };

const WHAT: { ic: string; t: string; d: string }[] = [
  { ic: "☀️", t: "Every client's jobs, every morning", d: "For each Amazon account: wasted search terms to block, winners to harvest, bids and budgets to move, out-of-stock ads to pause, restock, Buy Box lost and aged stock. Ranked by dollars." },
  { ic: "✅", t: "Approve in one tap, made in Amazon", d: "You or a teammate approves; Rocco makes the change in Amazon and measures the result over the next two weeks. Nothing changes without an approval." },
  { ic: "👥", t: "One agency login, named approvals", d: "Your team signs in with Google. Switch between client accounts in one dashboard. Every change log line says who approved it." },
  { ic: "📄", t: "A client report per account", d: "Changes made, what was measured to work, what's next. Your agency's name on it. Open it each week and save it as a PDF for the client." },
  { ic: "🧾", t: "Change log and one-tap undo", d: "Every change is logged per account, with who approved it. Most changes can be undone in one tap; Rocco says which can't (a removal order, once Amazon starts it)." },
  { ic: "🎬", t: "Sponsored Brands ads for brand clients", d: brandAdsLong() },
  { ic: "🏷️", t: "Listings, A+ and Reseller jobs included", d: "Search terms, titles, bullets and text A+ with approval, plus Buy Box price match inside min/max and aged stock for wholesale clients." },
];

const FOR = [
  "Amazon ads freelancers and PPC agencies running 10 or more client accounts",
  "Agencies that want the daily account checks done by software, with a person approving",
  "Teams that need a record of who approved each change on each client",
  "Agencies that send clients a regular report and want it built from real changes and results",
];
const NOT_FOR = [
  "Anyone who wants a white-glove service. Rocco is software: no account manager, no onboarding calls, no strategy calls.",
  `Sponsored Display, or changing Sponsored Brands campaigns you built yourself. Rocco works on Sponsored Products and builds new Sponsored Brands ads.`,
  "Changes nobody looked at. By default every change waits for someone on your team to approve it; autopilot for ad jobs is opt-in per account and stays inside the guardrails.",
  "Marketplaces outside the US if you need live changes there today. Live changes are verified in the US so far; other marketplaces are in early access.",
  "Fewer than 10 accounts: Hire Rocco covers 3 accounts for one team.",
];

const FAQ = [
  { q: "How is Rocco Agency priced?", a: `Per Amazon account per month. ${AGENCY.minSeats}+ accounts: ${usd(B10.perMonthYearlyCents)} per account per month billed yearly (${usd(B10.monthlyCents)} monthly). 25+: ${usd(B25.perMonthYearlyCents)} (${usd(B25.monthlyCents)} monthly). 50+: ${usd(B50.perMonthYearlyCents)} (${usd(B50.monthlyCents)} monthly). The tier is set by how many accounts you pay for. Minimum ${AGENCY.minSeats} accounts.` },
  { q: "What counts as an Amazon account?", a: "Each Seller Central account in each marketplace you connect. A client selling in the US and Canada is two accounts." },
  { q: "What's included per account?", a: `Everything in Hire Rocco (${PRICE.short} for one team): ad jobs, Sponsored Brands ads Rocco builds, listing and A+ text with approval, restock, out-of-stock pauses, Buy Box and aged stock jobs, the change log and measured results. Plus one agency login across all clients and a client report per account.` },
  { q: "Can I add accounts later?", a: "Yes. From Account in your dashboard, add 5, 10 or 25 accounts. That's a second Rocco Agency subscription on the same billing period, priced at the tier of your new total. Removed accounts keep their seat for 30 days, so seats can't rotate through unlimited clients." },
  { q: "Is there an onboarding call?", a: "No. Rocco is self-serve: sign in with Google, pay, connect each client's Amazon with Amazon's own sign-in (about 2 minutes each). Help is by email at human@rocco.works, usually the same day." },
  { q: "Do my clients see Rocco?", a: "Only if you show them. The client report carries your agency's name. Each Amazon account is connected with Amazon's own sign-in; Rocco never sees a password." },
  { q: "What is the money-back guarantee?", a: `If Rocco isn't useful in your first ${GUARANTEE_DAYS} days, email human@rocco.works from the email you paid with and you get a full refund. No call, no forms.` },
];

export default function Page() {
  const google = googleOn();
  return (
    <section className="pr rs ag">
      <header className="pr-head">
        <span className="h5-kicker">For Amazon ads freelancers and agencies</span>
        <h1>Rocco Agency: every client account checked each morning. Your team approves.</h1>
        <p className="pr-sub">Running {AGENCY.minSeats}+ client accounts? Rocco lines up the jobs for each one, your team approves in one tap, and Rocco makes the change in Amazon. Priced per account.</p>
      </header>

      <AgencyPlans google={google} ready={agencyOn()} guaranteeDays={GUARANTEE_DAYS} />
      <p className="fine rs-center pr-all-link"><Link href="/pricing#plans">Compare all plans →</Link></p>

      <section className="pr-sec">
        <h2>Price per Amazon account</h2>
        <div className="ag-table-wrap">
          <table className="ag-table">
            <thead><tr><th>Accounts</th><th>Billed yearly</th><th>Billed monthly</th></tr></thead>
            <tbody>
              {AGENCY.bands.map((b) => (
                <tr key={b.min}><td>{b.min}+</td><td><b>{usd(b.perMonthYearlyCents)}</b>/account/mo<small>{usd(b.annualCents)}/account/yr</small></td><td><b>{usd(b.monthlyCents)}</b>/account/mo</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine rs-center">Minimum {AGENCY.minSeats} accounts. Example: 30 accounts yearly = 30 × {usd(B25.annualCents)} = {usd(30 * B25.annualCents)}/year.</p>
      </section>

      <section className="pr-sec">
        <h2>What you get</h2>
        <div className="rs-what">
          {WHAT.map((w) => (
            <div key={w.t} className="pr-group rs-item">
              <h3><span aria-hidden>{w.ic}</span> {w.t}</h3>
              <p>{w.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="pr-sec">
        <h2>Who it&apos;s for, and who it isn&apos;t</h2>
        <div className="pr-groups">
          <div className="pr-group"><h3>For</h3><ul>{FOR.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div className="pr-group rs-not"><h3>Not for</h3><ul>{NOT_FOR.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
      </section>

      <section className="pr-sec">
        <h2>How it starts</h2>
        <ol className="pr-steps">
          <li><span>1</span><b>Pick accounts and billing</b><p>Sign in with Google and pay on the secure checkout. No call.</p></li>
          <li><span>2</span><b>Connect each client</b><p>Amazon&apos;s own sign-in, about 2 minutes per account. Add teammates by email.</p></li>
          <li><span>3</span><b>Approve the morning jobs</b><p>Per client, in one dashboard. Rocco makes the changes and measures them.</p></li>
        </ol>
        <p className="fine rs-center">Fewer than {AGENCY.minSeats} accounts? <Link href="/pricing">Hire Rocco</Link> covers 3. Partner instead of buyer? <Link href="/partners/agencies">Agency partner program</Link>.</p>
      </section>

      <section className="pr-sec pr-faq">
        <h2>Questions</h2>
        <Faq items={FAQ} title={null} />
        <p className="fine">More in <Link href="/help">Help</Link>, or email <a href="mailto:human@rocco.works">human@rocco.works</a>.</p>
      </section>

      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: AGENCY.name, description: DESC, brand: { "@type": "Brand", name: "Rocco" }, offers: AGENCY.bands.flatMap((b) => [
        offer(`${b.min}+ accounts, yearly, per account`, b.annualCents, `${SITE.url}/agency`, "P1Y", "per Amazon account"),
        offer(`${b.min}+ accounts, monthly, per account`, b.monthlyCents, `${SITE.url}/agency`, "P1M", "per Amazon account"),
      ]) }} />
    </section>
  );
}
