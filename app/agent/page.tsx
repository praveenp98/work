import type { Metadata } from "next";
import { AGENT, AGENT_UA } from "@/lib/amazon/agent";

export const metadata: Metadata = { title: "Rocco, an automated agent", description: AGENT.description, alternates: { canonical: "/agent" } };

/** The page Rocco's User-Agent points to (Amazon Agent Policy: self-identification). */
export default function Page() {
  return (
    <section className="prose">
      <h1>Rocco is an automated agent</h1>
      <p>{AGENT.description}</p>
      <p>Every request Rocco makes toward Amazon goes through DataDoe and identifies itself as <code className="code">{AGENT_UA}</code>.</p>
      <ul>
        <li>Official Amazon APIs only. No scraping, no browser automation, no stored passwords.</li>
        <li>Changes only after a person approves them, or under an auto-approve rule the account owner set, inside hard caps.</li>
        <li>Every change logged with the old value, reversible where Amazon allows, and measured over two weeks of real data.</li>
        <li>All Amazon access stops within one minute for an account, an organisation or everyone if Amazon asks.</li>
        <li>No model training on Amazon data.</li>
      </ul>
      <p>Full policy: <a href="/data-policy">rocco.works/data-policy</a>. Contact: <a href="mailto:human@rocco.works">human@rocco.works</a>.</p>
    </section>
  );
}
