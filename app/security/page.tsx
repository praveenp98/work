import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { STATUS, statusTag, type FeatureKey } from "@/lib/status";

const TITLE = "Security, architecture and what is live";
const DESC = "How Rocco connects to Amazon (DataDoe, official APIs, no scraping), the safeguards on every change, what it depends on, and which features have run live versus passed Amazon's dry-run checks.";
export const metadata: Metadata = { title: TITLE, description: DESC, alternates: { canonical: "/security" }, openGraph: { title: TITLE, description: DESC, url: `${SITE.url}/security`, images: ["/opengraph-image"] } };

/**
 * For technical reviewers and buyers (fix plan Dec 22, P2-9 / P2-12). Summarises docs/data-policy.md and /agent; the
 * status table reads lib/status.ts, the same source as help, llms files and product pages. Public-safe: no keys,
 * hostnames or internals beyond what the data policy already says.
 */
export default function Page() {
  return (
    <section className="prose">
      <h1>Security, architecture and what is live</h1>
      <p>For a technical reviewer, a partner or anyone deciding whether to connect an account. Full detail: <Link href="/data-policy">data policy</Link> and <Link href="/agent">Rocco as an automated agent</Link>.</p>

      <h2>How Rocco reaches Amazon</h2>
      <ul>
        <li>The seller signs in on Amazon&apos;s own page. Rocco never sees or stores a password.</li>
        <li>Rocco never calls Amazon directly. Every read and change goes through DataDoe, an Amazon-approved developer, which calls the Selling Partner API and the Amazon Ads API under the seller&apos;s authorization.</li>
        <li>Official Amazon APIs only. No scraping and no browser automation. Reading a public product page is used only as a fallback when official data is missing a field.</li>
      </ul>

      <h2>Safeguards on every change</h2>
      <ul>
        <li>Nothing changes until a person approves it (dashboard, text, or Claude/ChatGPT through the Rocco connector), or under an auto-approve rule the account owner switched on, inside hard caps: bids ±20% a step, never past break-even, budgets inside the monthly limit, at most 25 automatic changes a day.</li>
        <li>Every change is dry-run checked with Amazon first, sent once, logged with the old and new value and who approved it, and most can be undone in one tap.</li>
        <li>A stop switch blocks every read and change Rocco asks for, for one account, one organisation or everyone, within one minute. A separate switch turns off every live Amazon change at once while dry runs keep working.</li>
        <li>Each account&apos;s data is used for that account only, including between the client accounts of one agency.</li>
        <li>Amazon data is never used to train AI models. Uploaded report files are deleted after 24 hours; closing your Rocco deletes your organisation&apos;s data within 30 days.</li>
      </ul>

      <h2>What Rocco runs on</h2>
      <ul>
        <li>Amazon data and changes: DataDoe (Selling Partner API, Amazon Ads API).</li>
        <li>Reading, ranking and writing: Anthropic&apos;s Claude API. Money maths (bids, break-even, budgets, restock) runs on fixed, tested rules, not the model.</li>
        <li>Listing and A+ images: Google&apos;s Gemini API.</li>
        <li>Payments: Dodo Payments. Hosting and database: Vercel and Supabase.</li>
        <li>Claude and ChatGPT: a remote MCP connector with OAuth 2.0 sign-in (<Link href="/connector">rocco.works/connector</Link>).</li>
      </ul>

      <h2>What has run live, and what has passed dry-run checks</h2>
      <p>Amazon&apos;s dry run checks a change without making it. &ldquo;Live&rdquo; means it has been made on a real customer account. This table changes only after a real test.</p>
      <div className="tablewrap">
        <table className="fixes">
          <thead><tr><th>Feature</th><th>Status</th><th>Detail</th></tr></thead>
          <tbody>{(Object.keys(STATUS) as FeatureKey[]).map((k) => <tr key={k}><td>{STATUS[k].what.charAt(0).toUpperCase() + STATUS[k].what.slice(1)}</td><td>{statusTag(k)}</td><td>{STATUS[k].note}</td></tr>)}</tbody>
        </table>
      </div>

      <h2>Report a problem</h2>
      <p>Security issues and questions: <a href="mailto:human@rocco.works">human@rocco.works</a>. A person replies, usually the same day. Before you test anything, read the <Link href="/vdp">vulnerability disclosure policy</Link>: what is in scope, the rules, and our safe-harbour promise. Release history: <Link href="/changelog">changelog</Link>.</p>
    </section>
  );
}
