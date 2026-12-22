import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { ResellerPlans } from "@/components/reseller/ResellerPlans";
import { googleOn } from "@/lib/google";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { resellerOn } from "@/lib/payments";
import { PRICE, RESELLER_PRICE } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { RESELLER } from "@/lib/tier";

/**
 * /reseller: Rocco Reseller, the smaller plan for arbitrage (online and retail) and wholesale sellers
 * (lib/tier.ts; Praveen, Dec 3, 2026). Server-rendered, indexable, Product + FAQ JSON-LD. The tracker comes from the layout.
 */
export const revalidate = 60;
const TITLE = `Rocco Reseller: Buy Box, aged stock and restock for arbitrage and wholesale sellers`;
const DESC = `For Amazon arbitrage and wholesale sellers. Buy Box lost? Match the price in one tap inside your min and max. Aged stock, restock, stranded alerts, profit per SKU and a sourcing ROI check. ${RESELLER_PRICE.line}`;
export const metadata: Metadata = { title: TITLE, description: DESC, alternates: { canonical: "/reseller" }, openGraph: { title: TITLE, description: DESC, url: `${SITE.url}/reseller`, images: ["/opengraph-image"] } };

const WHAT: { ic: string; t: string; d: string; note?: string }[] = [
  { ic: "🏷️", t: "Buy Box lost: match in one tap", d: "Each morning I list the SKUs where you lost the Buy Box, with the winning price from Amazon. You set a min and max price per SKU; I only suggest a match inside them. Tap approve and I change the price in Amazon.", note: "Already run a repricer? Rocco spots it and switches to read-only, showing why you're losing the Buy Box instead of fighting your repricer." },
  { ic: "⏳", t: "Aged stock, before storage fees", d: "Units getting close to Amazon's aged inventory fee dates, with a one-tap price drop or a removal order. You pick which one." },
  { ic: "📦", t: "Restock in one tap", d: "What's running low, how many to send, and the FBA shipment plan created in Amazon when you approve. You box and ship." },
  { ic: "🚨", t: "Out of stock and stranded", d: "Out of stock with nothing on the way, stranded units and listing errors, named by product, so nothing sits unsold." },
  { ic: "💰", t: "Profit per SKU", d: "Sales, Amazon fees, refunds and your buy cost per SKU, so you see which buys actually made money." },
  { ic: "🔎", t: "Sourcing check", d: "Paste ASINs and your buy cost. I look up Amazon's fees and the current Buy Box price and show profit and ROI per unit, before you buy." },
  { ic: "💬", t: "A daily text", d: "One short message each morning: what needs you today, with a link to approve it on your dashboard." },
];

const FOR = [
  "Online and retail arbitrage sellers on FBA",
  "Wholesale sellers with many SKUs from many brands",
  "Sellers who want fewer lost Buy Boxes and less aged stock, without a full-time VA watching prices",
  "Sellers who want to approve every price change themselves",
];
const NOT_FOR = [
  "Anyone who wants a repricer that changes prices every few minutes on its own. Rocco suggests a price once a day and waits for your tap.",
  "Finding products to source. Rocco checks the numbers on ASINs you bring; it doesn't hunt for deals.",
  "Brand owners who run ads and want ad, listing and A+ work done: that's Hire Rocco.",
  "Anything that needs scraping. Rocco uses Amazon's official data only, through your own Seller Central sign-in.",
];

const FAQ = [
  { q: "Is Rocco Reseller a repricer?", a: "No. A repricer changes your prices by itself all day. Rocco looks once a day, tells you where you lost the Buy Box and what the winning price is, and suggests a match only inside the min and max you set. Nothing changes until you approve it." },
  { q: "What if I already use a repricer?", a: "Keep it. Rocco won't fight it. Tick \"I use a repricer\" (or Rocco notices when your price keeps changing without it) and the Buy Box card switches to read-only: no match buttons, just why each SKU is losing: your price vs the Buy Box, your min floor, FBM vs FBA, no Buy Box at all, or an inactive listing. So you know what to change in your repricer. Aged stock, restock, stranded stock and the sourcing check work as usual." },
  { q: "Do I need Amazon Ads?", a: "No. Rocco Reseller only needs Seller Central, connected with Amazon's own sign-in. Rocco never sees your password." },
  { q: "How does the sourcing check work?", a: "Paste a list of ASINs with what you'd pay per unit. Rocco asks Amazon for the fees and the current Buy Box price and shows profit and ROI per unit. It doesn't find products for you and doesn't scrape anything." },
  { q: "What's not included?", a: `Ad jobs and ad autopilot, listing copy, A+ and listing images, Tidy campaigns and the Actions studio. Those are in Hire Rocco (${PRICE.short}, ${PRICE.then}). Upgrade any time from your dashboard.` },
  { q: "Can I try it before paying?", a: "Yes: the free read-only audit. Connect one Amazon account and Rocco reads it once and shows what it would do. Nothing changes in Amazon until you pick a plan." },
  { q: "How does billing work?", a: `${RESELLER_PRICE.line} Secure checkout by Dodo Payments. Cancel the renewal anytime from your receipt email or by writing to human@rocco.works.` },
  { q: "What is the money-back guarantee?", a: `If Rocco isn't useful in your first ${GUARANTEE_DAYS} days, email human@rocco.works from the email you paid with and you get a full refund. No call, no forms.` },
];

export default function Page() {
  const google = googleOn();
  return (
    <section className="pr rs">
      <header className="pr-head">
        <span className="h5-kicker">For Amazon arbitrage and wholesale sellers</span>
        <h1>Win back the Buy Box. Clear aged stock. Restock in one tap.</h1>
        <p className="pr-sub">Rocco Reseller checks your stock and prices every morning and lines up the jobs. You approve, Rocco makes the change in Amazon.</p>
      </header>

      <ResellerPlans google={google} ready={resellerOn()} annual={RESELLER_PRICE.annual} monthly={RESELLER_PRICE.monthly} perMonthAnnual={RESELLER_PRICE.perMonthAnnual} guaranteeDays={GUARANTEE_DAYS} />
      <p className="fine rs-center pr-all-link"><Link href="/pricing#plans">Compare all plans →</Link></p>

      <section className="pr-sec">
        <h2>What it does</h2>
        <div className="rs-what">
          {WHAT.map((w) => (
            <div key={w.t} className="pr-group rs-item">
              <h3><span aria-hidden>{w.ic}</span> {w.t}</h3>
              <p>{w.d}</p>
              {w.note && <p className="fine rs-note">{w.note}</p>}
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
          <li><span>1</span><b>Pick yearly or monthly</b><p>Sign up with Google and pay on the secure checkout.</p></li>
          <li><span>2</span><b>Connect Seller Central</b><p>Amazon&apos;s own sign-in, about 2 minutes. No Ads account needed.</p></li>
          <li><span>3</span><b>Set your min and max prices</b><p>Then approve the morning jobs you want. Every change is logged. Price changes can be undone in one tap; a removal order can't once Amazon starts it.</p></li>
        </ol>
        <p className="fine rs-center">Brand owner running ads? <Link href="/pricing">Hire Rocco</Link> does the ads, listings and A+ too.</p>
      </section>

      <section className="pr-sec pr-faq">
        <h2>Questions</h2>
        <Faq items={FAQ} title={null} />
        <p className="fine">More in <Link href="/help/rocco-reseller">Help</Link>, or email <a href="mailto:human@rocco.works">human@rocco.works</a>.</p>
      </section>

      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: RESELLER.name, description: DESC, brand: { "@type": "Brand", name: "Rocco" }, offers: [{ "@type": "Offer", name: "Yearly", price: (RESELLER.annualCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/reseller` }, { "@type": "Offer", name: "Monthly", price: (RESELLER.monthlyCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/reseller` }] }} />
    </section>
  );
}
