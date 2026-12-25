import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { CopyPrompt } from "@/components/tactics/CopyPrompt";
import { Offer } from "@/components/tactics/Offer";
import { UnlockBox } from "@/components/tactics/UnlockBox";
import { SITE } from "@/lib/site";
import { browserTeam } from "@/lib/tactics-access";
import { openForWorkspace, openWithKey, POSTS, TACTICS, tacticBySlug } from "@/lib/tactics";
import { EVIDENCE, TACTIC_BUYERS } from "@/lib/tactics-md";
import "../tactics.css";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ k?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = tacticBySlug((await params).slug);
  if (!t) return {};
  return { title: t.title, description: t.teaser.slice(0, 158), alternates: { canonical: `/tactics/${t.slug}` }, openGraph: { type: "article", title: t.title, description: t.result } };
}

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** One tactic. Locked: the idea, the result, the proof and the source; the rest never reaches the browser. */
export default async function Page({ params, searchParams }: Props) {
  const t = tacticBySlug((await params).slug);
  if (!t) notFound();
  const { k } = await searchParams;
  const open = openWithKey(t, typeof k === "string" ? k : null) || openForWorkspace(t, (await browserTeam())?.ws);
  const more = TACTICS.filter((x) => x.buyer === t.buyer && x.slug !== t.slug).slice(0, 3);
  const url = `${SITE.url}/tactics/${t.slug}`;
  return (
    <article className="tc tc-one">
      <p className="fine"><Link href="/tactics">Tactics</Link> · <Link href={`/tactics#${t.buyer}`}>{TACTIC_BUYERS[t.buyer].label}</Link> · {t.job}</p>
      <h1>{t.title}</h1>
      <p className="hello-lede">{t.teaser}</p>
      <dl className="tc-facts">
        <div><dt>In short</dt><dd>{t.result}</dd></div>
        <div><dt>Proof</dt><dd><b>{EVIDENCE[t.evidence].label}.</b> {EVIDENCE[t.evidence].means}</dd></div>
        <div><dt>Source</dt><dd><a href={t.url} rel="noopener" target="_blank">{t.source}</a>, read {day(t.checked)}</dd></div>
      </dl>
      {open ? (
        <>
          <div className="tc-when">
            <div><h2>Use it when</h2><ul>{t.useWhen.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div><h2>Skip it when</h2><ul>{t.skipWhen.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
          <h2>Steps</h2>
          <ol className="tc-steps">{t.steps.map((x) => <li key={x}>{x}</li>)}</ol>
          <h2>The maths</h2>
          <ul className="tc-maths">{t.maths.map((x) => <li key={x}>{x}</li>)}</ul>
          <h2>Watch</h2>
          <ul>{t.watch.map((x) => <li key={x}>{x}</li>)}</ul>
          <h2>Run it on your account</h2>
          <p>Paste this into Claude with your Amazon data connected. Fill in anything in [brackets].</p>
          <div className="tc-prompt"><p>{t.prompt}</p><CopyPrompt text={t.prompt} slug={t.slug} /></div>
        </>
      ) : (
        <div className="tc-locked">
          <h2>{t.steps.length} steps, the maths and the prompt are locked</h2>
          <Offer />
          {POSTS.length > 0 && <UnlockBox />}
          <p><Link href="/tactics">See the free tactics</Link></p>
        </div>
      )}
      <h2>More for {TACTIC_BUYERS[t.buyer].label.toLowerCase().replace("1p", "1P")}</h2>
      <ul className="tc-list">{more.map((x) => <li key={x.slug}><Link href={`/tactics/${x.slug}`}><span className="tc-meta">{x.job}{x.free && <em>Free</em>}</span><b>{x.title}</b><span className="tc-result">{x.result}</span></Link></li>)}</ul>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: t.title, description: t.teaser, url, dateModified: t.checked, isAccessibleForFree: t.free, citation: t.url, publisher: { "@type": "Organization", name: SITE.name, url: SITE.url } }} />
    </article>
  );
}
