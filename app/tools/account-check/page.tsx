import type { Metadata } from "next";
import Link from "next/link";
import { AccountCheck } from "@/components/AccountCheck";
import { Faq } from "@/components/Faq";
import { ToolJsonLd } from "@/components/ToolJsonLd";
import { toolBySlug } from "@/lib/tools";
import { ClaudePrompts } from "@/components/ClaudePrompts";
import { ClaudeSetup } from "@/components/ClaudeSetup";
import { ACCOUNT_PROMPTS } from "@/lib/claude-prompts";

const tool = toolBySlug("account-check")!;
export const metadata: Metadata = { title: "Free Amazon Account Check in Claude: Ads, Budgets, Stock, Listings", description: tool.description, alternates: { canonical: "/tools/account-check" } };

export default function Page() {
  return (
    <>
      <span className="tag live">Free · runs in Claude · no spreadsheets</span>
      <h1>Ask Claude to check your whole Amazon account.</h1>
      <p className="muted" style={{ fontSize: 18, maxWidth: 720 }}>Turn on Rocco once and ask Claude every morning. Rocco reads your live account and lists what to fix across ads, budgets, stock, new campaigns and listings, most money first. Nothing changes in Amazon unless you approve it.</p>
      <section style={{ marginTop: 32 }}>
        <h2>Set up once (3 minutes)</h2>
        <ClaudeSetup />
      </section>
      <section style={{ marginTop: 32 }}>
        <h2>Prompts to paste into Claude</h2>
        <ClaudePrompts prompts={ACCOUNT_PROMPTS} />
      </section>
      <details className="cp-file">
        <summary>Prefer files? Drop in the reports you already have</summary>
        <p className="muted">Files are read in your browser and never sent to us.</p>
        <AccountCheck />
      </details>
      <section className="prose">
        <h2>What Rocco checks</h2>
        <ul>
          <li><b>Search terms:</b> junk searches to negate, hidden winners to harvest, bids to change.</li>
          <li><b>Campaigns:</b> profitable campaigns running out of budget, and campaigns above breakeven.</li>
          <li><b>Placements:</b> whether Top of search, Rest of search or Product pages deserve more or less.</li>
          <li><b>Sales and traffic:</b> ASINs with traffic but no sales, lost buy box, TACoS.</li>
          <li><b>Stock:</b> SKUs about to run out (ease off ads), dead and overstocked stock.</li>
          <li><b>Account structure:</b> auto campaigns with no negatives, keywords bidding against each other, outlier bids.</li>
        </ul>
        <p>Want Rocco to make the fixes too? <Link href="/pricing">Pick a plan</Link>: you approve each change in Claude or on your dashboard, it&apos;s logged, and Undo puts it back.</p>
      </section>
      <Faq items={[
        { q: "Is it free?", a: "Yes. Connecting Amazon and asking these questions is free and read-only. Making the changes for you is part of a paid plan, and only after your yes." },
        { q: "Are my files uploaded?", a: "If you use the file option, no: it runs in your browser. If you connect, Rocco keeps your account numbers to track results; email human@rocco.works and everything is deleted." },
        { q: "Does it work in ChatGPT?", a: "Yes. Add the same connector link in ChatGPT and paste the same prompts." },
        { q: "How is the Rocco Score (file option) calculated?", a: "It starts at 100 and drops for each issue found: more for urgent ones (money-losing campaigns, stockouts, junk search terms), less for minor ones." },
      ]} />
      <ToolJsonLd tool={tool} />
    </>
  );
}
