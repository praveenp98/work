import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { statusTag, type FeatureKey } from "@/lib/status";

const TITLE = "Changelog";
const DESC = "What shipped in Rocco and when, with each feature's status: live, dry-run checked, read-only or early access.";
export const metadata: Metadata = { title: TITLE, description: DESC, alternates: { canonical: "/changelog" }, openGraph: { title: `Rocco ${TITLE}`, description: DESC, url: `${SITE.url}/changelog`, images: ["/opengraph-image"] } };

/** Public release history (fix plan Dec 22, P2-10). Newest first. Status reads lib/status.ts; add a line per release. */
const RELEASES: { date: string; title: string; text: string; href?: string; status?: FeatureKey }[] = [
  { date: "2026-12-22", title: "AI shopping page", text: "One page per account: the product details AI shopping assistants read (empty catalog fields, suggestions quoted from your listing, filled only with your yes, each with Undo) and the questions check.", href: "/tools/ai-shopping-check", status: "listing_copy" },
  { date: "2026-12-21", title: "Brand ads", text: "Sponsored Brands product image ads from the searches that already sell, bids worked back from your price, Pause to undo. Hire Rocco and Rocco Agency.", href: "/brand-ads", status: "brand_ads" },
  { date: "2026-12-21", title: "Rocco Listings, Rocco Logs, Launch kit", text: "A monthly listing calendar from Search Query Performance, Brand Analytics and the season; one change log across every tool that touches an account; a launch kit for a new product. Free AI shopping check.", href: "/pricing", status: "listing_copy" },
  { date: "2026-12-17", title: "Listing rewrite and keyword watch", text: "Rewrite a listing from the searches that sell it, with Undo; watch your share of the searches that matter (Search Query Performance).", href: "/listings", status: "listing_copy" },
  { date: "2026-12-14", title: "A+ skill in Claude", text: "A full A+ page planned and made in Claude, shown in the chat, published after your yes; Undo puts the previous page back.", href: "/aplus-skill", status: "aplus" },
  { date: "2026-12-13", title: "Searches to rank for", text: "Brand Analytics searches that fit a product and that you don't bid on, as one exact campaign you approve.", status: "sp_other" },
  { date: "2026-12-09", title: "Rocco connector for Claude and ChatGPT", text: "Today's jobs in the chat; Rocco lists the exact changes, and makes them only after your yes, through the same path as the dashboard. Undo from the chat. No change has been made from a chat on a live account yet.", href: "/connector", status: "sp_other" },
  { date: "2026-12-09", title: "Competitors to target", text: "Price check against competitor pages from your own ads; one product-targeting campaign where you're cheaper.", status: "sp_other" },
  { date: "2026-12-08", title: "Invoice vault and first live negatives", text: "Upload invoices, match them to ASINs, download a pack per ASIN. Negative keywords made live on a US account.", status: "sp_bids_negatives" },
  { date: "2026-12-06", title: "First live bid changes", text: "Bid changes approved and made live on a US account, logged per change.", status: "sp_bids_negatives" },
  { date: "2026-12-03", title: "Rocco Reseller and Rocco Agency", text: "A plan for arbitrage and wholesale sellers (Buy Box match, aged stock, sourcing check) and per-account pricing for agencies.", href: "/agency", status: "prices" },
  { date: "2026-11-25", title: "Hire Rocco", text: "Connect Amazon, approve today's jobs in one tap, Rocco makes them in Amazon. 14-day money-back guarantee.", href: "/pricing", status: "sp_bids_negatives" },
];

export default function Page() {
  return (
    <section className="prose">
      <h1>Changelog</h1>
      <p>What shipped and when. The status shows whether a feature has run on a real customer account (Live) or passed Amazon&apos;s dry-run checks only. Details: <Link href="/security">security and status</Link>.</p>
      {RELEASES.map((r) => (
        <article key={r.date + r.title} style={{ marginTop: 20 }}>
          <h2 style={{ marginBottom: 4 }}>{r.title}</h2>
          <p className="fine" style={{ margin: 0 }}><time dateTime={r.date}>{new Date(r.date + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</time>{r.status ? ` · ${statusTag(r.status)}` : ""}</p>
          <p>{r.text}{r.href ? <> <Link href={r.href}>More</Link></> : null}</p>
        </article>
      ))}
    </section>
  );
}
