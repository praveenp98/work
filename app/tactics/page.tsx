import type { Metadata } from "next";
import Link from "next/link";
import { WaitlistForm } from "@/components/WaitlistForm";
import { UnlockBox } from "@/components/tactics/UnlockBox";
import { POSTS, TACTICS } from "@/lib/tactics";
import { EVIDENCE, TACTIC_BUYERS, type TacticBuyer } from "@/lib/tactics-md";
import "./tactics.css";

export const metadata: Metadata = {
  title: "Amazon tactics library: steps, maths and sources",
  description: `${TACTICS.length} Amazon tactics for brands, resellers, agencies and vendors. Each has the steps, the maths, how strong the proof is, and a prompt to run it on your own account in Claude.`,
  alternates: { canonical: "/tactics" },
};

const ORDER: TacticBuyer[] = ["brand", "reseller", "agency", "vendor"];

export default function Page() {
  const free = TACTICS.filter((t) => t.free).length;
  return (
    <section className="tc">
      <h1>What good Amazon managers do, with the maths.</h1>
      <p className="hello-lede">{TACTICS.length} tactics from agencies, operators and Amazon itself. Each one tells you when to use it, when to leave it alone, how strong the proof is and who said it. Then you copy a prompt and run it on your own account in Claude.</p>
      {POSTS.length > 0 && <UnlockBox />}
      <nav className="tc-jump" aria-label="Who you are">{ORDER.map((b) => <a key={b} href={`#${b}`}>{TACTIC_BUYERS[b].label} <span>{TACTICS.filter((t) => t.buyer === b).length}</span></a>)}</nav>
      {ORDER.map((b) => (
        <div key={b} id={b} className="tc-group">
          <h2>{TACTIC_BUYERS[b].label}</h2>
          <p className="fine">{TACTIC_BUYERS[b].blurb}</p>
          <ul className="tc-list">
            {TACTICS.filter((t) => t.buyer === b).map((t) => (
              <li key={t.slug}><Link href={`/tactics/${t.slug}`}>
                <span className="tc-meta">{t.job}{t.free && <em>Free</em>}</span>
                <b>{t.title}</b>
                <span className="tc-result">{t.result}</span>
                <span className="tc-proof">{EVIDENCE[t.evidence].label}</span>
              </Link></li>
            ))}
          </ul>
        </div>
      ))}
      <div className="tc-wait">
        <h2>The rest of the library</h2>
        <p>{free} tactics are free to read now. The full library isn&apos;t on sale yet. Leave your email and I&apos;ll tell you when it is.</p>
        <WaitlistForm source="tactics-library" cta="Tell me when it opens" />
      </div>
      <p className="fine">Written in our own words from public pages, with a link to each. Most results are reported by the companies themselves. Rocco isn&apos;t affiliated with Amazon.</p>
    </section>
  );
}
