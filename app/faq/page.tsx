import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SITE } from "@/lib/site";
import { PRICE, KIT_PRICE } from "@/lib/pricing";
import { EXTRA_ACCOUNT_CENTS } from "@/lib/accounts";
import { MAKEOVER } from "@/lib/makeover";
import { AGENCY } from "@/lib/tier";
import { PARTNER_SHARE } from "@/lib/partners";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { honestStatus } from "@/lib/status";

const TITLE = "Questions sellers and agencies ask before hiring Rocco";
const DESC = "Straight answers: Rocco vs Claude or ChatGPT with Amazon's connectors, flat price vs % of ad spend, what is live and what is dry-run checked, guardrails, Brand Registry, data safety, agencies and partners.";

export const metadata: Metadata = { title: TITLE, description: DESC, alternates: { canonical: "/faq" }, openGraph: { title: TITLE, description: DESC, url: `${SITE.url}/faq`, images: ["/opengraph-image"] } };

/**
 * Objection answers (fix plan Dec 22, 2026, P1). Every line is checked against the code: prices from lib/pricing /
 * lib/tier, status from lib/status, guardrails from lib/rules, partner terms from lib/partners. Lines the plan marked
 * [confirm] (FBM support, which plans earn partner commission, acquirer questions) are left out until Praveen confirms.
 */
const SELLERS: { q: string; a: string }[] = [
  { q: "Why not just use Claude or ChatGPT with Amazon's connectors?", a: "Claude and ChatGPT can read your account and, with Amazon's connectors, make changes. Rocco adds what a chat doesn't do by itself: it checks the account every morning without being asked, keeps bids within ±20% a step and never past break-even, keeps a log of every change and who approved it, and checks on real data whether it worked. You can use Rocco inside Claude or ChatGPT, so you don't have to pick one." },
  { q: "How does the price compare with tools that charge a % of ad spend?", a: `Rocco's price is flat: Hire Rocco is ${PRICE.monthly} a month or ${PRICE.annual} a year at any ad spend. Dr. PPC lists $299 a month plus 2% of ad spend on its standard plan, which is $5,988 a year at $10k a month in ads. The comparison pages show each tool's price and say when that tool is the better pick.` },
  { q: "Does it actually make changes in my account, or only prepare them?", a: `${honestStatus()} Connecting is free and read-only, so you can see the plan for your account before paying.` },
  { q: "What stops it from wrecking my bids?", a: "By default every change waits for your tap. Bids move at most 20% a step, nothing goes past your break-even, budget raises stay inside your monthly ad budget limit, and automatic changes (only if you switch them on) are capped at 25 a day. Every change is logged with the old value, and most can be undone in one tap." },
  { q: "What about seasonal products?", a: "Rocco Listings re-plans bullets and backend search terms ahead of Prime Day, Prime Big Deal Days, Black Friday, gifting days and any date you add. The title's core words, the main image and the price stay locked, and you approve each line." },
  { q: "Will it change my title, main image or price?", a: "In the monthly listing calendar the title's core words, the main image and the price are locked. The main image is never changed anywhere. Hire Rocco doesn't change prices. Rocco Reseller can match a lost Buy Box or lower an aged-stock price, only inside the min and max you set and only after you approve." },
  { q: "Do I need Brand Registry?", a: "For Sponsored Brands ads and A+, yes. The listing calendar reads Search Query Performance and Brand Analytics, which both need Brand Registry. Ad jobs, stock and Buy Box jobs don't." },
  { q: "Which marketplaces work? What about Vendor Central?", a: "Rocco connects every Amazon marketplace DataDoe supports. Changes have been verified live in the US so far; other marketplaces are in early access. Vendor Central is early access." },
  { q: "Is my data safe? Who is DataDoe?", a: "You sign in on Amazon's own page, so Rocco never sees your password. DataDoe is an Amazon-approved data partner; Rocco reads and writes through it using Amazon's official APIs, with no scraping. Your data isn't sold or shared, and it isn't used to train AI models. You can remove access in Seller Central under Manage your apps, and in Amazon Ads under app access." },
  { q: "What if I also use Helium 10, Pacvue or an agency?", a: "Rocco Logs writes every change on your accounts into one log, whichever tool made it: Amazon's own ad history, a daily listing check, and tools you use through Claude. It shows what each setting was before, so you or your agency can see what happened and put it back." },
  { q: "Does it help with AI shopping assistants like Rufus?", a: "The free AI shopping check writes the questions shoppers ask AI assistants about your product and shows which ones your listing answers, with the exact words. With Amazon connected it also finds the empty product details AI reads and fills them with you. It doesn't show your rank in any AI assistant: nobody outside Amazon can see that without scraping." },
  { q: "Who built this, and does it have customers?", a: "Rocco is built by Veen, who manages Amazon ad accounts every day. Rocco is new, so there are no case studies yet, and we won't show made-up ones. Connect free and see every fix it finds on your own account, with its dollar value, before you pay." },
  { q: "How do I cancel or delete my data?", a: `Cancel from the link in your Dodo receipt email, or email human@rocco.works from the email you paid with; Rocco keeps working until the end of the period you paid for. To delete everything, email human@rocco.works; closing your Rocco deletes your organisation's data within 30 days. Plans have a ${GUARANTEE_DAYS}-day money-back guarantee.` },
  { q: "What do the Launch kit, the A+ skill and extra accounts cost?", a: `The Launch kit is ${KIT_PRICE} once for one product: listing copy, images, an A+ page, a 90-day plan and the pre-ship checklist. The A+ skill is $${MAKEOVER.priceUsd} per listing. Hire Rocco includes ${MAKEOVER.included} listing makeovers and 3 Amazon accounts; each extra account is $${EXTRA_ACCOUNT_CENTS / 100} a month.` },
];

const AGENCIES: { q: string; a: string }[] = [
  { q: "How do we onboard many client accounts?", a: `Rocco Agency is for ${AGENCY.minSeats} or more client accounts. Connect each client's Amazon with Amazon's own sign-in, about 2 minutes each, and add teammates by email. One agency login covers all clients, and every change log line shows who approved it.` },
  { q: "Can reports carry our name?", a: "Yes. Set your agency's name on the Account page and it shows as \"Prepared by\" on each client's report, which you can save as PDF. Rocco Logs adds a client report of what changed on each account." },
  { q: "What does the partner program pay?", a: `${Math.round(PARTNER_SHARE * 100)}% of every payment, for as long as the referred seller stays a paying customer, paid after the ${GUARANTEE_DAYS}-day guarantee. Sellers who arrive through your link are tagged to you for 60 days. Details: rocco.works/partners.` },
];

export default function Page() {
  const all = [...SELLERS, ...AGENCIES];
  return (
    <section className="pr">
      <header className="pr-head">
        <span className="h5-kicker">Questions</span>
        <h1>Before you hire Rocco</h1>
        <p className="pr-sub">The questions sellers and agencies ask first, answered straight. Anything else: <a href="mailto:human@rocco.works">human@rocco.works</a>, a person replies.</p>
      </header>
      <section className="lk-sec lk-faq">
        <h2>Sellers and brand owners</h2>
        {SELLERS.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        <h2>Agencies and partners</h2>
        {AGENCIES.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
      </section>
      <p className="fine">More: <Link href="/help">Help</Link> · <Link href="/pricing">Pricing</Link> · <Link href="/data-policy">Data policy</Link> · <Link href="/compare">Comparisons</Link></p>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: all.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </section>
  );
}
