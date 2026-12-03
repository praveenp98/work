import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { ResellerSourcing } from "@/components/dash/ResellerSourcing";
import { PUBLIC_SOURCING, VERDICT } from "@/lib/reseller";
import { publicSourcingOn } from "@/lib/public-sourcing";
import { MAGNETS } from "@/lib/magnets";
import { RESELLER_PRICE } from "@/lib/pricing";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { SITE } from "@/lib/site";

/**
 * Free sourcing ROI check, no login (Dec 3, 2026, item 19; docs/RESELLER.md). Server-rendered SEO page + the same
 * checker as the in-app /w/<token>/sourcing (components/dash/ResellerSourcing free mode → /api/free/sourcing).
 * Official Amazon APIs only (competitive summary + fee estimate through DataDoe), on ROCCO_PUBLIC_SOURCING_ACCOUNT.
 * Unset (Dec 3: no own/client account powers public tools): a noindex "coming soon" page, hidden from /free, the
 * sitemap and llms.txt (lib/public-sourcing.ts).
 * Not in the lead-magnet framework (lib/magnets.ts): those read uploaded reports in the browser; this one needs a
 * live Amazon read on the server.
 */
export const dynamic = "force-dynamic"; // the "coming soon" page follows the env var
const TITLE = "Free Amazon sourcing ROI calculator: Buy Box price, FBA fees, profit and ROI";
const DESC = `Paste up to ${PUBLIC_SOURCING.lines} ASINs with your buy cost. Get the current Buy Box price and Amazon's own FBA fee estimate, then profit, margin, ROI and a buy / thin / skip verdict per unit. Free, no login, US marketplace.`;
export function generateMetadata(): Metadata {
  if (!publicSourcingOn()) return { title: "Free sourcing ROI check: coming soon", description: "Rocco's free sourcing ROI check for Amazon resellers is coming soon. Meanwhile, see Rocco Reseller or the other free tools.", robots: { index: false, follow: true } };
  return { title: TITLE, description: DESC, alternates: { canonical: "/free/sourcing-roi-check" }, openGraph: { title: TITLE, description: DESC, url: `${SITE.url}/free/sourcing-roi-check` } };
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
const FAQ = [
  { q: "Where do the prices and fees come from?", a: "From Amazon's own APIs (the Selling Partner API's competitive summary and fee estimate), read through DataDoe. The sell price is the current Buy Box (featured offer) price including shipping; with no Buy Box, the lowest new offer. Fees are Amazon's estimate at that price for FBA: referral fee plus fulfilment fee." },
  { q: "How is ROI worked out?", a: `Profit per unit = sell price − Amazon fees − buy cost − prep − inbound shipping. ROI = profit ÷ (buy cost + prep + shipping). Margin = profit ÷ sell price. Verdict: Buy at ${pct(VERDICT.buyRoi)}+ ROI and at least $${VERDICT.buyProfit} a unit, Skip when it loses money or ROI is under ${pct(VERDICT.skipRoi)}, Thin in between.` },
  { q: "Why no sales rank or sales estimate?", a: "Amazon's official pricing and fee APIs don't give sales rank or velocity for products you don't sell, and Rocco doesn't scrape Amazon or use Keepa. Check demand yourself before you buy, and check you're allowed to sell the brand." },
  { q: "What isn't included in the fees?", a: "Monthly storage, aged-inventory surcharges, returns, taxes and inbound placement fees. They depend on how long units sit and how you ship in." },
  { q: "Is there a limit?", a: `${PUBLIC_SOURCING.lines} ASINs per check and ${PUBLIC_SOURCING.perIpDay} checks a day, US marketplace. Rocco Reseller checks up to 50 ASINs at a time, 10 times a day, in your own marketplace.` },
  { q: "Do you keep my list?", a: "No. The ASINs and costs are used for this one check and not saved." },
];

export default function Page() {
  if (!publicSourcingOn()) return <ComingSoon />;
  return (
    <section className="rs-free">
      <div>
        <span className="h5-kicker">Free tool · no login</span>
        <h1>Sourcing ROI check for Amazon FBA</h1>
        <p className="muted" style={{ fontSize: 18, margin: 0 }}>Bring the ASINs you&apos;re thinking of buying and what you&apos;d pay. Rocco asks Amazon for today&apos;s Buy Box price and its own FBA fee estimate, then shows profit, margin and ROI per unit, with a verdict. Up to {PUBLIC_SOURCING.lines} at a time, US marketplace.</p>
      </div>
      <ResellerSourcing free />
      <div className="answer-cta">
        <p><b>Sourcing in bulk, or already selling?</b> Rocco Reseller checks up to 50 ASINs at a time, watches the Buy Box on your stock with a one-tap price match inside your own min/max, and flags aged stock before Amazon&apos;s surcharges. {RESELLER_PRICE.from}, {GUARANTEE_DAYS}-day money-back guarantee. <Link href="/reseller">See Rocco Reseller →</Link></p>
      </div>
      <Faq items={FAQ} title="Questions" />
      <p className="fine">{SITE.disclaimer}</p>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: "Rocco sourcing ROI check", url: `${SITE.url}/free/sourcing-roi-check`, description: DESC, applicationCategory: "BusinessApplication", operatingSystem: "Web", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: { "@type": "Organization", name: SITE.name, url: SITE.url } }} />
    </section>
  );
}

/** While no public account is set: a friendly note, links to Rocco Reseller and the other free tools. Not indexed. */
function ComingSoon() {
  return (
    <section className="rs-free">
      <div>
        <span className="h5-kicker">Free tool · coming soon</span>
        <h1>Free sourcing ROI check: coming soon</h1>
        <p className="muted" style={{ fontSize: 18, margin: 0 }}>A free, no-login check of the ASINs you&apos;re thinking of buying: Buy Box price, Amazon&apos;s FBA fee estimate, profit and ROI per unit. It isn&apos;t open yet.</p>
      </div>
      <div className="answer-cta">
        <p><b>Need it today?</b> Rocco Reseller has the sourcing check built in: up to 50 ASINs at a time in your own marketplace, plus Buy Box price matches inside your min/max and aged stock alerts. {RESELLER_PRICE.from}, {GUARANTEE_DAYS}-day money-back guarantee. <Link href="/reseller">See Rocco Reseller →</Link></p>
      </div>
      <h2 style={{ fontSize: 24, margin: "8px 0 0" }}>Free tools you can use now</h2>
      <ul className="rs-soon-list">
        {MAGNETS.slice(0, 5).map((m) => <li key={m.slug}><Link href={`/free/${m.slug}`}>{m.name}</Link></li>)}
      </ul>
      <p><Link href="/free">All free tools →</Link></p>
      <p className="fine">{SITE.disclaimer}</p>
    </section>
  );
}
