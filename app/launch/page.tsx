import type { Metadata } from "next";
import Link from "next/link";
import "../launch-kit.css";
import { HireButton } from "@/components/home/HireButton";
import { JsonLd } from "@/components/JsonLd";
import { offer } from "@/lib/offer";
import { LAUNCH_KIT } from "@/lib/tier";
import { BeforeYouShip, NinetyDays, PlanGlance } from "@/components/launch/KitPlan";
import { googleOn } from "@/lib/google";
import { beforeYouShip, launchBids, ninetyDayPlan } from "@/lib/launch-kit";
import { MAKEOVER } from "@/lib/makeover";
import { KIT_PRICE, LISTINGS_PRICE } from "@/lib/pricing";
import { MARKETS } from "@/lib/season";
import { statusLine } from "@/lib/status";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Launch kit for a new Amazon product: listing, images, A+ and your first 90 days",
  description: "Phone photos in, a finished Amazon listing out: title, bullets, search terms, listing images and an A+ page, plus a dated 90-day launch plan and the checklist before you ship. Try the plan free, no sign-up.",
  alternates: { canonical: "/launch" },
};

const FAQ: { q: string; a: string }[] = [
  { q: "Does my product need to be on Amazon already?", a: "No. Add a few photos and one line about the product; Rocco writes the listing and makes the images before there's any Amazon page. When the product goes live and you connect your account, Rocco puts the kit on it after your yes." },
  { q: "What does it cost?", a: `The 90-day plan and the before-you-ship checklist on this page are free with no sign-up, and connecting Amazon is free too. The full kit for one product (listing copy, listing images and the A+ page) is ${KIT_PRICE} once, no plan needed: you download everything or send the review link. Putting it on Amazon in one tap when the product goes live needs a plan: Rocco Listings (${LISTINGS_PRICE.monthly}/mo) or Hire Rocco, which includes ${MAKEOVER.included} listings. The image studio needs your Seller Central account connected (free, read-only until you approve something), even before the product has a page.` },
  { q: "Does Rocco change anything in Amazon on its own?", a: "No. Every change (title, bullets, search terms, images, A+ page, launch campaigns) waits for your yes, is logged, and has Undo." },
  { q: "Which launch campaigns does Rocco build, and at what bids?", a: "Two: an automatic campaign where Amazon finds the searches, and one with Amazon's own suggested keywords for your product as exact match, the top few also as broad. Bids are worked backwards from what a click can be worth: your price × 7% (how often a new listing with no reviews usually turns a click into a sale) × 35% launch ACoS, or your break-even if that's lower. A $38 product gets a $0.93 ceiling, whatever Amazon suggests. From day 14 bids follow your own sales per click, and from day 31 the target drops to 25%." },
  { q: "Will the checklist tell me if my category needs approval?", a: "It flags categories where Amazon often asks for approval, children's products, batteries and other dangerous goods, and claims Amazon removes. The final answer is always in Seller Central when you add the product: Rocco tells you where to look." },
];

/** Launch kit landing page (lib/launch-kit.ts): the free plan preview runs on the server from the form (GET), no account. */
export default async function Page({ searchParams }: { searchParams: Promise<{ market?: string; date?: string; price?: string; margin?: string; category?: string; br?: string; gtin?: string }> }) {
  const sp = await searchParams;
  const google = googleOn();
  const tried = sp.market != null;
  const market = MARKETS.find((m) => m.code === sp.market)?.code ?? "US";
  const margin = Number(sp.margin) > 0 && Number(sp.margin) < 100 ? Number(sp.margin) / 100 : undefined;
  const input = { market, launchDate: sp.date, price: Number(sp.price) || undefined, margin, category: sp.category, hasBrandRegistry: sp.br === "1" };
  const plan = tried ? ninetyDayPlan(input) : [];
  const checks = tried ? beforeYouShip({ market, category: sp.category, hasGtin: sp.gtin === "1", hasBrandRegistry: sp.br === "1" }) : [];
  return (
    <section className="lk-page">
      <header className="lk-hero">
        <h1>Launch a new product on Amazon without guessing.</h1>
        <p className="lede">Drop in a few phone photos and one line about your product. Rocco writes the listing, makes the images and the A+ page, and gives you a dated plan for your first 90 days.</p>
        <div className="ctas">
          <HireButton google={google} label="Start my launch kit" className="btn hire-cta" />
          <a className="btn ghost" href="#try">Try the 90-day plan free</a>
        </div>
        <p className="fine lk-price">{KIT_PRICE} once for one product. Connect Seller Central free first; you pay when you make the images.</p>
        <p className="fine">The kit's copy, images and plan are yours to download today. {statusLine("listing_copy", false)}</p>
      </header>

      <div className="lk-gets">
        <div><b>The listing</b><p>Three titles to pick from, five bullets and backend search terms, written for what shoppers search and checked for claims Amazon removes.</p></div>
        <div><b>Images and A+ page</b><p>Listing images and a full A+ page made from your own photos. Rocco writes the text on them itself, so it&apos;s sharp and spelled right.</p></div>
        <div><b>Your first 90 days</b><p>Launch campaigns, coupon, reviews, the first shopping moment ahead, and weekly checks, each with a date.</p></div>
        <div><b>Before you ship</b><p>Barcodes, Brand Registry, category approval, safety documents, labels and prep: the steps new sellers miss.</p></div>
      </div>
      <p className="fine">Download everything in one file, or send a review link to a partner or manufacturer so they can comment on each part.</p>

      <section className="lk-try" id="try" aria-label="Try the 90-day plan">
        <h2>Your 90-day plan, free</h2>
        <form method="get" action="/launch#plan">
          <label>Marketplace<select name="market" defaultValue={market}>{MARKETS.map((m) => <option key={m.code} value={m.code}>{m.flag} {m.name}</option>)}</select></label>
          <label>Launch date<input type="date" name="date" defaultValue={sp.date ?? ""} /></label>
          <label>Price<input name="price" inputMode="decimal" defaultValue={sp.price ?? ""} placeholder="39.00" /></label>
          <label>Profit before ads, % <small>(optional)</small><input name="margin" inputMode="decimal" defaultValue={sp.margin ?? ""} placeholder="40" /></label>
          <label>Category<input name="category" defaultValue={sp.category ?? ""} placeholder="Kitchen, toys, supplements…" maxLength={80} /></label>
          <label className="lk-tick"><input type="checkbox" name="br" value="1" defaultChecked={sp.br === "1"} /> Brand Registry</label>
          <label className="lk-tick"><input type="checkbox" name="gtin" value="1" defaultChecked={sp.gtin === "1"} /> I have barcodes</label>
          <button className="btn">Show my plan</button>
        </form>
      </section>

      {tried && (
        <div id="plan">
          <section className="lk-sec">
            <h2>Your first 90 days</h2>
            <PlanGlance bids={launchBids(input)} steps={plan} />
            <NinetyDays steps={plan} />
          </section>
          <section className="lk-sec">
            <h2>Before you ship</h2>
            <BeforeYouShip checks={checks} />
          </section>
          <section className="lk-sec lk-next">
            <h2>What happens next</h2>
            <ol>
              <li><b>Save this plan to your own Rocco page.</b> Connect Seller Central (free, read-only until you approve something) and the plan keeps its dates, marks where you are each day and lets you tick steps done.</li>
              <li><b>Make the listing and images.</b> A few phone photos and one line about the product: three titles, five bullets, search terms, listing images and an A+ page, {KIT_PRICE} once.</li>
              <li><b>On launch day, one tap each.</b> With a plan, Rocco puts the copy on the listing and builds both launch campaigns at the bid ceiling above, after your yes.</li>
            </ol>
            <div className="ctas">
              <HireButton google={google} label="Save my plan and make the listing" className="btn hire-cta" />
            </div>
          </section>
          <p className="fine">The plan is a starting point, not legal or tax advice. Amazon&apos;s rules for your product are in Seller Central.</p>
        </div>
      )}

      <section className="lk-sec lk-faq">
        <h2>Questions</h2>
        {FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
      </section>
      <p className="fine">Already selling? <Link href="/">See what Rocco does for live listings and ads</Link>.</p>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: "Launch kit for a new Amazon product", url: `${SITE.url}/launch`, description: metadata.description }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: "Rocco Launch kit", description: metadata.description, brand: { "@type": "Brand", name: "Rocco" }, offers: [offer("Launch kit, one time, one product", LAUNCH_KIT.cents, `${SITE.url}/launch`)] }} />
    </section>
  );
}
