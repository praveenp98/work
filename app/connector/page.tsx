import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { statusLine } from "@/lib/status";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Rocco in Claude and ChatGPT: connector setup, tools and privacy",
  description: "Add Rocco to Claude or ChatGPT: your Amazon account's memory and watchdog inside your chat. Setup, every tool, example prompts, data and privacy.",
  alternates: { canonical: "/connector" },
};

const URL = `${SITE.url}/mcp/login`;
const TOOLS: [string, string, "Read" | "Adds a record" | "Changes saved data" | "Changes Amazon (after your yes)"][] = [
  ["todays_jobs", "Today's jobs from your connected Amazon account: the same jobs and codes as your dashboard, what each changes in Amazon, and your 30-day sales, ad spend, ACoS and TACoS.", "Read"],
  ["prepare_changes", "Lists exactly what will change in Amazon for the codes you picked, and asks for your yes. Changes nothing.", "Adds a record"],
  ["make_changes", "Makes the changes you said yes to in Amazon (dry run first), logs each one, and reports the result per change. Works once, within 15 minutes of your yes.", "Changes Amazon (after your yes)"],
  ["undo_change", "Puts one change Rocco made back the way it was in Amazon.", "Changes Amazon (after your yes)"],
  ["aplus_plan", "Plans a full A+ page (10 images in 5 sections) from your live listing, and from your brand page when you paste its link. Changes nothing.", "Adds a record"],
  ["aplus_make_images", "Makes the A+ images from your product photos and shows the whole page in the chat, plus a preview link. Changes nothing in Amazon.", "Adds a record"],
  ["aplus_prepare_publish", "Shows exactly which product's A+ page will be replaced and asks for your yes (or gives the $19 link for that listing first).", "Adds a record"],
  ["aplus_publish", "Puts the A+ page you approved on the product in Amazon. Amazon reviews it before shoppers see it.", "Changes Amazon (after your yes)"],
  ["aplus_undo", "Puts the A+ page the product had before back.", "Changes Amazon (after your yes)"],
  ["keyword_watch", "Your top searches: winning more of each one or slipping, from Amazon's Search Query Performance (or your ads' impressions), with one next step each.", "Read"],
  ["ai_shopping_check", "Does a listing answer the 20 questions shoppers ask AI shopping assistants? Score out of 20, the exact words that answer each, and fixes. Any product link works too.", "Read"],
  ["listing_copy_draft", "Writes 3 titles, 5 bullets and backend search terms from the searches that already sell the product. Changes nothing.", "Adds a record"],
  ["listing_copy_publish", "Puts the title, bullets or search terms you approved on the listing; Amazon checks each first.", "Changes Amazon (after your yes)"],
  ["listing_undo", "Puts the old title, bullets or search terms back.", "Changes Amazon (after your yes)"],
  ["listing_calendar", "This month's plan for your best sellers: rising searches, the season coming up, the words your listing misses. Title core words, main image and price stay locked.", "Read"],
  ["listing_month_prepare", "Plans this month's bullets and backend search terms for one product and shows them next to the current text. Uses searches from your other connected tools (rank tracker, keyword tool) when Claude hands them over. Changes nothing.", "Adds a record"],
  ["listing_event_add", "Adds your own event (a launch, your sale, a product's season) to the listing calendar. Repeats every year; Rocco re-plans three weeks before. Changes nothing in Amazon.", "Adds a record"],
  ["listing_month_publish", "Puts this month's bullets or search terms you approved on the listing, keeps the old text for Undo, and checks the result after 14 and 28 days.", "Changes Amazon (after your yes)"],
  ["rocco_usage", "Your plan, listing makeovers left and today's limits.", "Read"],
  ["launch_plan", "For a product not on Amazon yet: a dated 90-day launch plan and the checklist before you ship (barcodes, Brand Registry, category approval, listing text, labels). Changes nothing.", "Read"],
  ["log_change", "Another tool (Amazon's own connectors, Helium 10, Seller Central) records what it just changed in your Rocco change log. Changes nothing in Amazon.", "Adds a record"],
  ["account_log", "Every change to your Amazon account(s), whichever tool made it, with filters: Rocco's, reported ones, and ones Amazon recorded that no tool claimed.", "Read"],
  ["account_log_summary", "The last days per account: changes by tool, changes outside Rocco, alerts (budget doubled, title changed, changes at night).", "Read"],
  ["aplus_status", "Listings left and the price of another.", "Read"],
  ["rocco_brief", "Your daily brief: results of past changes, changes due for a check, approved fixes not applied yet, trends per brand.", "Read"],
  ["analyze_report", "Analyzes Amazon report rows (from Amazon's own connectors or an exported file) and returns findings plus a numbered approval list. Saves a snapshot so results can be measured later.", "Adds a record"],
  ["rocco_plan", "Which reports and columns a job needs (morning check, wasted searches, budgets, restock...).", "Read"],
  ["listing_gaps", "Converting search terms missing from your title, bullets or backend keywords.", "Read"],
  ["export_changes", "The approved change list in Amazon Ads API format, or Bulksheets rows to upload yourself.", "Read"],
  ["apply_changes", "Records changes you applied (by code) and sets a 7-day follow-up so Rocco can measure them.", "Changes saved data"],
  ["list_changes", "Everything applied with Rocco: what, when, why, follow-up date and measured result.", "Read"],
  ["revert_changes", "Marks logged changes as reverted and returns the exact undo steps.", "Changes saved data"],
  ["set_brand_settings", "Saves target ACoS, break-even, protected brand terms and the click threshold for negatives.", "Changes saved data"],
  ["setup_check", "How to connect Amazon's official Ads and Selling Partner connectors.", "Read"],
  ["amazon_ads_playbook", "Rocco's rules and thresholds for judging an ads account.", "Read"],
  ["breakeven_acos", "Break-even ACoS, target ACoS and max CPC for a product.", "Read"],
  ["coupon_profit", "Profit per unit before and after a coupon, and the deepest safe discount.", "Read"],
  ["roast_ads_report", "A quick graded audit of a search term report: what's leaking and where.", "Read"],
  ["bfcm_surge_plan", "Day-by-day Black Friday / Cyber Monday budget and bid plan.", "Read"],
  ["workspace_link", "The link to your Rocco dashboard.", "Read"],
  ["activate_license", "Attaches a Rocco license key to your workspace.", "Adds a record"],
];
const PROMPTS = [
  "Rocco, what needs my attention today?",
  "Show me today's jobs, then block the wasted searches.",
  "Analyze my last 30 days of search terms and show me what to block.",
  "Did the bid changes I made last week work?",
  "Claude suggested restructuring my campaigns. Check that against what's worked in my account.",
  "Set my target ACoS to 25% and never negate my brand name.",
  "Make an A+ page for my best seller that looks like my website: <link>.",
];

/** Public docs for the Claude / ChatGPT directory listings (required by both). */
export default function Page() {
  return (
    <section className="pr">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Rocco for Claude and ChatGPT", applicationCategory: "BusinessApplication", operatingSystem: "Web", url: `${SITE.url}/connector`, publisher: { "@type": "Organization", name: SITE.name, url: SITE.url } }} />
      <header className="pr-head">
        <span className="h5-kicker">Rocco connector</span>
        <h1>Your Amazon account&apos;s memory, inside Claude and ChatGPT.</h1>
        <p className="pr-sub">Claude and ChatGPT give great advice. Rocco keeps the receipts: what was changed, why, and whether it worked. Add Rocco to your chat and ask about your Amazon business with your real history behind every answer.</p>
        <p className="fine">Changes from a chat go through the same checks as the dashboard; none has been made from a chat on a live account yet. {statusLine("sp_bids_negatives")} {statusLine("brand_ads", false)} {statusLine("listing_copy", false)} {statusLine("aplus", false)}</p>
      </header>

      <section className="pr-sec">
        <h2>Set up (2 minutes)</h2>
        <ol className="cx-steps">
          <li><b>Claude:</b> Settings → Connectors → find <b>Rocco</b> in the directory (or <b>Add custom connector</b> and paste <code>{URL}</code>) → Connect → sign in to Rocco with Google.</li>
          <li><b>ChatGPT:</b> open the apps directory, find <b>Rocco</b>, and connect → sign in to Rocco with Google.</li>
          <li>For your Amazon data, also connect Amazon&apos;s own Ads and Selling Partner connectors where available, or upload a report. Rocco analyzes what you give it.</li>
          <li>In a new chat, ask: <i>&ldquo;Rocco, what needs my attention today?&rdquo;</i></li>
        </ol>
        <p className="fine">Nothing changes in Amazon unless you say yes. Rocco lists exactly what it will change; only after your yes in the chat does it make those changes (with an active Rocco plan and your Amazon connected to Rocco). Every change is logged with who approved it and can be undone. Plans: <Link href="/pricing">rocco.works/pricing</Link>.</p>
      </section>

      <section className="pr-sec">
        <h2>Try these prompts</h2>
        <ul className="cx-prompts">{PROMPTS.map((p) => <li key={p}>&ldquo;{p}&rdquo;</li>)}</ul>
        <p>More prompts to copy: <Link href="/tools/ad-roast">the ad audit</Link> and <Link href="/tools/account-check">the account check</Link>. Skills for Claude: <a href="/skills/rocco-amazon-check.zip" download>rocco-amazon-check.zip</a> (account and ad checks) and <Link href="/aplus-skill">the A+ skill</Link>.</p>
      </section>

      <section className="pr-sec">
        <h2>Every tool</h2>
        <div className="cmp-wrap">
          <table className="cmp-t">
            <thead><tr><th>Tool</th><th>What it does</th><th>Type</th></tr></thead>
            <tbody>{TOOLS.map(([n, d, t]) => <tr key={n}><th scope="row"><code>{n}</code></th><td data-label="What it does">{d}</td><td data-label="Type">{t}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="fine">&ldquo;Changes saved data&rdquo; means Rocco&apos;s own records (your change log and settings). Only the &ldquo;Changes Amazon&rdquo; tools touch your Amazon account, and only after you approved the exact list in the chat. Your assistant asks you before running these.</p>
      </section>

      <section className="pr-sec">
        <h2>Data and privacy</h2>
        <ul className="cx-prompts">
          <li>Sign-in is OAuth 2.0 with your Google account. Rocco never sees your Amazon password.</li>
          <li>Rocco receives only what a tool needs: the report rows you analyze, the codes you apply, the settings you save. It does not read your chat history, memory or files.</li>
          <li>Stored: a summary of each report you analyze (totals, top search terms, findings), your change log, results and brand settings, so Rocco can measure results. Raw report files aren&apos;t kept. Everything stays until you delete your workspace.</li>
          <li>Never sold, never shared with other sellers. Full policy: <Link href="/privacy">rocco.works/privacy</Link>.</li>
          <li>Disconnect any time in your assistant&apos;s connector settings. Delete everything: email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.</li>
        </ul>
      </section>

      <section className="pr-sec">
        <h2>Support</h2>
        <p>Email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>, usually answered the same day. Rocco is an independent tool, not affiliated with Amazon, Anthropic or OpenAI.</p>
      </section>
    </section>
  );
}
