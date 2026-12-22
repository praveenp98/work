import type { Metadata } from "next";
import Link from "next/link";
import { AdRoastTool } from "@/components/AdRoastTool";
import { LeakEstimator } from "@/components/home/LeakEstimator";
import { Faq } from "@/components/Faq";
import { ToolJsonLd } from "@/components/ToolJsonLd";
import { toolBySlug } from "@/lib/tools";
import { ClaudePrompts } from "@/components/ClaudePrompts";
import { ClaudeSetup } from "@/components/ClaudeSetup";
import { AD_PROMPTS } from "@/lib/claude-prompts";

const tool = toolBySlug("ad-roast")!;

export const metadata: Metadata = {
  title: "Free Amazon PPC Audit in Claude: Find Wasted Ad Spend",
  description: tool.description,
  alternates: { canonical: "/tools/ad-roast" },
};

export default function Page() {
  return (
    <>
      <span className="tag">Free · runs in Claude · no spreadsheets</span>
      <h1>Ask Claude where your Amazon ad money leaks.</h1>
      <p className="lede muted" style={{ fontSize: 18, maxWidth: 680 }}>
        Sellers don&apos;t download search term reports any more. They ask Claude. Turn on Rocco once, paste a prompt below, and Claude reads your live Amazon ads and tells you which searches waste money, which to add as exact, and which bids to move. Nothing changes in Amazon unless you approve it.
      </p>

      <section style={{ marginTop: 32 }}>
        <h2>Set up once (3 minutes)</h2>
        <ClaudeSetup />
      </section>

      <section style={{ marginTop: 32 }}>
        <h2>Prompts to paste into Claude</h2>
        <ClaudePrompts prompts={AD_PROMPTS} />
      </section>

      <section style={{ marginTop: 48 }}>
        <h2>Not ready to connect? Estimate the leak.</h2>
        <LeakEstimator />
      </section>

      <details className="cp-file">
        <summary>Prefer a file? Drop in a search term report instead</summary>
        <p className="muted">The report is read in your browser and never sent to us. In Amazon Ads: Measurement &amp; Reporting → Sponsored ads reports → Create report → Sponsored Products, Search term, Summary, last 30 or 60 days.</p>
        <AdRoastTool />
      </details>

      <section className="prose">
        <h2>What Rocco checks</h2>
        <ul>
          <li><b>Zero-sale search terms:</b> terms with 10+ clicks (you can change this) and no orders. Fix: add as negative exact in that ad group.</li>
          <li><b>Junk intent:</b> shoppers searching &ldquo;free&rdquo;, &ldquo;how to&rdquo;, &ldquo;used&rdquo;, &ldquo;DIY&rdquo; and similar. They click, they don&apos;t buy.</li>
          <li><b>Over-target ACoS:</b> terms that sell but cost more than 1.5× your target ACoS. Rocco counts only the spend above your target as the leak.</li>
          <li><b>Missed harvest:</b> search terms converting in auto, broad or phrase campaigns that you don&apos;t target as exact yet.</li>
          <li><b>Bids:</b> new bid = current CPC × (target ACoS ÷ actual ACoS), never more than ±20% in one step, so nothing swings wildly in peak season.</li>
        </ul>
        <p>On the free first look Rocco reads your account and changes nothing. Changes need a plan and your yes, each one is logged, and each can be undone.</p>
        <p>Next: <Link href="/tools/breakeven-acos">find your breakeven ACoS</Link> so your target is right, or <Link href="/tools/coupon-calculator">check your Black Friday coupon margin</Link>.</p>
      </section>

      <Faq
        items={[
          { q: "Is this really free?", a: "Yes. Connecting Amazon and asking Claude these questions is free: Rocco reads your account and lists the fixes. Making the changes in Amazon for you is part of a paid plan, and only after you approve each one." },
          { q: "Which Claude plan do I need?", a: "Any Claude plan that lets you add a custom connector. Rocco also works in ChatGPT with the same connector link." },
          { q: "Do you store my data?", a: "When you connect, Rocco keeps your account numbers to track results; email human@rocco.works and everything is deleted. The file option below the prompts is read in your browser and never sent to us." },
          { q: "Do I need Amazon Ads API access?", a: "No. You connect your Amazon account through DataDoe, Rocco's connection partner, in a few clicks. No API keys or developer account." },
          { q: "How is the money 'leaking' calculated?", a: "Leak = spend on search terms with enough clicks and zero orders, plus, for terms that do sell, the spend above what your target ACoS allows. It's scaled to a 30-day month using the report's dates." },
          { q: "What is the break-even ACoS (the 45%)?", a: "Break-even ACoS is your margin before ad costs: price minus product cost, Amazon fees and shipping, as a share of the price. At that ACoS one sale's ad cost eats the whole margin, so above it every ad sale loses money. If you don't enter your margin, Rocco assumes 1.5× your target ACoS (30% target → 45% break-even). Enter your real margin under the results and every number is recalculated with it." },
          { q: "What click threshold should I use for negatives?", a: "10 clicks is a safe default for most categories. If your conversion rate is below 5% or your price is high, raise it to 15–20 so you don't cut terms too early." },
          { q: "Will the bid changes hurt my Black Friday sales?", a: "Every bid move is capped at ±20% per step, and terms with fewer clicks than your threshold aren't touched. Re-run the roast weekly and adjust gradually." },
        ]}
      />
      <ToolJsonLd tool={tool} />
    </>
  );
}
