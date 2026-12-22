import { honestStatus } from "@/lib/status";
import { ConnectNote, HireButton } from "@/components/home/HireButton";
import { BrandLogo } from "@/components/BrandLogo";
import { LiveHero } from "@/components/home/LiveHero";
import { ChatPlay, Reveal } from "@/components/home/Reveal";
import { DemoVideo } from "@/components/demo/DemoVideo";
import { LogDemo } from "@/components/home/LogDemo";
import { NewTools } from "@/components/home/NewTools";
import { StickyHire } from "@/components/home/StickyHire";
import { JsonLd } from "@/components/JsonLd";
import { ForYou } from "@/components/home/ForYou";
import { brandAdsObjection } from "@/lib/brand-ads-copy";
import { VeenByline, VeenSection } from "@/components/home/Veen";
import { EVERYONE, PERSONAS } from "@/lib/home-personas";
import { googleOn } from "@/lib/google";
import { PLAN, PRICE, RESELLER_PRICE } from "@/lib/pricing";
import { AGENCY } from "@/lib/tier";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import Link from "next/link";
import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const revalidate = 60;

// Homepage positioning (Dec 8): one page for all four buyers (brand owners, agencies, resellers, vendors). Each one
// picks themselves in "Who's reading?" and gets their own objections answered (lib/home-personas.ts).
export const metadata: Metadata = {
  title: { absolute: "Rocco: the AI Amazon manager that never misses a morning" },
  description: `For Amazon brands, agencies, resellers and vendors. Rocco checks your ads, stock, Buy Box and listings every morning, shows what to fix and why, and makes the change in Amazon when you approve. Every change logged, measured and undoable. Connect free; ${GUARANTEE_DAYS}-day money-back guarantee.`,
  alternates: { canonical: "/" },
};

/** What Rocco does, tagged with who it's for. Only built features; vendor mode is marked early access. */
const JOBS: { ic: string; t: string; d: string; who: string }[] = [
  { ic: "✂️", t: "Stop wasted ad spend", d: "Searches with clicks and no orders, blocked. Bids and budgets moved to what's profitable, capped at ±20%.", who: "Brands · Agencies" },
  { ic: "🚚", t: "Stay in stock", d: "Restock warnings before you run out, and ads eased on products that can't ship.", who: "Brands · Resellers" },
  { ic: "🏆", t: "Win back the Buy Box", d: "Why you lost it (price, Prime, Amazon itself or seller metrics), and a one-tap price match that never goes under your floor.", who: "Resellers" },
  { ic: "⏳", t: "Clear aged stock", d: "What to drop in price or pull out before long-term storage fees eat the margin.", who: "Resellers" },
  { ic: "🛡️", t: "Defend your brand", d: "How much of the clicks and sales on searches for your own brand name go to other brands, and what to do about it.", who: "Brands" },
  { ic: "📋", t: "Run every client from one queue", d: "Approvals across all accounts, junior and senior roles, reports under your agency's name.", who: "Agencies" },
  { ic: "🧾", t: "Make sense of POs and deductions", d: "Fill rate, shortages and which deductions look worth disputing. Early access.", who: "Vendors" },
  { ic: "💬", t: "Answer anything by text", d: "Ask on iMessage, WhatsApp or Slack and get an answer from your real numbers in seconds.", who: "Everyone" },
];

const STEPS: { n: string; t: string; d: string }[] = [
  { n: "1", t: "I check everything, every morning", d: "Ads, stock, Buy Box and listings, ranked by how much money is at stake. No asking required." },
  { n: "2", t: "You see the reason and tap approve", d: "On the dashboard, in Slack, or reply 1 to a text. Or let small, safe fixes through inside rules you set." },
  { n: "3", t: "I make the change in Amazon", d: "Checked with Amazon first, logged with who approved it, and undoable in one tap." },
  { n: "4", t: "Then I check it worked", d: "Blocked searches are judged after 7 days, bids, budgets and new campaigns after 14, never on a day or two. Skip a fix and tell me why, and I stop suggesting it." },
];

const FAQ: [string, string][] = [
  ["Who decides the strategy?", "You do. After connecting you set what matters (profit, balance or growth), your target ACoS, your margin, a monthly budget limit and what never to touch. I say the plan back in plain English and every job follows it. Agencies set one per client."],
  ["How fast do I see fixes?", "Usually within hours of connecting. Amazon's full history keeps loading for a day or two; I only need the last 30 days to start."],
  ["What exactly can you change?", `Negative keywords, bids, budgets, new exact campaigns from proven searches, campaign names and portfolios, and (on Rocco Reseller) prices within your min and max. On Hire Rocco, also new Sponsored Brands product image ads, and listing search terms, titles, bullets, product details and A+ pages, each with your approval. ${honestStatus()} Restock and deduction problems come with the exact steps.`],
  ["Which AI runs Rocco? Do I need my own?", "Anthropic's Claude Opus 5.5 reads your numbers, ranks the jobs and writes the reasons. The money math (bid limits, break-even, budget caps, restock quantities) runs on fixed, tested rules, so the AI never invents a number. It's included; you don't need an AI subscription."],
  ["Which marketplaces?", "Every Amazon marketplace DataDoe connects: US, UK, EU, Canada, India, Japan, Australia and more, Seller Central and Amazon Ads (Vendor Central in early access). Changes are verified live in the US so far; other marketplaces are in early access."],
  ["How do I get my money back?", `Email us within ${GUARANTEE_DAYS} days of paying. Every cent back, no call. Cancel any time after that.`],
];

const agencyLow = `$${AGENCY.bands[AGENCY.bands.length - 1].perMonthYearlyCents / 100}`;
const agencyHigh = `$${AGENCY.bands[0].perMonthYearlyCents / 100}`;

const PLANS = [
  { who: "Brands & vendors", name: "Hire Rocco", price: PRICE.annual, per: "a year", alt: `or ${PRICE.monthly} a month`, pts: ["Flat at any ad spend, whole team", "Ads, stock, listings and brand defense", "Vendor mode included (early access)"], intent: { plan: "annual" }, href: "/pricing", hot: true },
  { who: "Agencies", name: "Rocco Agency", price: `${agencyLow}–${agencyHigh}`, per: "per account / mo", alt: `billed yearly, from ${AGENCY.minSeats} accounts`, pts: ["One queue for every client", "Junior and senior roles, per-client kill switch", "White-label client reports"], intent: { plan: "agency_annual", seats: AGENCY.minSeats }, href: "/agency" },
  { who: "Resellers", name: "Rocco Reseller", price: RESELLER_PRICE.annual, per: "a year", alt: `or ${RESELLER_PRICE.monthly} a month · OA, RA and wholesale`, pts: ["Buy Box cause + price match with your floor", "Aged stock: drop the price or pull it", "Works next to your repricer"], intent: { plan: "reseller_annual", tier: "reseller" as const }, href: "/reseller" },
];

export default async function Home() {
  const google = googleOn();
  return (
    <section className="home">
      <div className="h5-hero">
        <div className="h5-copy">
          <span className="h5-kicker">For Amazon brands, agencies, resellers and vendors</span>
          <h1 className="h5-h1">The Amazon manager that never misses a morning.</h1>
          <p className="h5-sub">Rocco checks your ads, stock, Buy Box and listings every day, shows you what to fix and why, and makes the change in Amazon when you tap approve. Every change is logged, measured and undoable.</p>
          <div className="h5-cta">
            <HireButton google={google} label="Connect your Amazon · free →" className="btn hire-cta" />
            <DemoVideo className="btn ghost" />
          </div>
          <p className="h5-alt"><ConnectNote /></p>
          <nav className="h5-who" aria-label="Jump to your answers"><span>I&apos;m</span>{PERSONAS.map((p) => <a key={p.id} href={`#${p.id}`}><span aria-hidden>{p.emoji}</span> {p.short}</a>)}</nav>
          <VeenByline />
        </div>
        <div className="h5-vis"><LiveHero /></div>
      </div>

      <ul className="hstrip" aria-label="Why it's safe">
        <li><b>Free</b> to connect and look around</li>
        <li><b>Nothing changes</b> without your approval</li>
        <li><b>Every change</b> logged and undoable</li>
        <li><b>{GUARANTEE_DAYS} days</b> to get every cent back</li>
      </ul>

      <NewTools />

      <section className="hband fy-band" id="for-you">
        <span id="brand" className="fy-anchor" /><span id="agency" className="fy-anchor" /><span id="reseller" className="fy-anchor" /><span id="vendor" className="fy-anchor" />
        <div className="center-head">
          <span className="kicker">Who&apos;s reading?</span>
          <h2 className="big-h">Tell me who you are.<br /><span className="blue">I&apos;ll answer what you&apos;re thinking.</span></h2>
          <p className="hs-lede center-lede">A brand owner, an agency, a reseller and a vendor worry about different things. Pick yours.</p>
        </div>
        <ForYou google={google} more={{ brand: [brandAdsObjection()] }} />
      </section>

      <VeenSection />

      <section className="hband soft" id="how">
        <div className="two">
          <div className="two-text">
            <span className="kicker">How it works</span>
            <h2 className="big-h">You approve.<br /><span className="blue">I do the rest.</span></h2>
            <ol className="hway">
              {STEPS.map((s, i) => <Reveal as="li" key={s.n} delay={i * 90}><span className="hway-n">{s.n}</span><div><b>{s.t}</b><p>{s.d}</p></div></Reveal>)}
            </ol>
          </div>
          <div className="two-vis"><Reveal><LogDemo /></Reveal></div>
        </div>
      </section>

      <section className="hband" id="jobs">
        <div className="center-head">
          <span className="kicker">What I handle</span>
          <h2 className="big-h">The whole job, not just the ads.</h2>
          <p className="hs-lede center-lede">A few clear jobs each morning, ranked by money. Here&apos;s what&apos;s on the list, and who it&apos;s for.</p>
        </div>
        <ul className="hjobs hjobs4">
          {JOBS.map((j, i) => <Reveal as="li" key={j.t} delay={i * 60}><span className="hjobs-ic" aria-hidden>{j.ic}</span><div><b>{j.t}</b><p>{j.d}</p></div><em>{j.who}</em></Reveal>)}
        </ul>
      </section>

      <section className="hband soft">
        <div className="two">
          <div className="two-text">
            <span className="kicker">Where you already talk</span>
            <h2 className="big-h">Text me like your Amazon manager.</h2>
            <p className="two-lede">Ask why sales dipped, whether to restock, or what happened to the Buy Box, and I answer in seconds from your real numbers, at 2 PM or 2 AM. Send a screenshot and I read it. Reply 1 and the fix is made.</p>
            <ul className="hmsg-ch" aria-label="Where you can text me">
              <li><BrandLogo app="imessage" size={20} /> iMessage</li><li><BrandLogo app="whatsapp" size={20} /> WhatsApp</li><li><BrandLogo app="slack" size={20} /> Slack</li>
            </ul>
          </div>
          <div className="two-vis">
            <ChatPlay lines={[
              { me: true, text: "why did sales drop yesterday?" },
              { text: <>Sales were $1,912, down 18% on your usual Tuesday. Your Bamboo Board 3-pack held the Buy Box only 64% of the day, and &ldquo;Kitchen – Exact&rdquo; ran out of budget by mid-afternoon. Buy Box is back to 98%. Raise that budget $40 → $60? Reply 1 to approve.</> },
              { me: true, text: "1" },
              { text: <>Done in Amazon ✅ Budget is $60. I&apos;ll check in a week and tell you if it paid off.</> },
            ]} />
            <p className="fine sample-note">Sample conversation · made-up brand and numbers</p>
          </div>
        </div>
      </section>

      <section className="hband tw-band" id="doubts">
        <div className="center-head">
          <span className="kicker">Still not sure?</span>
          <h2 className="big-h">The questions everyone asks first.</h2>
          <p className="hs-lede center-lede">Straight answers, including the ones that don&apos;t flatter us.</p>
        </div>
        <ul className="hw">
          {EVERYONE.map((e, i) => <Reveal as="li" key={e.k} delay={i * 70}><span className="hw-k"><span aria-hidden>{e.icon}</span> {e.k}</span><h3>{e.q}</h3><p>{e.a}</p><Link href={e.link.href}>{e.link.label} →</Link></Reveal>)}
        </ul>
      </section>

      <section className="hband soft" id="price">
        <div className="center-head">
          <span className="kicker">Pricing</span>
          <h2 className="big-h">Flat prices. Never a cut of your ad spend.</h2>
          <p className="hs-lede center-lede">Connect free and see everything first. You pay when you approve your first change, and you have {GUARANTEE_DAYS} days to change your mind.</p>
        </div>
        <ul className="hplans">
          {PLANS.map((p, i) => (
            <Reveal as="li" key={p.name} delay={i * 90} className={p.hot ? "hot" : ""}>
              <span className="hplans-who">{p.who}</span>
              <b className="hplans-name">{p.name}</b>
              <p className="hplans-price"><span>{p.price}</span> {p.per}</p>
              <p className="hplans-alt">{p.alt}</p>
              <ul>{p.pts.map((x) => <li key={x}>{x}</li>)}</ul>
              <HireButton google={google} {...p.intent} label="Connect free →" className={p.hot ? "btn hire-cta" : "btn ghost"} />
              <Link className="hplans-more" href={p.href}>Details →</Link>
            </Reveal>
          ))}
        </ul>
        <p className="fine center-fine">Want to see how that stacks up? <Link href="/compare">Rocco vs Dr. PPC, Ads Agent, a VA, an agency and more →</Link></p>
      </section>

      <section className="hband">
        <div className="center-head"><h2 className="big-h">Questions</h2></div>
        <div className="hfaq">
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
        <p className="center-fine fine"><Link href="/answers">All answers, grouped by who&apos;s asking →</Link></p>
      </section>

      <section className="hband hfinal">
        <h2 className="big-h">Tomorrow morning, I&apos;ll have your list ready.</h2>
        <HireButton google={google} label="Connect your Amazon · free →" className="btn hire-cta" />
        <p className="fine">Free to connect · pay at your first approval · not affiliated with Amazon</p>
      </section>

      <StickyHire price={PRICE.from} google={google} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: SITE.name, url: SITE.url, logo: `${SITE.url}/icon.svg`, sameAs: [SITE.x] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Rocco", applicationCategory: "BusinessApplication", operatingSystem: "Web", url: SITE.url, description: SITE.description, offers: [{ "@type": "Offer", name: "Hire Rocco, yearly", price: (PLAN.annualCents / 100).toFixed(2), priceCurrency: "USD" }, { "@type": "Offer", name: "Hire Rocco, monthly", price: (PLAN.monthlyCents / 100).toFixed(2), priceCurrency: "USD" }] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [...FAQ.map(([q, a]) => ({ q, a })), ...EVERYONE.map((e) => ({ q: e.q, a: e.a }))].map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </section>
  );
}
