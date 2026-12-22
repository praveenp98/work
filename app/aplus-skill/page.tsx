import { JsonLd } from "@/components/JsonLd";
import { offer } from "@/lib/offer";
import type { Metadata } from "next";
import Link from "next/link";
import { MAKEOVER } from "@/lib/makeover";
import { statusLine } from "@/lib/status";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Rocco A+ skill for Claude: a full A+ page for your Amazon listing",
  description: `Ask Claude for a new A+ page that matches your brand site. Rocco plans 10 images in 5 sections from your live listing, shows the page in the chat, and puts it on Amazon only after your yes. $${MAKEOVER.priceUsd} per listing.`,
  alternates: { canonical: "/aplus-skill" },
};

const CONNECTOR = `${SITE.url}/mcp/login`;

/** The A+ skill (Dec 14): add the Rocco connector + the skill in Claude; $19 per listing put on Amazon. */
export default async function Page({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const sp = await searchParams;
  if (sp.paid) {
    return (
      <section className="pr">
        <header className="pr-head">
          <span className="h5-kicker">Paid</span>
          <h1>Thanks. This listing is paid for.</h1>
          <p className="pr-sub">Go back to Claude and say <b>&ldquo;paid&rdquo;</b>. Rocco shows you the exact change once more and puts the A+ page on Amazon after your yes.</p>
          <p className="fine">{statusLine("aplus")}</p>
      </header>
        <p className="fine">Receipt by email from Dodo Payments. Questions: <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.</p>
      </section>
    );
  }
  return (
    <section className="pr">
      <header className="pr-head">
        <span className="h5-kicker">Rocco A+ skill for Claude</span>
        <h1>A full A+ page for your listing, made in Claude.</h1>
        <p className="pr-sub">Say: <i>&ldquo;Make the A+ page for my journal look like my website: [link].&rdquo;</i> Rocco reads your live listing and your brand page, plans 10 images in 5 sections, shows you the page in the chat, and puts it on Amazon only after you say yes.</p>
      </header>

      <section className="pr-sec">
        <h2>Set up (3 minutes)</h2>
        <ol className="cx-steps">
          <li><b>Turn on Rocco in Claude:</b> Settings → Connectors → Add custom connector → paste <code>{CONNECTOR}</code> → Connect → sign in with Google.</li>
          <li><b>Connect your Amazon account</b> on your Rocco page (Claude gives you the link the first time you ask). It&apos;s free and read-only until you approve something.</li>
          <li><b>Add the skill:</b> download <a href="/skills/rocco-aplus.zip" download>rocco-aplus.zip</a>, then in Claude open Settings, find <b>Skills</b> and upload the file.</li>
          <li>In a new chat: <i>&ldquo;Try the Rocco A+ skill on my listing [SKU or ASIN].&rdquo;</i></li>
        </ol>
      </section>

      <section className="pr-sec">
        <h2>What you get</h2>
        <ul className="cx-prompts">
          <li>A banner, three features, four steps, and two image-and-text sections. That&apos;s 5 sections, the most a standard A+ page allows.</li>
          <li>Images made from your real product photos, in your brand&apos;s colours and style when you paste your site&apos;s link.</li>
          <li>Facts from your Amazon listing only: no prices, offers or review claims that Amazon would reject.</li>
          <li>Change any section&apos;s words or image in the chat before anything goes live.</li>
          <li>Undo puts your old A+ page back.</li>
        </ul>
      </section>

      <section className="pr-sec">
        <h2>Price</h2>
        <p><b>${MAKEOVER.priceUsd} per listing</b>, paid once in the chat when you approve putting the page on Amazon. It covers image redos for that listing. Your first listing&apos;s images are free to preview. With <Link href="/pricing">Hire Rocco</Link>, {MAKEOVER.included} listings are included.</p>
        <p className="fine">Amazon reviews every A+ page (usually within 7 days) before shoppers see it. A+ needs a brand-registered product in an English-language Amazon store. Rocco is an independent tool, not affiliated with Amazon or Anthropic.</p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: "Rocco A+ skill for Claude", description: "A full A+ page for an Amazon listing, planned and made in Claude, published after your yes.", brand: { "@type": "Brand", name: "Rocco" }, offers: [offer("A+ page, per listing", MAKEOVER.priceUsd * 100, `${SITE.url}/aplus-skill`)] }} />
    </section>
  );
}
