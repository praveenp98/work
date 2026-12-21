import { can, tierOf, type Feature } from "./tier";
import type { Proposal, ProposalKind } from "./rules/types";
import type { Workspace } from "./store/types";

/**
 * Where Rocco Reseller teams stop (lib/tier.ts holds the contract; this file only applies it).
 * Server routes answer 402 with UPGRADE_ERROR; pages show a small "Included in Hire Rocco: upgrade" note instead.
 */
export const UPGRADE_ERROR = "This is part of Hire Rocco. Upgrade to use it.";

/** Ad proposals: a reseller team doesn't see or approve these. ads_down (pause the ads of an out-of-stock product) stays. */
export const AD_KINDS: readonly ProposalKind[] = ["negative", "harvest", "bid", "budget", "placement", "structure", "pacing", "daypart", "rank"];
export const isAdProposal = (p: Pick<Proposal, "kind">) => AD_KINDS.includes(p.kind);

/** Proposals this team may see: everything on Hire Rocco; no ad jobs on Rocco Reseller. */
/** A free audit started from /reseller counts as Reseller here too (lib/tier.ts tierOf reads ws.audit.tier). */
export function visibleProposals<T extends Pick<Proposal, "kind">>(ws: Pick<Workspace, "tier" | "audit">, ps: T[]): T[] {
  // Rocco Listings and Rocco Logs have no daily jobs (their changes go through the listing calendar and the log).
  if (!jobsIncluded(ws)) return [];
  return can(ws, "ads") ? ps : ps.filter((p) => !isAdProposal(p));
}

/** The JSON body + status a route returns when a reseller team asks for a Hire Rocco feature, else null. */
export function refusal(ws: Pick<Workspace, "tier" | "audit">, f: Feature): { body: { ok: false; error: string; upgrade: true }; status: 402 } | null {
  return can(ws, f) ? null : { body: { ok: false, error: UPGRADE_ERROR, upgrade: true }, status: 402 };
}

/** Does this plan come with today's jobs (stock, ads, Buy Box…)? Not Rocco Listings or Rocco Logs. */
export const jobsIncluded = (ws: Pick<Workspace, "tier" | "audit">) => { const t = tierOf(ws); return t !== "listings" && t !== "logs"; };
