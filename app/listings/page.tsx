import type { Metadata } from "next";
import Link from "next/link";
import "../plans.css";
import { JsonLd } from "@/components/JsonLd";
import { PlanCard } from "@/components/plans/PlanCard";
import { googleOn } from "@/lib/google";
import { CAL_PRODUCTS } from "@/lib/listing-calendar";
import { MAKEOVER } from "@/lib/makeover";
import { listingsOn } from "@/lib/payments";
import { KIT_PRICE, LISTINGS_PRICE, PRICE } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { LISTINGS } from "@/lib/tier";

export const metadata: Metadata = {
  title: "Rocco Listings: your Amazon listings rewritten every month from what shoppers search",
  description: `Every month Rocco plans the bullets and search terms for your best sellers from Search Query Performance, Brand Analytics, your own keyword tools in Claude, and a calendar of Amazon sales, US holidays and your own dates. You approve, it goes live, Undo on every change. ${LISTINGS_PRICE.monthly}/mo or ${LISTINGS_PRICE.annual}/yr.`,
  alternates: { canonical: "/listings" },
};
export const revalidate = 60;

/** Example only (made-up product): what a month in the listing calendar looks like. */
const EXAMPLE = [
  { at: "Bullet 2", was: "Keeps drinks cold for hours", now: "Keeps drinks ice cold 24 hours, hot 12", why: "SQP: “24 hour cold” buys up" },
  { at: "Bullet 4", was: "Great gift idea", now: "Gift-ready box for Mother’s Day", why: "Season: Mother’s Day in 5 weeks" },
  { at: "Search", was: "tumbler cup", now: "tumbler with handle, leak proof lid", why: "Brand Analytics: top searches you miss" },
];

const FAQ = [
  { q: "What exactly changes?", a: `Bullets and backend search terms on your ${CAL_PRODUCTS} best sellers, once a month. The title's core words, your main image and your price are locked: Rocco never touches them in the calendar.` },
  { q: "Does anything go live without me?", a: "No. Each month you see every change next to what's there now and why (which search, which season), and approve all, some or none. Every change is logged and has Undo." },
  { q: "Where does the data come from?", a: "Amazon's own reports through your Seller Central connection: Search Query Performance and Brand Analytics popular searches (both need Brand Registry). If you also use a rank tracker or keyword tool connected in Claude, Claude hands its searches to Rocco when you plan the month there, and the plan labels them by tool. Without one, Amazon's data leads." },
  { q: "Can it use my rank tracker?", a: "Yes, through Claude. Connect your rank tracker or keyword tool and Rocco in the same Claude chat and ask for this month's listing: Claude reads that tool's searches for the product (the ones slipping, the ones it suggests) and passes them to Rocco, which plans with them next to Search Query Performance. Rocco never makes up searches and doesn't track rank itself." },
  { q: "Which dates does the calendar follow?", a: "Amazon's sales (Prime Day, Prime Big Deal Days, Black Friday and Cyber Monday), gifting days for your marketplace (Valentine's, Mother's and Father's Day, back to school, Halloween, Christmas and more), US holidays on amazon.com (St. Patrick's Day, Memorial Day, the 4th of July, Labor Day, Thanksgiving), and any date you add yourself: a launch, your own sale, the month a product sells most, for one product or all, in any month. Rocco re-plans three weeks before each one." },
  { q: "How do I know it worked?", a: "Rocco compares the searches and sales of each changed listing before and after. If they got worse, it suggests putting the old text back, with one tap." },
  { q: "What about images and A+?", a: `The image studio is in the plan; each listing's images and A+ page are ${"$" + MAKEOVER.priceUsd} (Hire Rocco includes ${MAKEOVER.included}). A product not on Amazon yet: the launch kit, ${KIT_PRICE} once.` },
  { q: "How is this different from Hire Rocco?", a: `Rocco Listings is the listing side only: no ad jobs, no stock or Buy Box jobs. Hire Rocco (${PRICE.monthly}/mo) does all of that and includes everything here.` },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ soon?: string }> }) {
  const sp = await searchParams;
  return (
    <section className="pl-page">
      <header className="pl-hero">
        <div>
          <span className="kicker">{LISTINGS.name}</span>
          <h1>Your listings, rewritten every month from what shoppers search.</h1>
          <p className="lede">Shoppers change what they type with the season. Every month Rocco reads what they searched for your best sellers, lines it up with Prime Day, the holidays and your own dates, plans the bullets and search terms that match, and puts them live after your yes. Undo on everything.</p>
          <PlanCard kind="listings" google={googleOn()} ready={listingsOn()} soon={sp.soon === "1"} />
        </div>
        <div className="console pl-console" aria-label="Example month, made-up product">
          <header><span>listing calendar · May</span><span>example, made-up product</span></header>
          {EXAMPLE.map((e) => (
            <div className="logline pl-two" key={e.at}>
              <time>{e.at}</time>
              <span><span className="was">{e.was}</span><br /><span className="now">{e.now}</span><br /><span className="by">{e.why}</span></span>
            </div>
          ))}
          <footer>Title core, main image and price stay locked. You approve each line.</footer>
        </div>
      </header>

      <div className="pl-gets">
        <div><b>Listing calendar</b><p>A plan every month for your {CAL_PRODUCTS} best sellers, timed to the dates that matter for them. Approve, it goes live, and Rocco checks it worked.</p></div>
        <div><b>AI shopping check</b><p>The questions shoppers ask Amazon&apos;s AI about your product, and whether your listing answers them in its own words. Rewrites for the gaps.</p></div>
        <div><b>Rewrite with the searches that sell</b><p>Title, bullets and search terms written from the searches that already buy your product, live in one tap with Undo, plus a keyword watch on the searches you care about.</p></div>
        <div><b>Change log</b><p>Every change on your account in one place, whichever tool made it, with filters and exports.</p></div>
      </div>

      <section className="pl-sec">
        <h2>What each month&apos;s plan stands on</h2>
        <div className="pl-src">
          <div>
            <b>Your keyword tools, if you have them</b>
            <p>Use a rank tracker or keyword tool in Claude? Connect it next to Rocco and plan the month there. Claude passes that tool&apos;s searches for the product to Rocco, and the plan shows which ones came from it.</p>
          </div>
          <div>
            <b>Amazon&apos;s own search data, always</b>
            <p>Search Query Performance (what shoppers typed, and how many clicked and bought you) and Brand Analytics popular searches. With no other tool connected, these lead every change.</p>
          </div>
          <div>
            <b>The calendar</b>
            <p>Prime Day, Prime Big Deal Days, Black Friday, the gifting days, US holidays from Memorial Day to Thanksgiving, and your own dates: a launch, your sale, a product&apos;s season. Add one for any month, for one product or all.</p>
          </div>
        </div>
      </section>

      <section className="pl-sec">
        <h2>What it doesn&apos;t do</h2>
        <ul className="pl-not">
          <li>No rank tracking of its own: Amazon doesn&apos;t publish organic rank, and Rocco doesn&apos;t scrape it. Your own rank tracker&apos;s searches can feed the plan through Claude.</li>
          <li>No ad jobs, stock or Buy Box work. That&apos;s <Link href="/pricing">Hire Rocco</Link>.</li>
          <li>Nothing changes without your approval.</li>
        </ul>
      </section>

      <section className="pl-sec pl-faq">
        <h2>Questions</h2>
        {FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
      </section>
      <p className="fine">New product, not on Amazon yet? <Link href="/launch">The launch kit</Link>. Agency with many accounts? <Link href="/logs">Rocco Logs</Link> or <Link href="/agency">Rocco Agency</Link>.</p>

      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: LISTINGS.name, description: metadata.description, brand: { "@type": "Brand", name: "Rocco" }, offers: [
        { "@type": "Offer", name: `${LISTINGS.name}, yearly`, price: (LISTINGS.annualCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/listings` },
        { "@type": "Offer", name: `${LISTINGS.name}, monthly`, price: (LISTINGS.monthlyCents / 100).toFixed(2), priceCurrency: "USD", url: `${SITE.url}/listings` },
      ] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </section>
  );
}
