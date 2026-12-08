import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HireButton } from "@/components/home/HireButton";
import { googleOn } from "@/lib/google";
import { PRICE } from "@/lib/pricing";
import { JsonLd } from "@/components/JsonLd";
import { RoccoHead } from "@/components/Rocco";
import { ANSWERS, BUYERS, answerBySlug } from "@/lib/answers";
import { VERSUS } from "@/lib/answers-md";
import { SITE } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => ANSWERS.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = answerBySlug((await params).slug);
  if (!a) return {};
  return { title: a.q, description: a.short.slice(0, 158), alternates: { canonical: `/answers/${a.slug}` }, openGraph: { type: "article", title: a.q, description: a.short } };
}

/** One question, answered first (AEO), then steps and FAQ. Boardy-calm layout. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const a = answerBySlug((await params).slug);
  if (!a) notFound();
  const related = ANSWERS.filter((x) => x.buyer === a.buyer && x.slug !== a.slug).sort((x, y) => Number(y.topic === a.topic) - Number(x.topic === a.topic)).slice(0, 3);
  const url = `${SITE.url}/answers/${a.slug}`;
  return (
    <article className="answer">
      <p className="fine"><Link href="/answers">Answers</Link> · <Link href={`/answers#${a.buyer}`}>{BUYERS[a.buyer].label}</Link> · {a.topic} · By {a.author} · Updated <time dateTime={a.updated}>{new Date(a.updated + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</time></p>
      <h1>{a.q}</h1>
      <div className="answer-card">
        <div className="answer-who"><span className="stage-av"><svg width="30" height="25" viewBox="15 5 170 140" aria-hidden><RoccoHead mood="smirk" id="ans" /></svg></span><b>Rocco</b><span className="fine">AI Amazon manager</span></div>
        <p className="answer-short">{a.short}</p>
      </div>
      {a.steps && (<><h2>Step by step</h2><ol className="answer-steps">{a.steps.map((s) => <li key={s}>{s}</li>)}</ol></>)}
      {a.details.map((d) => <p key={d} className="answer-p">{d}</p>)}
      <div className="answer-cta">
        <p><b>Want this done for your account?</b> Rocco checks it every morning, and you approve the fix in one tap. He makes the change in Amazon.</p>
        <HireButton google={googleOn()} label="Connect your Amazon · free →" className="btn" />
        <span className="fine">{PRICE.from} · {PRICE.guarantee}</span>
      </div>
      <h2>More questions</h2>
      <dl className="answer-faq">{a.faq.map((f) => <div key={f.q}><dt>{f.q}</dt><dd>{f.a}</dd></div>)}</dl>
      {a.versus && <p className="answer-vs">Comparing options? <Link href={`/compare/${a.versus}`}>Rocco vs {VERSUS[a.versus]}</Link>, including who should pick {VERSUS[a.versus].replace(/^an? /, "")} instead.</p>}
      {related.length > 0 && (<><h2>Related</h2><ul className="answer-related">{related.map((r) => <li key={r.slug}><Link href={`/answers/${r.slug}`}>{r.q}</Link></li>)}</ul></>)}
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "FAQPage", "@id": `${url}#faq`, dateModified: a.updated, author: { "@id": `${SITE.url}/#veen` }, mainEntity: [{ "@type": "Question", name: a.q, acceptedAnswer: { "@type": "Answer", text: a.short } }, ...a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }))] },
          ...(a.steps ? [{ "@type": "HowTo", name: a.q, step: a.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, text: s })) }] : []),
          { "@type": "Organization", "@id": `${SITE.url}/#org`, name: SITE.name, url: SITE.url, logo: `${SITE.url}/icon.svg` },
          { "@type": "Person", "@id": `${SITE.url}/#veen`, name: a.author, description: "Seven years running Amazon seller accounts; builds Rocco.", worksFor: { "@id": `${SITE.url}/#org` } },
          { "@type": "WebPage", "@id": url, url, name: a.q, dateModified: a.updated, author: { "@id": `${SITE.url}/#veen` }, publisher: { "@id": `${SITE.url}/#org` }, about: BUYERS[a.buyer].label },
          { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Answers", item: `${SITE.url}/answers` }, { "@type": "ListItem", position: 2, name: a.q, item: url }] },
        ],
      }} />
    </article>
  );
}
