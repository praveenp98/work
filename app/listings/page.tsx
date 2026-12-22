import type { Metadata } from "next";
import { offer } from "@/lib/offer";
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
import { statusLine } from "@/lib/status";
import { LISTINGS } from "@/lib/tier";

export const metadata: Metadata = {
  title: "Rocco Listings: your whole Amazon listing redone, then kept fresh every month",
  description: `Pick a product or paste its link: Rocco rewrites the title, bullets and search terms from what shoppers search, makes every listing image except your main one plus the A+ page, and puts it live after your yes. One full makeover a month is included, and every month Rocco keeps ${CAL_PRODUCTS} listings in step with Prime Day, the holidays and your own dates (more at $${LISTINGS.extraListingCents / 100} a listing). Undo on every change. ${LISTINGS_PRICE.monthly}/mo or ${LISTINGS_PRICE.annual}/yr.`,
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
  { q: "How many listings does it cover?", a: `${CAL_PRODUCTS} listings a month on the calendar, your best sellers first, and one full makeover a month for any one product. Need more on the calendar? Each extra listing is $${LISTINGS.extraListingCents / 100} a month, added from your dashboard in any number and cancelled any time. The rewrite, keyword watch, AI shopping check and change log work on every listing in your account.` },
  { q: "What does the monthly calendar change?", a: `Bullets and backend search terms on your ${CAL_PRODUCTS} best sellers, once a month. The title's core words, your main image and your price are locked: Rocco never touches them in the calendar.` },
  { q: "Does anything go live without me?", a: "No. Each month you see every change next to what's there now and why (which search, which season), and approve all, some or none. Every change is logged and has Undo." },
  { q: "Where does the data come from?", a: "Amazon's own reports through your Seller Central connection: Search Query Performance and Brand Analytics popular searches (both need Brand Registry). If you also use a rank tracker or keyword tool connected in Claude, Claude hands its searches to Rocco when you plan the month there, and the plan labels them by tool. Without one, Amazon's data leads." },
  { q: "Can it use my rank tracker?", a: "Yes, through Claude. Connect your rank tracker or keyword tool and Rocco in the same Claude chat and ask for this month's listing: Claude reads that tool's searches for the product (the ones slipping, the ones it suggests) and passes them to Rocco, which plans with them next to Search Query Performance. Rocco never makes up searches and doesn't track rank itself." },
  { q: "Which dates does the calendar follow?", a: "Amazon's sales (Prime Day, Prime Big Deal Days, Black Friday and Cyber Monday), gifting days for your marketplace (Valentine's, Mother's and Father's Day, back to school, Halloween, Christmas and more), US holidays on amazon.com (St. Patrick's Day, Memorial Day, the 4th of July, Labor Day, Thanksgiving), and any date you add yourself: a launch, your own sale, the month a product sells most, for one product or all, in any month. Rocco re-plans three weeks before each one." },
  { q: "How do I know it worked?", a: "Rocco compares the searches and sales of each changed listing before and after. If they got worse, it suggests putting the old text back, with one tap." },
  { q: "What about images and A+?", a: `Included: one full makeover for every month you are on the plan. That is listing images 2 to 7 (your main white-background image stays) and a full A+ page for one product, made from your real product photos, which you approve before anything goes on Amazon. Redo the images for that product as often as you like. Unused makeovers carry over; more are ${"$" + MAKEOVER.priceUsd} each. A product not on Amazon yet: the launch kit, ${KIT_PRICE} once.` },
  { q: "How is this different from Hire Rocco?", a: `Rocco Listings is the listing side only: no ad jobs, no stock or Buy Box jobs. Hire Rocco (${PRICE.monthly}/mo) does all of that and includes everything here.` },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ soon?: string }> }) {
  const sp = await searchParams;
  return (
    <section className="pl-page">
      <header className="pl-hero">
        <div>
          <span className="kicker">{LISTINGS.name}</span>
          <h1>Your whole listing, redone. Then kept fresh every month.</h1>
          <p className="lede">Pick a product or paste its link. Rocco rewrites the title, bullets and search terms from the searches that sell it, makes every image except your main one plus the A+ page, and sends it to Amazon after your yes. Then, every month, it re-plans your best sellers for what shoppers search next: Prime Day, the holidays, your own dates. Undo on everything.</p>
          <PlanCard kind="listings" google={googleOn()} ready={listingsOn()} soon={sp.soon === "1"} />
          <p className="fine">{statusLine("listing_copy")}</p>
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
        <div><b>A full makeover every month</b><p>Listing images 2 to 7 and a full A+ page for one product, from your real product photos, plus the title, bullets and search terms. Your main image stays. One included each month; extras ${MAKEOVER.priceUsd} each.</p></div>
        <div><b>Listing calendar</b><p>A plan every month for {CAL_PRODUCTS} listings, your best sellers first, timed to the dates that matter for them. More listings ${LISTINGS.extraListingCents / 100} a month each. Approve, it goes live, and Rocco checks it worked.</p></div>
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
        offer(`${LISTINGS.name}, yearly`, LISTINGS.annualCents, `${SITE.url}/listings`, "P1Y"),
        offer(`${LISTINGS.name}, monthly`, LISTINGS.monthlyCents, `${SITE.url}/listings`, "P1M"),
      ] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </section>
  );
}
