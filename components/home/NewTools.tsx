import Link from "next/link";
import { statusLine } from "@/lib/status";
import { brandAdsCard } from "@/lib/brand-ads-copy";

/**
 * Home (Dec 21): Brand ads + the four listing + log products, each linked to where it works today.
 * Claims must stay true: the AI shopping check and the 90-day plan are free without an account; the listing calendar
 * needs Amazon connected (it reads Search Query Performance and Brand Analytics); the log fills from Amazon's own ads
 * change history once connected, and other tools report into it through Claude (docs/LOGS.md).
 */
const LINES: { at: string; tool: string; what: string; st: string; ok?: boolean }[] = [
  { at: "09:14", tool: "Helium 10 via Claude", what: "bid $1.20 → $0.95 “bamboo board”", st: "logged" },
  { at: "11:02", tool: "Seller Central", what: "title changed by hand", st: "alert" },
  { at: "13:40", tool: "Rocco", what: "January bullets live", st: "approved", ok: true },
  { at: "14:05", tool: "Amazon Ads", what: "budget $40 → $55 “Exact”", st: "worked", ok: true },
];

export function NewTools() {
  const sb = brandAdsCard();
  return (
    <section className="hband nt" id="listings-logs">
      <div className="nt-head">
        <span className="kicker">New in Rocco</span>
        <h2 className="big-h">Brand ads made for you, listings kept right, every change written down.</h2>
        <p className="hs-lede">Five things every Amazon account needs and nobody does for them. Two are free without signing up.</p>
        <p className="fine">{statusLine("brand_ads", false)} {statusLine("listing_copy", false)}</p>
      </div>
      <div className="nt-grid four">
        <Link href="/brand-ads" className="nt-card">
          <span className="chip ai">{sb.chip}</span>
          <h3>Brand ads</h3>
          <p>{sb.text}</p>
          <b>Make my brand ad</b>
        </Link>
        <Link href="/tools/ai-shopping-check" className="nt-card">
          <span className="chip ai">Free, no login</span>
          <h3>AI shopping check</h3>
          <p>Paste your product link. Rocco writes the 20 questions shoppers ask AI shopping assistants about your kind of product and shows which ones your listing answers, word for word.</p>
          <b>Check my listing</b>
        </Link>
        <Link href="/launch" className="nt-card">
          <span className="chip ai">90-day plan free</span>
          <h3>Launch kit</h3>
          <p>For a product not on Amazon yet: photos in, the listing, images and A+ page out, plus a dated plan for your first 90 days and the checklist before you ship.</p>
          <b>Start my launch kit</b>
        </Link>
        <Link href="/start" className="nt-card">
          <span className="chip">Connect Amazon</span>
          <h3>Listing calendar</h3>
          <p>Every month Rocco reads what your shoppers searched (Search Query Performance and Brand Analytics), lines it up with Prime Day, the holidays and your own dates, then rewrites your bullets and search terms. Your core title and main image stay. You approve; Undo in one tap.</p>
          <b>See my 12 months</b>
        </Link>
        <Link href="/logs/setup" className="nt-card nt-log">
          <span className="chip">Every tool</span>
          <h3>Change log</h3>
          <p>One log for every change, whichever tool made it: Rocco, Helium 10, Amazon&apos;s own connectors, a person in Seller Central. Filter it, share it with a client, or let your AI read it.</p>
          <div className="console nt-console" aria-label="Example log, made-up numbers">
            {LINES.map((l) => (
              <div className="logline" key={l.at}><time>{l.at}</time><span><span className="by">{l.tool}</span> {l.what}</span><span className={l.ok ? "ok" : l.st === "alert" ? "undo" : ""}>{l.st}</span></div>
            ))}
          </div>
          <b>Set up my log</b>
        </Link>
      </div>
    </section>
  );
}
