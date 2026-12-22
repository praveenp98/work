import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { VDP } from "@/lib/vdp";

const TITLE = "Vulnerability disclosure policy";
const DESC = "How to report a security issue in Rocco, what you may test, the rules, and our promise not to take legal action against good-faith research.";
export const metadata: Metadata = { title: TITLE, description: DESC, alternates: { canonical: "/vdp" }, openGraph: { title: TITLE, description: DESC, url: `${SITE.url}/vdp`, images: ["/opengraph-image"] } };

/** Vulnerability disclosure policy (lib/vdp.ts is the one source; /.well-known/security.txt points here). */
export default function Page() {
  const mail = `mailto:${VDP.contact}?subject=${encodeURIComponent("Security report")}`;
  return (
    <section className="prose">
      <h1>Vulnerability disclosure policy</h1>
      <p>Rocco connects to people&apos;s Amazon accounts and can change them after their approval, so we take security reports seriously. If you think you&apos;ve found a security problem, please tell us. This page says how, what you may test, and what we promise in return.</p>
      <p className="fine">Last updated {VDP.updated}. Machine-readable contact: <a href="/.well-known/security.txt">/.well-known/security.txt</a>.</p>

      <h2>How to report</h2>
      <p>Email <a href={mail}>{VDP.contact}</a> with:</p>
      <ul>
        <li>what the problem is and where (the page, route or connector tool)</li>
        <li>steps to reproduce it, with requests and responses if you have them</li>
        <li>what an attacker could do with it</li>
        <li>how you&apos;d like to be credited, if at all</li>
      </ul>
      <p>Don&apos;t put other people&apos;s data in your report. If you need to share something sensitive, say so and we&apos;ll agree a safer way.</p>

      <h2>What we promise</h2>
      <ul>
        <li>A person replies within {VDP.ackDays} business days, usually the same day.</li>
        <li>We tell you whether we can reproduce it and keep you updated until it&apos;s fixed.</li>
        <li>We aim to fix confirmed high-severity issues within {VDP.fixDays} days, and tell you when it&apos;s done.</li>
        <li>With your permission, we credit you on the <Link href="/changelog">changelog</Link> once it&apos;s fixed.</li>
        <li>There is no paid bounty at the moment.</li>
      </ul>

      <h2>In scope</h2>
      <ul>{VDP.inScope.map((s) => <li key={s}>{s}</li>)}</ul>

      <h2>Out of scope</h2>
      <ul>{VDP.outOfScope.map((s) => <li key={s}>{s}</li>)}</ul>

      <h2>Rules for testing</h2>
      <ul>{VDP.rules.map((s) => <li key={s}>{s}</li>)}</ul>

      <h2>Safe harbour</h2>
      <p>If you follow this policy in good faith, we consider your research authorised. We won&apos;t take legal action against you or ask anyone else to, and if someone else does over research that followed this policy, we&apos;ll say publicly that you were authorised. Good faith means you stay within the rules above, avoid harm to people and their data, and give us time to fix the issue before sharing it.</p>
      <p>This policy can&apos;t authorise testing of services Rocco doesn&apos;t own (see out of scope). If you&apos;re not sure whether something is covered, ask us first at <a href={mail}>{VDP.contact}</a>.</p>

      <p>More about how Rocco protects accounts: <Link href="/security">security and what is live</Link> and the <Link href="/data-policy">data policy</Link>.</p>
    </section>
  );
}
