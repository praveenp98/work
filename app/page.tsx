import { ConnectNote, HireButton } from "@/components/home/HireButton";
import { BrandLogo } from "@/components/BrandLogo";
import { LiveHero } from "@/components/home/LiveHero";
import { ChatPlay, CountUp, PriceBars, Reveal } from "@/components/home/Reveal";
import { TryDemo } from "@/components/home/TryDemo";
import { DemoVideo } from "@/components/demo/DemoVideo";
import { LogDemo } from "@/components/home/LogDemo";
import { StickyHire } from "@/components/home/StickyHire";
import { Urgency, ValueCalc } from "@/components/start/ValueCalc";
import { JsonLd } from "@/components/JsonLd";
import { ForYou } from "@/components/home/ForYou";
import { EVERYONE, PERSONAS } from "@/lib/home-personas";
import { googleOn } from "@/lib/google";
import { PLAN, PRICE } from "@/lib/pricing";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import Link from "next/link";
import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const revalidate = 60;

// Homepage positioning (Dec 3): brand owners spending $3,000+ a month on Sponsored Products.
export const metadata: Metadata = {
  title: { absolute: "Rocco: your Amazon ads, managed every morning. You just tap approve." },
  description: `For Amazon brand owners spending $3,000+ a month on Sponsored Products. Rocco reads your ads, stock and listings daily, finds the money leaks, and makes each fix in Amazon when you approve it. ${PRICE.annual}/year or ${PRICE.monthly}/month, ${GUARANTEE_DAYS}-day money-back guarantee.`,
  alternates: { canonical: "/" },
};

const JOBS: { ic: string; t: string; d: string; tag: string }[] = [
  { ic: "✂️", t: "Block searches that waste money", d: "Clicks with no orders, found every morning and blocked in one tap.", tag: "Ads" },
  { ic: "📉", t: "Fix bids that overspend", d: "Down where ACoS runs hot, up where winners are starved. Capped, explained, undoable.", tag: "Ads" },
  { ic: "🌱", t: "Turn winners into exact campaigns", d: "Searches that already sell get their own exact campaign, created in one click.", tag: "Ads" },
  { ic: "💰", t: "Move budget to what's profitable", d: "Raise budgets that run out while profitable, cut the ones losing money.", tag: "Ads" },
  { ic: "🚚", t: "Stay in stock", d: "Restock warnings before you run out, and ads eased on products that can't ship.", tag: "Seller Central" },
  { ic: "🗂️", t: "Tidy hundreds of campaigns", d: "One naming system and one portfolio per product, so your account reads at a glance.", tag: "Structure" },
];

const VS: [string, string, string][] = [
  ["Who notices the problem", "You, if you think to ask", "Me, every morning"],
  ["Who decides what to do", "You, from a pile of numbers", "Me, with the reason shown"],
  ["Who makes the change", "You, in Seller Central", "Me, after you tap approve"],
  ["Who checks it worked", "Nobody", "Me, a week later, measured"],
  ["Remembers your account", "Starts fresh every chat", "Every change before and after me, every result, your style"],
];

const FAQ: [string, string][] = [
  ["Is it safe to connect my account?", "You sign in on Amazon's own page through DataDoe, an Amazon-approved data partner. I never see your password, nothing changes without your approval (unless you turn on autopilot yourself), every change is checked with Amazon first, logged, and undoable. Remove access anytime in Seller Central."],
  ["Who decides the strategy?", "You. Right after connecting, you tell me what matters (profit, balance or growth), your target ACoS, your margin, a monthly ad budget limit, what never to cut, and products with a different goal. I say the plan back in plain English, and every job I suggest follows it. Change it any time."],
  ["How fast do I see fixes?", "Usually within hours of connecting. Amazon's full history keeps loading in the background for a day or two; I only need the last 30 days to start."],
  ["What exactly can you change?", "Negative keywords, bids, budgets, new exact campaigns from proven searches, campaign names and portfolios. Restock, listing and Buy Box problems come with the exact steps."],
  ["Can I just text you questions?", "Yes. Text me on iMessage or WhatsApp, or @Rocco in Slack, the way you'd text an Amazon manager: \"why did ACoS jump?\", \"should I restock the 3-pack?\". I answer in seconds from your connected account, read screenshots you send, and when a fix fits, reply 1 to approve it."],
  ["Which AI runs Rocco?", "Anthropic's Claude Opus 5.5. It reads your account's numbers, ranks today's jobs and writes the reason for each, answers your questions on the dashboard, iMessage, WhatsApp and Slack, and reads screenshots you send. The money math (bid limits, break-even, budget caps, restock quantities) runs on fixed, tested rules, so the AI never invents a number, and changes only happen when you approve them (or inside the autopilot level you chose). It's on every plan; no AI subscription of your own needed."],
  ["Do I need Claude or any other AI?", "No. I'm the AI, running on Claude Opus 5.5. Everything happens on your Rocco page and in your messages."],
  ["Which marketplaces?", "Works with every Amazon marketplace DataDoe connects: US, UK, EU, Canada, India, Japan, Australia and more, Seller Central and Amazon Ads. Changes verified live in the US so far; other marketplaces in early access."],
  ["What if it's not worth it?", `${PLAN.guaranteeDays}-day money-back guarantee: if you don't like the fixes I give you, ask for your money back. Cancel anytime.`],
];

/**
 * One angle: I run your Amazon, you approve. One action: Hire Rocco (sign up → pay → connect Amazon → today's work).
 */
export default async function Home() {
  const google = googleOn();
  return (
    <section className="home">
      <div className="h5-hero">
        <div className="h5-copy">
          <span className="h5-kicker">For brand owners spending $3,000+ a month on Sponsored Products</span>
          <h1 className="h5-h1">Your Amazon ads, managed every morning. You just tap approve.</h1>
          <p className="h5-sub">Rocco reads your ads, stock and listings daily, finds the money leaks, and makes each fix in Amazon when you approve it. Every change is logged and can be undone. {PRICE.annual}/year or {PRICE.monthly}/month, {GUARANTEE_DAYS}-day money-back guarantee.</p>
          <div className="h5-cta">
            <HireButton google={google} label="Connect your Amazon · free →" className="btn hire-cta" />
            <DemoVideo className="btn ghost" />
            <TryDemo />
          </div>
          <nav className="h5-who" aria-label="Jump to your answers"><span>I&apos;m</span>{PERSONAS.map((p) => <a key={p.id} href={`#${p.id}`}><span aria-hidden>{p.emoji}</span> {p.short}</a>)}</nav>
          <p className="h5-alt"><ConnectNote /></p>
          <ol className="h5-flow" aria-label="How it starts"><li><b>Connect</b> Amazon in 2 minutes</li><li><b>See everything</b>: every job, your account history, profit per product, my plan</li><li><b>Pay</b> when you approve the first change</li></ol>
          <ul className="h5-proof">
            <li>✓ Amazon&apos;s own sign-in</li>
            <li>✓ Nothing changes without you</li>
            <li>✓ Every change logged &amp; undoable</li>
            <li>✓ Text me on iMessage, WhatsApp or Slack</li>
            <li>✓ Powered by Claude Opus 5.5</li>
          </ul>
        </div>
        <div className="h5-vis"><LiveHero /></div>
      </div>

      <section className="hband fy-band" id="for-you">
        <span id="brand" className="fy-anchor" /><span id="agency" className="fy-anchor" /><span id="reseller" className="fy-anchor" /><span id="vendor" className="fy-anchor" />
        <div className="center-head">
          <span className="kicker">Who&apos;s reading?</span>
          <h2 className="big-h">Tell me who you are.<br /><span className="blue">I&apos;ll answer what you&apos;re thinking.</span></h2>
          <p className="hs-lede center-lede">A brand owner, an agency, a reseller and a vendor worry about different things. Pick yours.</p>
        </div>
        <ForYou google={google} />
      </section>

      <section className="hband soft" id="how">
        <div className="center-head">
          <span className="kicker">What I handle</span>
          <h2 className="big-h">The whole job, every morning.</h2>
          <p className="hs-lede">Not 20 tiny tweaks. A few clear jobs, ranked by money, each approved with one tap.</p>
        </div>
        <ul className="hjobs">
          {JOBS.map((j, i) => <Reveal as="li" key={j.t} delay={i * 90}><span className="hjobs-ic" aria-hidden>{j.ic}</span><div><b>{j.t}</b><p>{j.d}</p></div><em>{j.tag}</em></Reveal>)}
        </ul>
      </section>

      <section className="hband soft">
        <div className="two">
          <div className="two-text">
            <span className="kicker">Gets sharper every week</span>
            <h2 className="big-h">I learn how you work.</h2>
            <p className="two-lede">Skip a fix and tell me why in one tap: &ldquo;not my strategy&rdquo;, &ldquo;too risky&rdquo;, &ldquo;already done&rdquo;. I stop suggesting what you don&apos;t want, and every change I make is measured a week later, so my next call is better than my last. On day one I also read Amazon&apos;s change history for your ads, so I know what was tried before me.</p>
          </div>
          <div className="two-vis">
            <Reveal className="hlearn">
              <p className="hlearn-q">Why skip this?</p>
              <div className="hlearn-chips"><span>✅ Already done</span><span className="on">🧭 Not my strategy</span><span>⚠️ Too risky</span><span>⏰ Not now</span></div>
              <p className="hlearn-a">🧠 Noted. Say it twice for this kind of fix and I&apos;ll stop suggesting it.</p>
              <div className="hlearn-roi"><span>Rocco has saved you</span><b><CountUp to={1284} prefix="$" /></b><em>13× what I cost</em></div>
              <p className="fine sample-note">Sample account · made-up numbers, not a customer</p>
            </Reveal>
            <p className="fine h5-early">Early access: Rocco is new. We&apos;ll show real, dated results here as soon as the first accounts have them.</p>
          </div>
        </div>
      </section>

      <section className="hband">
        <div className="two">
          <div className="two-text">
            <span className="kicker">Every change, on the record</span>
            <h2 className="big-h">Nothing happens in the dark.</h2>
            <p className="two-lede">Every change I make is logged: what changed, why, who approved it and where, and whether it worked when I checked a week later. Changed your mind? Undo it. On day one I also read your account&apos;s own change history, so I know what was tried before me.</p>
          </div>
          <div className="two-vis"><Reveal><LogDemo /></Reveal></div>
        </div>
      </section>

      <section className="hband soft">
        <div className="center-head">
          <span className="kicker">Not another data connector</span>
          <h2 className="big-h">Other tools give you data.<br /><span className="blue">I give you decisions.</span></h2>
          <p className="hs-lede">Plenty of tools pipe Amazon numbers into a dashboard or a chat window. You still have to spot the problem, decide, and go make the change. I do the job.</p>
        </div>
        <Reveal className="vs-wrap"><div className="vs" role="table" aria-label="Data tools vs Rocco">
          <div className="vs-row vs-head" role="row"><span role="columnheader" /><span role="columnheader">Amazon data tools</span><span role="columnheader">Rocco</span></div>
          {VS.map(([k, a, b], i) => <div key={k} className="vs-row rv-row" role="row" style={{ ["--d" as string]: `${i * 120}ms` }}><span role="rowheader">{k}</span><span role="cell">{a}</span><span role="cell"><b>{b}</b></span></div>)}
        </div></Reveal>
      </section>

      <section className="hband">
        <div className="two">
          <div className="two-text">
            <span className="kicker">Where your team already talks</span>
            <h2 className="big-h">Text me like your Amazon manager.</h2>
            <p className="two-lede">On iMessage, WhatsApp or Slack. Ask why sales dipped, what to do about a campaign, or whether to restock, and I answer in seconds with your real numbers, at 2 PM or 2 AM. Send a screenshot and I read it. Reply 1 and I make the change in Amazon.</p>
            <ul className="hmsg-ch" aria-label="Where you can text me">
              <li><BrandLogo app="imessage" size={20} /> iMessage</li><li><BrandLogo app="whatsapp" size={20} /> WhatsApp</li><li><BrandLogo app="slack" size={20} /> Slack</li>
            </ul>
            <ul className="hmsg-can">
              <li><b>Questions, answered from your account.</b> Sales, ACoS, stock, any campaign or search term.</li>
              <li><b>Morning brief, your way.</b> A one-line nudge, today&apos;s top 3 jobs, or approve by text.</li>
              <li><b>Midday budget alerts.</b> A winning campaign about to run dry? You hear before it stops.</li>
              <li><b>The whole team in one thread.</b> In Slack, @Rocco in any channel; every approval is named.</li>
            </ul>
          </div>
          <div className="two-vis">
            <ChatPlay lines={[
              { me: true, text: "why did sales drop yesterday?" },
              { text: <>Sales were $1,912, down 18% on your usual Tuesday. Two reasons: your Bamboo Board 3-pack held the Buy Box only 64% of the day, and &ldquo;Kitchen – Exact&rdquo; hit its budget cap by mid-afternoon. Buy Box is back to 98% today. Want me to raise that budget $40 → $60? Reply YES G1</> },
              { me: true, text: "YES G1" },
              { text: <>Done in Amazon ✅ Budget is $60. I&apos;ll check it a week from now and tell you if it paid off.</> },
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
        <ul className="tw">
          {EVERYONE.map((e, i) => <Reveal as="li" key={e.k} delay={i * 70}><span className="tw-k"><span aria-hidden>{e.icon}</span> {e.k}</span><h3>{e.q}</h3><p>{e.a}</p><Link href={e.link.href}>{e.link.label} →</Link></Reveal>)}
        </ul>
        <p className="tw-more"><Link href="/answers">All answers, grouped by who&apos;s asking →</Link></p>
      </section>

      <section className="hband soft" id="price">
        <div className="hire-box">
          <span className="kicker">Hire me</span>
          <h2 className="big-h">Put me to work<br />tomorrow morning.</h2>
          <Urgency />
          <div className="pb-box">
            <p className="pb-k">What you&apos;d pay in a year at $10k/mo in ads</p>
            <PriceBars rows={[
              { k: "Dr. PPC", note: "$299/mo + 2% of ad spend", v: 299 * 12 + 0.02 * 10000 * 12 },
              { k: "Rocco monthly", note: `${PRICE.monthly}/mo, flat`, v: (PLAN.monthlyCents / 100) * 12, us: true },
              { k: "Rocco yearly", note: "2 months free", v: PLAN.annualCents / 100, us: true },
            ]} />
            <p className="fine">Dr. PPC month-to-month price from their site (Nov 24, 2026). On their Full Circle Partner plan it&apos;s 2% of ad spend only. <a href="/compare">All comparisons →</a></p>
          </div>
          <div className="price-card">
            <div className="price-main"><b>{PRICE.annual}</b><span>a year · 2 months free</span></div>
            <p className="price-then">or {PRICE.monthly} a month · whole team · cancel anytime</p>
            <ul className="plist">
              <li>Every morning: today&apos;s jobs, ranked by money</li>
              <li>Approve and I make the change in Amazon</li>
              <li>Every change measured a week later</li>
              <li>Tidy your campaigns, restock and listing alerts</li>
              <li>Text me questions on iMessage, WhatsApp or Slack</li>
              <li>Seller Central + Amazon Ads, any marketplace</li>
            </ul>
            <HireButton google={google} label="Connect your Amazon · free →" className="btn hire-cta" />
            <p className="hire-try">🛡️ <b>{PRICE.tryIt}</b></p>
          </div>
          <ValueCalc />
        </div>
      </section>

      <section className="hband">
        <div className="center-head"><h2 className="big-h">Questions</h2></div>
        <div className="hfaq">
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
        <div className="center-cta"><HireButton google={google} label="Connect your Amazon · free →" className="btn hire-cta" /><p className="fine">Not affiliated with Amazon.</p></div>
      </section>

      <StickyHire price={PRICE.from} google={google} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: SITE.name, url: SITE.url, logo: `${SITE.url}/icon.svg`, sameAs: [SITE.x] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Rocco", applicationCategory: "BusinessApplication", operatingSystem: "Web", url: SITE.url, description: SITE.description, offers: [{ "@type": "Offer", name: "Yearly", price: (PLAN.annualCents / 100).toFixed(2), priceCurrency: "USD" }, { "@type": "Offer", name: "Monthly", price: (PLAN.monthlyCents / 100).toFixed(2), priceCurrency: "USD" }] }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </section>
  );
}
