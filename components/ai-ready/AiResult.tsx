"use client";
import "@/app/ai-ready.css";
import { useState, type ReactNode } from "react";
import type { AiReady, Coverage, OutsideCheck, QuestionCheck } from "@/lib/ai-ready";
import { Waiting } from "@/components/Waiting";

/**
 * One AI shopping check, shown the same way on the free tool and the Products page: the question strip (one cell per
 * question), the questions with the words that answer them, the competitor beside it, and the fixes Rocco wrote.
 */
const LABEL: Record<Coverage, string> = { answered: "Answered", half: "Partly", missing: "Not answered" };
const FILTERS: { k: "open" | "all" | Coverage; label: string }[] = [
  { k: "open", label: "Still open" }, { k: "all", label: "All 20" }, { k: "answered", label: "Answered" },
];

export function Strip({ checks, label, sub }: { checks: QuestionCheck[]; label: string; sub?: string }) {
  return (
    <div className="ar-strip-row">
      <div className="ar-strip-label"><b>{label}</b>{sub && <span>{sub}</span>}</div>
      <ol className="ar-strip" aria-label={`${label}: ${checks.filter((c) => c.status === "answered").length} of ${checks.length} answered`}>
        {checks.map((c, i) => <li key={c.id} className={`ar-cell ${c.status}`} title={`Question ${i + 1}: ${LABEL[c.status]}`} />)}
      </ol>
    </div>
  );
}

function copy(text: string, set: (s: string) => void, key: string) {
  navigator.clipboard?.writeText(text).then(() => { set(key); setTimeout(() => set(""), 1500); }).catch(() => set(""));
}

export function AiResult({ r, cta, onOutside, outsideBusy, outsideErr }: { r: AiReady; cta?: ReactNode; onOutside?: () => void; outsideBusy?: boolean; outsideErr?: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["k"]>("open");
  const [copied, setCopied] = useState("");
  const comp = r.competitor;
  const compBy = new Map(comp?.checks.map((c) => [c.id, c]) ?? []);
  const rows = r.questions.map((q, i) => ({ q, i, c: r.checks[i] })).filter(({ c }) => c && (filter === "all" || (filter === "open" ? c.status !== "answered" : c.status === filter)));
  const open = r.score.half + r.score.missing;
  const f = r.fixes;
  return (
    <div className="ar-result">
      <header className="ar-head">
        <p className="ar-score"><span className="ar-n">{r.score.answered}</span><span className="ar-of">of {r.score.total}</span></p>
        <div>
          <h2>Your listing answers {r.score.answered} of the {r.score.total} questions shoppers ask about this product.</h2>
          <p className="muted">{r.score.half ? `${r.score.half} more ${r.score.half === 1 ? "is" : "are"} only partly answered. ` : ""}AI shopping assistants answer from your listing&apos;s words. When the words aren&apos;t there, they can&apos;t suggest your product for that question.{r.searches ? ` ${r.searches} of the questions started from searches real shoppers typed for this product.` : ""}</p>
        </div>
      </header>

      <div className="ar-strips">
        <Strip checks={r.checks} label={r.brand || "Your listing"} sub={`${r.score.answered} answered, ${r.score.half} partly`} />
        {comp && <Strip checks={comp.checks} label={comp.brand || "The other product"} sub={`${comp.score.answered} answered, ${comp.score.half} partly`} />}
        <p className="ar-key"><span className="ar-cell answered" /> Answered <span className="ar-cell half" /> Partly <span className="ar-cell missing" /> Not answered</p>
      </div>

      {cta && open > 0 && <div className="ar-cta">{cta}</div>}

      <section className="ar-qs">
        <div className="ar-qs-top">
          <h3>The questions</h3>
          <div className="ar-filter" role="tablist">{FILTERS.map((x) => <button key={x.k} role="tab" aria-selected={filter === x.k} className={filter === x.k ? "on" : ""} onClick={() => setFilter(x.k)}>{x.label}</button>)}</div>
        </div>
        {!rows.length ? <p className="muted">{filter === "open" ? "Nothing open: every question is answered." : "None here."}</p> : (
          <ol className="ar-list">
            {rows.map(({ q, i, c }) => {
              const cc = compBy.get(q.id);
              return (
                <li key={q.id} className={`ar-q ${c.status}`}>
                  <span className="ar-qn">{i + 1}</span>
                  <div>
                    <p className="ar-qq">{q.q}{q.from === "searches" && <span className="ar-from" title="Started from a search shoppers typed for this product"> from real searches</span>}</p>
                    {c.quote ? <p className="ar-quote">Your listing: &ldquo;{c.quote}&rdquo;</p> : <p className="ar-quote none">Your listing doesn&apos;t say.</p>}
                    {cc && <p className="ar-comp">{comp?.brand || "The other product"}: {LABEL[cc.status].toLowerCase()}{cc.quote ? `, “${cc.quote}”` : ""}</p>}
                  </div>
                  <span className={`ar-badge ${c.status}`}>{LABEL[c.status]}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {(f.bullets.length > 0 || f.aplus.items.length > 0 || f.callouts.length > 0) && (
        <section className="ar-fixes">
          <h3>The fixes Rocco wrote</h3>
          <p className="muted">Each line answers the questions numbered next to it. A <b>[fill in: …]</b> is a fact only you know; fill it before anything goes live.</p>
          {f.bullets.length > 0 && (
            <div className="ar-fix">
              <div className="ar-fix-top"><h4>New bullets</h4><button className="linkbtn" onClick={() => copy(f.bullets.map((b) => b.text).join("\n"), setCopied, "b")}>{copied === "b" ? "Copied" : "Copy bullets"}</button></div>
              <ul>{f.bullets.map((b) => <li key={b.text}><span>{b.text}</span><Answers ids={b.answers} r={r} /></li>)}</ul>
            </div>
          )}
          {f.aplus.items.length > 0 && (
            <div className="ar-fix">
              <div className="ar-fix-top"><h4>A+ module: {f.aplus.headline}</h4><button className="linkbtn" onClick={() => copy([f.aplus.headline, ...f.aplus.items.map((i) => `${i.q}\n${i.a}`)].join("\n\n"), setCopied, "a")}>{copied === "a" ? "Copied" : "Copy module"}</button></div>
              <dl>{f.aplus.items.map((i) => <div key={i.id}><dt>{i.q}</dt><dd>{i.a} <Answers ids={[i.id]} r={r} /></dd></div>)}</dl>
            </div>
          )}
          {f.callouts.length > 0 && (
            <div className="ar-fix">
              <div className="ar-fix-top"><h4>Lines for your images</h4><button className="linkbtn" onClick={() => copy(f.callouts.map((c) => c.text).join("\n"), setCopied, "c")}>{copied === "c" ? "Copied" : "Copy lines"}</button></div>
              <ul className="ar-callouts">{f.callouts.map((c) => <li key={c.text}><span>{c.text}</span><Answers ids={c.answers} r={r} /></li>)}</ul>
            </div>
          )}
        </section>
      )}

      {onOutside && (r.outside ? <Outside o={r.outside} /> : r.brand && r.prompts.length > 0 && (
        <section className="ar-outside">
          <h3>Does Claude name {r.brand}?</h3>
          <p className="muted">Rocco asks Claude {r.prompts.length === 1 ? "a shopper question" : `${r.prompts.length} shopper questions`} like &ldquo;{r.prompts[0]}&rdquo; and shows whether your brand comes up. It&apos;s what Claude said today, not a ranking.</p>
          <button className="btn small ghost" disabled={outsideBusy} onClick={onOutside}>{outsideBusy ? "Asking Claude…" : `Ask Claude about ${r.brand}`}</button>
          {/* lib/ai-ready.ts outsideCheck: one Claude call answering up to 3 shopper questions. */}
          <Waiting active={!!outsideBusy} title={`Asking Claude about ${r.brand}`} total={20} steps={[
            { at: 0, text: `Claude answers ${r.prompts.length === 1 ? "the shopper question" : `${Math.min(3, r.prompts.length)} shopper questions`} from what it knows today` },
            { at: 15, text: `Checking each answer for ${r.brand}` },
          ]} />
          {outsideErr && <p className="err" role="status">{outsideErr}</p>}
        </section>
      ))}
      <p className="fine">Checked {new Date(r.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} from {r.source === "account" ? "your live listing in your Amazon account" : r.source === "page" ? "the public product page" : "the text you pasted"}. Rocco checks the words in the listing; it can&apos;t see or promise what any AI shopping assistant shows.</p>
    </div>
  );
}

function Answers({ ids, r }: { ids: string[]; r: AiReady }) {
  const n = ids.map((id) => r.questions.findIndex((q) => q.id === id) + 1).filter((x) => x > 0).sort((a, b) => a - b);
  return n.length ? <span className="ar-ans" title={n.map((x) => r.questions[x - 1].q).join("\n")}>answers {n.map((x) => `#${x}`).join(", ")}</span> : null;
}

export function Outside({ o }: { o: OutsideCheck }) {
  const named = o.answers.filter((a) => a.named).length;
  return (
    <section className="ar-outside">
      <h3>Claude named {o.brand} in {named} of {o.answers.length} answers</h3>
      <ul className="ar-out-list">
        {o.answers.map((a) => (
          <li key={a.prompt} className={a.named ? "named" : ""}>
            <p><b>&ldquo;{a.prompt}&rdquo;</b></p>
            <p className="muted">{a.brands.length ? `Claude suggested: ${a.brands.join(", ")}.` : a.note || "Claude didn't name specific brands."}</p>
          </li>
        ))}
      </ul>
      <p className="fine">What Claude said on {new Date(o.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}, from what it knows, without browsing. Answers change over time and differ between AI assistants. Not a ranking or a guarantee.</p>
    </section>
  );
}
