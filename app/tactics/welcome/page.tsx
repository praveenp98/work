import type { Metadata } from "next";
import Link from "next/link";
import { WelcomeWait } from "@/app/welcome/WelcomeWait";
import { CopyPrompt } from "@/components/tactics/CopyPrompt";
import { syncBilling } from "@/lib/billing";
import { googleOn } from "@/lib/google";
import { SITE } from "@/lib/site";
import { getStore } from "@/lib/store";
import { hasLibrary, TACTICS } from "@/lib/tactics";
import { browserTeam } from "@/lib/tactics-access";
import "../tactics.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your tactics library", robots: { index: false, follow: false } };

/** Dodo sends library buyers here. The ids in the URL only say what to look up; Dodo's API decides (lib/billing.ts). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const id = (k: string) => { const v = sp[k]; return typeof v === "string" && /^[\w-]{6,80}$/.test(v) ? v : undefined; };
  const ids = { payment_id: id("payment_id"), subscription_id: id("subscription_id") };
  const store = getStore(), asked = !!(ids.payment_id || ids.subscription_id);
  let team = await browserTeam();
  if (store && asked && !hasLibrary(team?.ws)) { await syncBilling(store, { data: ids }).catch(() => null); team = await browserTeam(); }

  if (team && hasLibrary(team.ws)) {
    const url = `${SITE.url}/mcp/${team.token}`;
    return (
      <section className="tc tc-one">
        <h1>All {TACTICS.length} tactics are open.</h1>
        <p><Link className="btn" href="/tactics">Read them</Link></p>
        {googleOn() && !team.ws.ownerVerified && (
          <>
            <h2>Keep it on your other devices</h2>
            <p>Right now only this browser opens the library. Sign in once and it follows your Google account.</p>
            <p><a href="/api/auth/google?intent=signin&to=tactics" rel="nofollow">Sign in with Google</a></p>
          </>
        )}
        <h2>Use it from Claude</h2>
        <p>In Claude, open Settings, then Connectors, add a custom connector and paste this address. Then ask: &quot;Which Amazon tactic fits my account?&quot; Anyone with the address can open your library, so keep it to your team.</p>
        <div className="tc-prompt"><p>{url}</p><CopyPrompt text={url} slug="connector" label="Copy the address" /></div>
      </section>
    );
  }
  const failed = typeof sp.status === "string" && /fail|cancel/i.test(sp.status), tries = Number(sp.try) || 0;
  if (team && asked && !failed && tries < 12) {
    const next = new URLSearchParams({ ...(ids.payment_id ? { payment_id: ids.payment_id } : {}), ...(ids.subscription_id ? { subscription_id: ids.subscription_id } : {}), try: String(tries + 1) });
    return (
      <section className="start-page">
        <h1>Confirming your payment…</h1>
        <WelcomeWait next={`/tactics/welcome?${next}`} last="Opening your library…" />
        <p className="hello-lede">This usually takes a few seconds. Don&apos;t close the page.</p>
      </section>
    );
  }
  return (
    <section className="start-page">
      <h1>{failed ? "The payment didn't go through" : "The library isn't open in this browser"}</h1>
      <p className="hello-lede">{failed ? "Nothing opened. You can try again with another card." : "Just paid? Refresh in a minute. If it still says this, email human@rocco.works with your receipt and I'll open it for you."}</p>
      <p><Link className="btn" href="/tactics">Back to the tactics</Link></p>
    </section>
  );
}
