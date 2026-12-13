import { plainText } from "@/lib/answers-md";
import type { Metadata } from "next";
import Link from "next/link";
import { ANSWERS, BUYERS, type Buyer } from "@/lib/answers";
import { GUIDES } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Amazon seller answers: ads, listings, inventory and AI",
  description: "Straight answers from Rocco, the AI Amazon manager: ACoS, TACoS, negatives, Buy Box, suppressed listings, restock, and how an AI Amazon manager works.",
  alternates: { canonical: "/answers" },
};

const ORDER: Buyer[] = ["all", "brand", "reseller", "agency", "vendor"];

export default function Page() {
  return (
    <section className="answers-index">
      <h1>Ask me anything about Amazon.</h1>
      <p className="hello-lede">Straight answers, the way a senior Amazon manager would give them. For your own numbers, text me.</p>
      <p className="fine">Jump to: {ORDER.filter((b) => ANSWERS.some((a) => a.buyer === b)).map((b, i) => <span key={b}>{i ? " · " : ""}<a href={`#${b}`}>{BUYERS[b].label}</a></span>)}</p>
      {ORDER.map((b) => {
        const list = ANSWERS.filter((a) => a.buyer === b);
        if (!list.length) return null;
        return (
          <div key={b} id={b}>
            <h2>{BUYERS[b].label}</h2>
            <p className="fine">{BUYERS[b].blurb}</p>
            <ul className="answer-list">{list.map((a) => <li key={a.slug}><Link href={`/answers/${a.slug}`}><b>{a.q}</b><span>{a.topic} · {plainText(a.short).slice(0, 110)}…</span></Link></li>)}</ul>
          </div>
        );
      })}
      <h2>Longer guides</h2>
      <ul className="answer-list">{GUIDES.map((g) => <li key={g.slug}><Link href={`/guides/${g.slug}`}><b>{g.title}</b><span>{g.description}</span></Link></li>)}</ul>
    </section>
  );
}
