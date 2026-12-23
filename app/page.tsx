import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { CopyPrompt } from "@/components/home3/CopyPrompt";
import { ProductPrompts } from "@/components/home3/ProductPrompts";
import { LeadCapture } from "@/components/LeadCapture";
import { JsonLd } from "@/components/JsonLd";
import { FOUNDER, photoUrl } from "@/lib/founder";
import { CHATS, CONNECTOR_URL, HOME_FAQ, PRODUCTS, SETUP_PROMPT, VS_AMAZON, type Chat } from "@/lib/home-mcp";
import { LISTINGS_PRICE, PRICE } from "@/lib/pricing";
import { AGENCY } from "@/lib/tier";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { statusLine } from "@/lib/status";
import { SITE } from "@/lib/site";
import "./home3.css";

export const revalidate = 60;

// Home v3 (Dec 23): Rocco is pitched as one product, the MCP connector for Claude and ChatGPT. Every product is a
// prompt you paste (lib/home-mcp.ts). Replaces the Dec 8 four-persona dashboard page (personas live on /pricing,
// /agency, /reseller and the answers hub).
export const metadata: Metadata = {
  title: { absolute: "Rocco: run your Amazon account from Claude" },
  description: "Rocco is an MCP connector for Claude and ChatGPT. Paste one prompt to cut wasted ad spend, fix bids, rewrite listings, make A+ pages and see every change in your Amazon account, with your yes before anything changes. Free to connect.",
  alternates: { canonical: "/" },
};

const inClaude = PRODUCTS.filter((p) => p.where === "claude").length;
const agencyLow = `$${AGENCY.bands[AGENCY.bands.length - 1].perMonthYearlyCents / 100}`;

export default function Home() {
  const photo = photoUrl();
  return (
    <div className="m3">
      <section className="m3-hero" id="start">
        <Image className="m3-mascot" src="/brand/rocco-hero.png" alt="Rocco the raccoon holding a magnifying glass" width={150} height={180} priority />
        <h1>Run your Amazon account<br /><span>from Claude.</span></h1>
        <p className="m3-lede">Rocco is an MCP connector that gives Claude and ChatGPT your real Amazon numbers and the hands to act on them. Ask, read the reason, say yes. Rocco makes the change in Amazon and remembers whether it worked.</p>
        <div className="m3-hero-box">
          <p className="m3-hint">Copy this prompt into Claude to start</p>
          <CopyPrompt text={SETUP_PROMPT} where="hero" note="Works in Claude, Claude Code and ChatGPT" className="big" />
          <p className="m3-or">Or add it yourself: Settings → Connectors → Add custom connector → <code>{CONNECTOR_URL}</code></p>
        </div>
        <ul className="m3-trust">
          <li>Free to connect</li>
          <li>Nothing changes without your yes</li>
          <li>Every change logged and undoable</li>
          <li>Amazon&apos;s official APIs, through DataDoe</li>
        </ul>
      </section>

      <section className="m3-founder" aria-label="Who built Rocco">
        {photo ? <Image src={photo} alt={FOUNDER.name} width={72} height={72} /> : <span className="m3-v">V</span>}
        <blockquote>
          <p>&ldquo;{FOUNDER.line}&rdquo;</p>
          <footer><b>{FOUNDER.name}</b> · built Rocco · <a href={FOUNDER.x} rel="noopener">@veenonx</a></footer>
        </blockquote>
      </section>

      <section className="m3-sec" id="products">
        <header className="m3-head">
          <h2>Every Rocco product is <span>one prompt.</span></h2>
          <p>Paste it into Claude. Jobs that take an hour by hand become one message and your yes. {inClaude} of these work end to end in Claude today.</p>
        </header>
        <ProductPrompts />
        <p className="m3-fine">&ldquo;By hand&rdquo; times are Veen&apos;s estimates from managing Amazon ad accounts, not a lab test. Before any of these prompts can change Amazon, add the connector and connect your account (the prompt at the top walks you through it).</p>
      </section>

      <section className="m3-sec m3-band" id="how">
        <header className="m3-head"><h2>Set up in three steps</h2><p>All the work happens in your chat. You never switch tabs.</p></header>
        <ol className="m3-steps">
          <li><b>Copy the prompt</b><p>Paste it into Claude, Claude Code or ChatGPT. Your assistant walks you through adding Rocco.</p></li>
          <li><b>Connect Amazon</b><p>Sign in with Google, then connect Seller Central and Amazon Ads through DataDoe. Free, read only to start.</p></li>
          <li><b>Ask for anything</b><p>Rocco answers from your real numbers. When it&apos;s a change, it shows the exact list and waits for your yes.</p></li>
        </ol>
      </section>

      <section className="m3-sec" id="watch">
        <header className="m3-head"><h2>Watch Rocco work</h2><p>An example account with made-up numbers, as it looks in Claude.</p></header>
        <div className="m3-chats">{CHATS.map((c, i) => <ChatDemo key={c.id} c={c} flip={i % 2 === 1} />)}</div>
      </section>

      <section className="m3-sec m3-band" id="vs">
        <header className="m3-head"><h2>Rocco and Amazon&apos;s own Claude plugin</h2><p>Amazon&apos;s Selling Partner plugin brings Seller Central into Claude. Rocco adds your ads, the memory and the result checks. Use both.</p></header>
        <div className="m3-vs-wrap">
          <table className="m3-vs">
            <thead><tr><th scope="col"><span className="sr">Feature</span></th><th scope="col">Rocco</th><th scope="col">Amazon&apos;s plugin</th></tr></thead>
            <tbody>{VS_AMAZON.map(([f, r, a]) => <tr key={f}><th scope="row">{f}</th><td className={r ? "y" : "n"}>{r ? "Yes" : "No"}</td><td className={a ? "y" : "n"}>{a ? "Yes" : "No"}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="m3-fine">Amazon&apos;s plugin per its listing in the Claude plugin directory, checked Dec 22, 2026; beta terms can change. <Link href="/compare/amazon-selling-partner-claude">Full comparison</Link>.</p>
      </section>

      <section className="m3-sec m3-safe" id="safe">
        <div>
          <h2>Nothing goes live until you say yes.</h2>
          <p>Rocco lists exactly what will change, for exactly which campaign or listing. Your yes works once, for 15 minutes. Every change is logged with who approved it, judged after 7 or 14 days, and can be undone in one step.</p>
          <p className="m3-fine">{statusLine("sp_bids_negatives")} Changes from a chat go through the same checks as the dashboard. <Link href="/security">Security and what is live</Link>.</p>
        </div>
        <pre className="m3-log" aria-label="Example change log">{`09:02  todays_jobs        12 jobs · read only
09:04  prepare_changes    N1 · 6 negatives · waiting for yes
09:05  make_changes       6/6 ok · approved by you
09:05  follow-up          judge on Dec 30
       undo N1            puts all 6 back`}</pre>
      </section>

      <section className="m3-sec m3-lead" id="pack">
        <div>
          <h2>Not ready to connect?</h2>
          <p>Take the prompts with you. Get the Rocco prompt pack: every prompt on this page plus the free Claude skill for the Amazon account check. Use it with any Amazon data you already have in Claude.</p>
          <p>Or check one listing right now, no account needed: <Link href="/tools/ai-shopping-check">does your listing answer what shoppers ask AI?</Link></p>
        </div>
        <LeadCapture leadMagnet="prompt-pack" title="Send me the prompt pack" cta="Get the prompt pack" downloadUrl="/skills/rocco-amazon-check.zip" downloadLabel="Download the Claude skill (.zip)">
          <ul className="m3-pack">{PRODUCTS.map((p) => <li key={p.id}><b>{p.name}:</b> {p.prompt}</li>)}</ul>
        </LeadCapture>
      </section>

      <section className="m3-sec" id="pricing">
        <header className="m3-head"><h2>Pricing</h2><p>Free to connect and look around. Pay when you want Rocco to make changes. {GUARANTEE_DAYS}-day money-back guarantee.</p></header>
        <ul className="m3-plans">
          <li><h3>Free</h3><p className="m3-price">$0</p><p>No card. Connect, ask anything, see today&apos;s jobs. Read only.</p><a className="m3-btn ghost" href="#start">Copy the prompt</a></li>
          <li><h3>Rocco Listings</h3><p className="m3-price">{LISTINGS_PRICE.monthly}<small>/mo</small></p><p>Listing calendar, rewrites and AI shopping checks for 3 listings, plus a makeover a month.</p><Link className="m3-btn ghost" href="/listings">See Listings</Link></li>
          <li className="hot"><h3>Hire Rocco</h3><p className="m3-price">{PRICE.monthly}<small>/mo</small></p><p>Everything: ads, stock, listings, A+ pages, brand defense, the change log. Flat at any ad spend. Or {PRICE.annual} a year.</p><Link className="m3-btn" href="/pricing">See plans</Link></li>
          <li><h3>Agencies</h3><p className="m3-price">from {agencyLow}<small>/account/mo</small></p><p>Every client in one place, roles, reports under your name. From {AGENCY.minSeats} accounts, billed yearly.</p><Link className="m3-btn ghost" href="/agency">For agencies</Link></li>
        </ul>
      </section>

      <section className="m3-sec" id="faq">
        <header className="m3-head"><h2>Questions</h2></header>
        <div className="m3-faq">{HOME_FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>

      <section className="m3-end">
        <h2>Let Rocco run it.</h2>
        <p>Copy the prompt and paste it into Claude.</p>
        <CopyPrompt text={SETUP_PROMPT} where="footer" note="Works in Claude, Claude Code and ChatGPT" className="big" />
        <p className="m3-fine">Prefer a dashboard? <Link href="/connect">Connect Amazon on rocco.works</Link> instead. Same jobs, same approvals.</p>
      </section>

      <JsonLd data={{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Rocco", applicationCategory: "BusinessApplication", operatingSystem: "Web", url: SITE.url, description: metadata.description, offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free to connect; paid plans to make changes" } }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: HOME_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}

function ChatDemo({ c, flip }: { c: Chat; flip: boolean }) {
  return (
    <article className={`m3-chat-row ${flip ? "flip" : ""}`}>
      <div className="m3-chat-copy">
        <span className="m3-verb">{c.verb}</span>
        <h3>{c.title}</h3>
        <p>{c.sub}</p>
      </div>
      <div className="m3-chat" role="group" aria-label={`Example: ${c.title}`}>
        <div className="m3-chat-bar"><span>Claude</span><em>Rocco connected · example account</em></div>
        <div className="m3-chat-body">
          {c.lines.map((l, i) => <p key={i} className={`m3-msg ${l.who}`}>{l.who === "rocco" && <b>Rocco</b>}{l.text}</p>)}
          {c.table && <table className="m3-tbl"><thead><tr>{c.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{c.table.rows.map((r) => <tr key={r[0]}>{r.map((x, j) => <td key={j}>{x}</td>)}</tr>)}</tbody></table>}
          {c.ask && <p className="m3-msg rocco ask">{c.ask}</p>}
        </div>
        {c.log && <div className="m3-chat-log">{c.log.map((l) => <code key={l}>{l}</code>)}</div>}
      </div>
    </article>
  );
}
