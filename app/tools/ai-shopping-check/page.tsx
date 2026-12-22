import type { Metadata } from "next";
import Link from "next/link";
import { AiCheckFree } from "@/components/ai-ready/AiCheckFree";
import { Faq } from "@/components/Faq";
import { ToolJsonLd } from "@/components/ToolJsonLd";
import { FREE_AI } from "@/lib/ai-ready";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { googleOn } from "@/lib/google";
import { SITE } from "@/lib/site";
import { statusLine } from "@/lib/status";
import { toolBySlug } from "@/lib/tools";

/**
 * Free AI shopping check (Dec 21, docs/AI-SHOPPING-CHECK.md): paste a product link, get the 20 questions shoppers ask
 * AI shopping assistants about it, which ones the listing answers (exact words), a competitor side by side and the
 * fixes. Server-rendered SEO page + the client tool (components/ai-ready/AiCheckFree → /api/free/ai-check).
 */
export const dynamic = "force-dynamic"; // the connect button follows the Google env vars
const tool = toolBySlug("ai-shopping-check")!;
const TITLE = "Free AI Shopping Check for Amazon listings: does your listing answer what shoppers ask AI?";
export const metadata: Metadata = { title: TITLE, description: tool.description, alternates: { canonical: "/tools/ai-shopping-check" }, openGraph: { title: TITLE, description: tool.description, url: `${SITE.url}/tools/ai-shopping-check` } };

const FAQ = [
  { q: "What does the AI shopping check look at?", a: "The words in your listing: title, bullets and description (and, for connected accounts, the live listing in your account). AI shopping assistants answer shoppers from what a listing says. If a shopper asks whether a board fits a double sink and your listing never gives the size, the assistant has nothing to go on." },
  { q: "Where do the 20 questions come from?", a: "Claude writes the questions shoppers typically ask about your kind of product before they buy: fit, use, materials, care, what's in the box, comparisons. When you connect your Amazon account, the questions start from the full-sentence searches your own shoppers typed (Amazon's Search Query Performance report)." },
  { q: "Does this show my rank in Amazon's AI shopping assistant?", a: "No. Nobody outside Amazon can see that without scraping, and Rocco doesn't scrape. Rocco checks whether your listing contains the answers. Every \"answered\" shows the exact words from your listing, and Rocco drops any answer it can't find word for word." },
  { q: "What does \"partly\" mean?", a: "The listing touches the question but leaves the shopper unsure. For example it says \"large\" but never gives the size." },
  { q: "Can Rocco write the missing answers?", a: "Yes. It writes new bullets, a \"questions answered\" A+ module and short lines for your images, each tagged with the questions it answers. Facts Rocco can't know are left as [fill in: …] gaps for you, never made up." },
  { q: "Is the competitor check allowed?", a: "Rocco reads the one public product page you paste, once, and keeps nothing. It's the same page any shopper sees." },
  { q: "What's the \"Ask Claude\" part?", a: "Rocco asks Claude three shopper questions like \"best bamboo cutting board for meat\" and shows whether your brand comes up. It's what Claude said today from what it knows, without browsing. Answers change and differ between AI assistants, so treat it as a signal, not a ranking." },
  { q: "Does it check the product details too, not just the text?", a: "Yes, with your Amazon connected. Rocco reads Amazon's catalog record for the product and Amazon's list of details for its product type (material, special features, recommended uses, number of items and so on), and shows which are empty. It suggests a value only when your listing already says it, with the words as proof; you type the rest. It fills empty details only, after your yes, each with Undo." },
  { q: "Is there a limit?", a: `${FREE_AI.perIpDay} free checks a day. Connected accounts get up to 10 checks a day, with the searches their own shoppers typed.` },
];

export default function Page() {
  return (
    <section className="ar-page">
      <span className="tag">Free, no login</span>
      <h1>Does your listing answer what shoppers ask AI?</h1>
      <p className="muted ar-lede">Shoppers now ask AI shopping assistants things like &ldquo;will this fit a double sink?&rdquo; and the answer comes from your listing&apos;s words. Paste your product link: Rocco writes the 20 questions shoppers ask about it and shows which ones your listing answers, word for word.</p>
      <AiCheckFree google={googleOn()} />
      <section className="prose">
        <h2>How the score works</h2>
        <p>Each question is <b>answered</b> (your listing says it clearly), <b>partly</b> answered (it touches it but leaves the shopper unsure) or <b>not answered</b>. Every answer comes with the exact words from your listing. If Rocco can&apos;t find those words in your listing, the question counts as not answered. So the score can be low, but it&apos;s never inflated.</p>
        <p>The fix is usually small: one bullet that gives the size, a line that says how to clean it, an A+ module that answers the five questions everyone asks. Rocco writes those for you.</p>
        <h2>With your Amazon connected</h2>
        <p>Rocco reads your live listing and the searches your own shoppers typed for each product (Search Query Performance), checks every product, and sends the new bullets to Amazon after your yes, with Undo.</p>
        <p className="fine">{statusLine("listing_copy")}</p>
        <h2>Product details AI reads</h2>
        <p>AI shopping assistants also answer from a product&apos;s details on Amazon: material, special features, what it&apos;s for, how many in the pack. Those fields don&apos;t show in a pasted link, so this part needs your account connected. Rocco reads Amazon&apos;s catalog record and the list of details Amazon has for your kind of product, shows which are empty, and suggests a value only when your listing already says it. You fill the rest. Rocco only fills empty details, never changes one Amazon already shows, and every one has Undo.</p>
        <p>Connecting is free and read-only until you approve something. Plans come with a {GUARANTEE_DAYS}-day money-back guarantee. <Link href="/">See what else Rocco does</Link>.</p>
      </section>
      <Faq items={FAQ} />
      <ToolJsonLd tool={tool} />
    </section>
  );
}
