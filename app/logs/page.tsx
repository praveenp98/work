import type { Metadata } from "next";
import Link from "next/link";
import "../plans.css";
import { JsonLd } from "@/components/JsonLd";
import { PlanCard } from "@/components/plans/PlanCard";
import { googleOn } from "@/lib/google";
import { logsOn } from "@/lib/payments";
import { LISTINGS_PRICE, LOGS_PRICE } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { LOGS } from "@/lib/tier";

export const metadata: Metadata = {
  title: "Rocco Logs: one change log for every Amazon account and every tool",
  description: `Every change on your Amazon accounts in one log, whichever tool made it: Amazon's own ad history, a daily listing check, and Claude tools that report to Rocco. Filters, alerts, exports, AI-readable. ${LOGS_PRICE.monthly} per account a month, minimum ${LOGS.minSeats}.`,
  alternates: { canonical: "/logs" },
};
export const revalidate = 60;

/** Example only (made-up accounts): what the all-accounts log looks like. */
const EXAMPLE = [
  { at: "09:12", by: "Helium 10 via Claude", what: "Acme US · bid “steel tumbler” $1.10 → $1.45", st: "reported" },
  { at: "10:40", by: "Amazon ads history", what: "Kiva UK · campaign Auto-Bottles paused", st: "no tool claimed it", alert: true },
  { at: "11:05", by: "Rocco", what: "Acme US · negative exact “free tumbler”", st: "worked" },
  { at: "14:22", by: "Daily listing check", what: "Nook CA · bullet 3 changed", st: "seen" },
];

const FAQ = [
  { q: "What does it see?", a: "Four kinds of source. Amazon's own ad change history (Sponsored Products and Sponsored Brands: bids, budgets, targets, pauses; up to a year back on the first read). Settings snapshots about every two days, which also catch Sponsored Display, shown as \u201cseen between\u201d two dates. Listing, coupon, promotion and weekly A+ checks that spot changes made anywhere. And any tool you use through Claude: paste Rocco's instructions into one Claude Project once (or add the hook file in Claude Code), and every change made there is reported with who made it." },
  { q: "What can it miss?", a: "A change outside Claude that Amazon's data doesn't record and no tool reports. Settings changes show the two-day window they happened in, not the minute. A+ is checked weekly and shows that a page changed, not each word. Image changes and exact listing times need Brand Registry and come once that Amazon feed is switched on. The setup page lists exactly what's covered." },
  { q: "Is it readable by AI?", a: "Yes. Download the log as CSV, JSON or Markdown, or ask Claude through the Rocco connector: “what changed on Acme last week and did it work?”" },
  { q: "Can it put a change back?", a: "On Rocco Logs it shows what each setting was before, so you can put it back in the tool that changed it. On the plans where Rocco also makes changes (Hire Rocco, Rocco Agency), “Put it back” turns it into a change you approve, with Undo." },
  { q: "Does Rocco change anything?", a: "Not on Rocco Logs. It only reads and writes down." },
  { q: "One brand, not an agency?", a: `Rocco Listings (${LISTINGS_PRICE.monthly}/mo) includes the change log for your account, and so does every other Rocco plan.` },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ soon?: string }> }) {
  const sp = await searchParams;
  return (
    <section className="pl-page">
      <header className="pl-hero">
        <div>
          <span className="kicker">{LOGS.name}</span>
          <h1>Every change on every account, whichever tool made it.</h1>
          <p className="lede">Your team uses Claude, Helium 10, Amazon&apos;s own tools and a dozen tabs. Rocco writes all of it into one log per account, with who did it, what it was before, and whether it worked. Set it up once.</p>
          <PlanCard kind="logs" google={googleOn()} ready={logsOn()} soon={sp.soon === "1"} />
        </div>
        <div className="console pl-console" aria-label="Example log, made-up accounts">
          <header><span>all accounts · today</span><span>example, made-up accounts</span></header>
          {EXAMPLE.map((e) => (
            <div className="logline" key={e.at}>
              <time>{e.at}</time>
              <span><span className="by">{e.by}</span><br /><span className="now">{e.what}</span></span>
              <span className={e.alert ? "undo" : e.st === "worked" ? "ok" : ""}>{e.st}</span>
            </div>
          ))}
          <footer>Filter by account, tool, change type and result. Export CSV, JSON or Markdown.</footer>
        </div>
      </header>

      <div className="pl-gets">
        <div><b>One-time setup</b><p>Connect each Amazon account, paste Rocco&apos;s instructions into one Claude Project, done. <Link href="/logs/setup">See the setup</Link>.</p></div>
        <div><b>Alerts</b><p>A change no tool claimed, a budget cut, a paused campaign: flagged so someone looks before the client asks.</p></div>
        <div><b>Filters and sorts</b><p>By account, tool, change type, result and date, grouped by day or by account, with search.</p></div>
        <div><b>Monthly client report</b><p>What changed on each account this month and what it did, ready to send.</p></div>
      </div>

      <section className="pl-sec pl-faq">
        <h2>Questions</h2>
        {FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
      </section>
      <p className="fine">Want Rocco to make the changes too? <Link href="/agency">Rocco Agency</Link> includes the log on every account.</p>

      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: LOGS.name, description: metadata.description, brand: { "@type": "Brand", name: "Rocco" }, offers: [
        { "@type": "Offer", name: `${LOGS.name}, per account, yearly`, price: (LOGS.annualCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/logs` },
        { "@type": "Offer", name: `${LOGS.name}, per account, monthly`, price: (LOGS.monthlyCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/logs` },
      ] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </section>
  );
}
