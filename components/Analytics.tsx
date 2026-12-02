"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { configureAnalytics, identifyTeam, track, trackPage } from "@/lib/analytics";
import { PLAN } from "@/lib/pricing";

/** Page views on every route change, plus clicks on mailto: links (Email a human). Renders nothing. */
export function Analytics({ apiKey, uiHost }: { apiKey?: string; uiHost?: string }) {
  // During render (before any effect on the page runs), so page-level events find the key.
  configureAnalytics(apiKey, uiHost);
  const path = usePathname() ?? "/";
  useEffect(() => { trackPage(path); }, [path]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const a = t?.closest?.("a[href^='mailto:']");
      if (a) track("email_human_clicked", { where: path.startsWith("/w/") ? "app" : path });
      // Any Dodo checkout link: the funnel step between the hire sheet and payment, with the plan and price.
      const co = t?.closest?.("a[href*='dodopayments.com']") as HTMLAnchorElement | null;
      if (co) {
        let plan = "annual";
        try { plan = new URL(co.href).searchParams.get("metadata_plan") === "monthly" ? "monthly" : "annual"; } catch { /* keep default */ }
        track("checkout_started", { plan, amount_usd: (plan === "monthly" ? PLAN.monthlyCents : PLAN.annualCents) / 100, where: path.startsWith("/w/") ? "app" : path });
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [path]);
  return null;
}

/** On a team's own pages: link this browser to the team so server-side events join the same person. */
export function IdentifyTeam({ team, paid, accounts }: { team: string; paid: boolean; accounts: number }) {
  useEffect(() => { identifyTeam(team, { paid, accounts }); }, [team, paid, accounts]);
  return null;
}
