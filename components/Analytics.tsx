"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { configureAnalytics, identifyTeam, track, trackPage } from "@/lib/analytics";
import { PLAN } from "@/lib/pricing";
import { AGENCY, agencyPrice, RESELLER } from "@/lib/tier";

/** Page views on every route change, plus clicks on mailto: links (Email a human). Renders nothing. */
export function Analytics({ apiKey, uiHost }: { apiKey?: string; uiHost?: string }) {
  // During render (before any effect on the page runs), so page-level events find the key.
  configureAnalytics(apiKey, uiHost);
  const path = usePathname() ?? "/";
  useEffect(() => {
    trackPage(path);
    // Rocco Reseller landing page (fired here so app/reseller stays untouched; host is on every event).
    if (path === "/reseller") track("reseller_page_viewed", { plan: "reseller", soon: new URLSearchParams(window.location.search).get("soon") === "1" });
  }, [path]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const a = t?.closest?.("a[href^='mailto:']");
      if (a) track("email_human_clicked", { where: path.startsWith("/w/") ? "app" : path });
      // Any Dodo checkout link: the funnel step between the hire sheet and payment, with the plan and price.
      const co = t?.closest?.("a[href*='dodopayments.com']") as HTMLAnchorElement | null;
      if (co) {
        let plan = "annual", tier = "full";
        let seats = 0;
        try { const q = new URL(co.href).searchParams; plan = q.get("metadata_plan") === "monthly" ? "monthly" : "annual"; const t = q.get("metadata_tier"); tier = t === "reseller" || t === "agency" ? t : "full"; seats = Number(q.get("quantity")) || 0; } catch { /* keep default */ }
        // Rocco Agency: per account × accounts (the link's quantity). An estimate for add-ons, which Dodo prices at the new total's band.
        const amount = tier === "agency" ? agencyPrice(Math.max(seats, AGENCY.minSeats), plan === "monthly" ? "monthly" : "annual").perAccount * seats / 100 : (() => { const P = tier === "reseller" ? RESELLER : PLAN; return (plan === "monthly" ? P.monthlyCents : P.annualCents) / 100; })();
        track("checkout_started", { plan, tier, amount_usd: amount, ...(tier === "agency" ? { seats } : {}), where: path.startsWith("/w/") ? "app" : path });
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [path]);
  return null;
}

/** On a team's own pages: link this browser to the team so server-side events join the same person. */
export function IdentifyTeam({ team, paid, accounts, plan }: { team: string; paid: boolean; accounts: number; plan?: "hire" | "reseller" | "agency" | "listings" | "logs" }) {
  useEffect(() => { identifyTeam(team, { paid, accounts, plan }); }, [team, paid, accounts, plan]);
  return null;
}

