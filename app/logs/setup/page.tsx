import type { Metadata } from "next";
import Link from "next/link";
import { CopyBlock } from "@/components/logs/CopyBlock";
import { HOOK_INSTALL, PROJECT_INSTRUCTIONS, SETTINGS_SNIPPET } from "@/lib/log-setup";
import { SITE } from "@/lib/site";
import "@/app/logs.css";

export const metadata: Metadata = {
  title: "Set up Rocco Logs: one change log for every Amazon tool",
  description: "Log every change to your Amazon account, whichever tool makes it: Rocco, Amazon's own connectors in Claude, Helium 10, Seller Central. One Claude project with these instructions, or a Claude Code hook. Amazon's own change history fills the gaps.",
  alternates: { canonical: "/logs/setup" },
};

const CONNECTOR = `${SITE.url}/mcp/login`;

/** Rocco Logs setup (public): the project instructions for Claude / ChatGPT, and the Claude Code hook. */
export default function Page() {
  return (
    <section className="pr lg-setup">
      <header className="pr-head">
        <span className="h5-kicker">Rocco Logs · setup</span>
        <h1>One change log for every tool you use on Amazon.</h1>
        <p className="pr-sub">Rocco already reads Amazon&apos;s own change history every day, so changes show up whoever made them. Two minutes of setup adds the missing part: <b>which tool made the change, and why</b>.</p>
      </header>

      <section className="pr-sec">
        <h2>1. Connect Rocco (free)</h2>
        <ol className="cx-steps">
          <li>In Claude: Settings → Connectors → Add custom connector → paste <code>{CONNECTOR}</code> → Connect. In ChatGPT: open the apps directory, find <b>Rocco</b> and connect (same steps as on <Link href="/connector">the connector page</Link>).</li>
          <li>Connect your Amazon account on your Rocco page. It&apos;s free and read-only: you see the last year of changes Amazon recorded in your ads straight away.</li>
        </ol>
      </section>

      <section className="pr-sec">
        <h2>2. One project for all Amazon work</h2>
        <p>Make one project in Claude (or ChatGPT) called <b>Amazon</b>, turn on Rocco and your other Amazon tools in it, and paste this into the project&apos;s instructions. Do your Amazon work in that project.</p>
        <CopyBlock text={PROJECT_INSTRUCTIONS} label="Copy the instructions" />
        <p className="fine">Best effort: the AI logs a change when it follows these instructions. A change made outside the project still shows up from Amazon&apos;s own records, marked “outside Rocco”.</p>
      </section>

      <section className="pr-sec">
        <h2>3. Claude Code (optional)</h2>
        <p>If you run Amazon tools from Claude Code, a small hook logs every change automatically after each tool call. It sends only the tool&apos;s name and ids or values (campaign, SKU, bid, budget, price); never keys, emails or addresses. Read-only calls aren&apos;t logged.</p>
        <ol className="cx-steps">
          <li>Download the hook: <a href="/logs/rocco-log-hook.mjs" download>rocco-log-hook.mjs</a> (needs Node 18+), or run:<CopyBlock text={HOOK_INSTALL} /></li>
          <li>Set <code>ROCCO_TOKEN</code> to your Rocco link token (the part after <code>/w/</code> in your Rocco page address), e.g. in your shell profile. Keep it private: it opens your Rocco.</li>
          <li>Add this to <code>~/.claude/settings.json</code> (or download <a href="/logs/claude-settings.json" download>claude-settings.json</a>):<CopyBlock text={SETTINGS_SNIPPET} /></li>
        </ol>
      </section>

      <section className="pr-sec">
        <h2>What&apos;s in the log</h2>
        <ul className="cx-prompts">
          <li><b>Rocco&apos;s changes</b>: who approved each one, and whether it worked.</li>
          <li><b>Changes other tools reported</b> through the project or the hook, matched with Amazon&apos;s own record when it comes in.</li>
          <li><b>Amazon&apos;s ads change history</b>, every day: bids, budgets, on/off, new campaigns and keywords in Sponsored Products and Sponsored Brands, with the exact time.</li>
          <li><b>Amazon&apos;s ads settings</b>, checked about every 2 days: budgets, on/off, bids and placements in Sponsored Products, Brands and Display. Shown as &ldquo;seen between&rdquo; two checks.</li>
          <li><b>A daily listing snapshot</b>: title, bullets, backend search terms, description, price and status. Daily, so two changes on one day show as one.</li>
          <li><b>Listing change notices</b> for title, bullets, description and images (Brand Registry products, once switched on in DataDoe), <b>coupon and promotion changes</b>, and a <b>weekly A+ check</b>.</li>
          <li>Filters, sorts and search; downloads as CSV, JSON or Markdown for any AI; alerts (budget doubled, bid doubled, title changed outside Rocco, changes at night). Paid plans add “Put it back” (with your approval) and a monthly client report per account.</li>
        </ul>
        <p className="fine">Rocco is an independent tool, not affiliated with Amazon, Anthropic or OpenAI. <Link href="/connector">All connector tools</Link>.</p>
      </section>
    </section>
  );
}
