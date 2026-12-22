import type { Metadata } from "next";
import Link from "next/link";
import "../launch-kit.css";
import { HireButton } from "@/components/home/HireButton";
import { JsonLd } from "@/components/JsonLd";
import { BRAND_ADS_LIMITS, videoAdsOn } from "@/lib/brand-ads-copy";
import { statusLine } from "@/lib/status";
import { googleOn } from "@/lib/google";
import { PRICE } from "@/lib/pricing";
import { SB, sbCeiling } from "@/lib/sb-ads";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sponsored Brands product image ads built for you, bids your price can afford",
  description: "Pick a product. Rocco plans a Sponsored Brands ad from your real product photo, picks keywords from the searches that already sell it, works the bid back from your price, and builds it in Amazon after your yes. Pause undoes it.",
  alternates: { canonical: "/brand-ads" },
};

/**
 * Public Brand ads page (home "New in Rocco" card links here). Every line follows the code: video only while
 * videoAdsOn() (lib/brand-ads-copy.ts), numbers from SB / sbCeiling (lib/sb-ads.ts), plans from lib/tier.ts can("ads").
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ price?: string }> }) {
  const sp = await searchParams;
  const google = googleOn();
  const video = videoAdsOn();
  const extra = `$${SB.extraVideoCents / 100}`;
  const price = Math.min(10_000, Number(sp.price) || 0);
  const bid = price > 0 ? sbCeiling({ price }) : null;
  const ex = sbCeiling({ price: 38 });

  const FAQ: { q: string; a: string }[] = [
    { q: "Which plans include Brand ads?", a: `Hire Rocco (${PRICE.monthly}/mo or ${PRICE.annual}/yr) and Rocco Agency, on every connected account.${video ? ` ${SB.videosPerMonth} videos a month per account are included; each extra video is ${extra} once.` : ""} Not in Rocco Listings or Rocco Reseller.` },
    { q: "Do I need Brand Registry?", a: "Yes. Amazon only runs Sponsored Brands ads for brands in Brand Registry. Rocco checks your ads account first and tells you if it can't find a brand." },
    { q: "How are bids set?", a: `Worked back from what a click can be worth: your price × ${Math.round(SB.cvr * 100)}% (how often a Sponsored Brands click usually turns into a sale) × ${Math.round(SB.targetAcos * 100)}% target ACoS, or 80% of your break-even if that's lower. A $38 product starts at $${ex.ceiling.toFixed(2)} a click. Once the product has 30 clicks of its own, its own conversion rate takes over. Never under $${SB.floor.toFixed(2)} or over $${SB.cap.toFixed(2)}.` },
    { q: "Does Rocco change anything without me?", a: "No. Rocco shows the ad, the keywords and the bids first. Nothing goes to Amazon until you press the button, every step is logged, and Pause turns the campaign off again." },
    ...(video ? [{ q: "Where does the video come from?", a: "From your real product photo. Rocco makes a first frame with your product in a fitting scene, renders a 15-second video, and shows it to you. It adds no words on screen, because Sponsored Brands videos play muted and on-screen claims are where Amazon rejects ads. Amazon then checks every video (up to a few hours) before the campaign starts." }] : []),
    { q: "What doesn't it do?", a: BRAND_ADS_LIMITS },
  ];

  return (
    <section className="lk-page">
      <header className="lk-hero">
        <h1>Sponsored Brands ads, built for you.</h1>
        <p className="lede">{video
          ? "Pick a product. Rocco makes a 15-second video from your real product photo, or a product image ad, picks the keywords that already sell it and sets bids your price can afford. You approve once and Rocco builds it in Amazon."
          : "Pick a product. Rocco builds a product image ad with 3 to 10 of your products under your brand and headline, picks the keywords that already sell them and sets bids your price can afford. You approve once and Rocco builds it in Amazon."}</p>
        <div className="ctas">
          <HireButton google={google} plan="annual" label="Connect your Amazon · free" className="btn hire-cta" />
          <a className="btn ghost" href="#bid">What would my bid be?</a>
        </div>
        <p className="fine lk-price">In Hire Rocco ({PRICE.monthly}/mo) and Rocco Agency.{video ? ` ${SB.videosPerMonth} videos a month per account, extras ${extra} each.` : ""} Connecting Amazon is free and read-only until you approve something.</p>
        <p className="fine">{statusLine("brand_ads")}</p>
      </header>

      <div className="lk-gets">
        <div><b>1. Pick a product</b><p>Rocco reads the listing and photos, checks Brand Registry and finds the searches that already sell it.</p></div>
        <div><b>2. Pick the ad</b><p>{video ? "Three video ideas from your real photo, or a product image ad with 3 to 10 of your products and your headline." : `A product image ad: 3 to 10 of your products, your brand and a headline up to ${SB.headlineMax} characters.`}</p></div>
        <div><b>3. Check keywords and bids</b><p>Your own selling searches first as exact match, then Amazon&apos;s suggestions. Every bid under the ceiling for your price.</p></div>
        <div><b>4. Push it live</b><p>Rocco builds the campaign, ad group, ad and keywords in Amazon, checks each step first, and logs it. Pause undoes it.</p></div>
      </div>

      <section className="lk-try" id="bid" aria-label="Bid ceiling">
        <h2>What would my bid be?</h2>
        <form method="get" action="/brand-ads#bid" className="lk-form">
          <label>Your product&apos;s price ($)<input name="price" type="number" min="1" step="0.01" defaultValue={price || ""} placeholder="38" required /></label>
          <button className="btn" type="submit">Work it out</button>
        </form>
        {bid && (
          <p className="lede">At ${price.toFixed(2)}, Rocco starts at <b>${bid.ceiling.toFixed(2)} a click</b>, tops: ${price.toFixed(2)} × {Math.round(bid.cvr * 100)}% × {Math.round(bid.acos * 100)}%. Once your own clicks show a different conversion rate, that takes over.</p>
        )}
      </section>

      <section className="lk-sec lk-faq">
        <h2>Questions</h2>
        {FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
      </section>
      <p className="fine">Rocco does much more than brand ads: <Link href="/">see what Rocco does every morning</Link>.</p>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: "Sponsored Brands ads built for you", url: `${SITE.url}/brand-ads`, description: metadata.description }} />
    </section>
  );
}
