import type { Proposal } from "../rules/types";

/**
 * Hard caps, enforced on the server whatever the UI, an auto-approve rule or the AI planner asks for
 * (lib/apply.ts checks every proposal with `capCheck` before it reaches the gateway; the gateway enforces the daily count).
 * A rule can be stricter than these; nothing can be looser.
 */
export const HARD_CAPS = {
  /** Largest bid move in one step, either way (fraction of the current bid). */
  bidChangePct: 0.2,
  /** Largest daily budget raise in one step: the smaller of +100% and +$200/day. Cuts: down to $1/day. */
  budgetRaisePct: 1,
  budgetRaiseAbs: 200,
  /** Placement adjustments move at most 50 points a step, inside Amazon's 0–900%. */
  placementStep: 50,
  /** Price moves at most 30% a step (and always inside the seller's own min/max, lib/reseller.ts). */
  priceChangePct: 0.3,
  /** Items changed per Amazon account per 24 h (all features together). */
  changesPerAccountPerDay: 300,
} as const;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** null = inside the caps; otherwise the reason it's refused (shown on the job). */
export function capCheck(p: Pick<Proposal, "kind" | "current" | "proposed">): string | null {
  const cur = typeof p.current === "number" ? p.current : null, next = typeof p.proposed === "number" ? p.proposed : null;
  if (cur === null || next === null) return null;
  if (p.kind === "bid") {
    if (cur > 0 && Math.abs(next - cur) > cur * HARD_CAPS.bidChangePct + 0.011) // 1 cent of rounding allowed on small bids
       return `Over the hard cap: bids move at most ${HARD_CAPS.bidChangePct * 100}% a step ($${cur.toFixed(2)} → $${next.toFixed(2)}).`;
  }
  if (p.kind === "budget" || p.kind === "pacing") {
    const max = r2(Math.min(cur * (1 + HARD_CAPS.budgetRaisePct), cur + HARD_CAPS.budgetRaiseAbs));
    if (next > max + 0.005) return `Over the hard cap: a daily budget rises at most to $${max.toFixed(2)} in one step (from $${cur.toFixed(2)}).`;
    if (next < 1) return "A daily budget can't go under $1.";
  }
  if (p.kind === "placement" && Math.abs(next - cur) > HARD_CAPS.placementStep) return `Over the hard cap: placement adjustments move at most ${HARD_CAPS.placementStep} points a step.`;
  if (p.kind === "price" && cur > 0 && Math.abs(next - cur) > cur * HARD_CAPS.priceChangePct + 0.011) return `Over the hard cap: prices move at most ${HARD_CAPS.priceChangePct * 100}% a step.`;
  return null;
}

/** The cap line shown on each job card ("Cap applied: ..."). */
export function capLine(kind: Proposal["kind"]): string | null {
  if (kind === "bid") return `bids move at most ${HARD_CAPS.bidChangePct * 100}% a step`;
  if (kind === "budget" || kind === "pacing") return `budgets rise at most +${HARD_CAPS.budgetRaisePct * 100}% or +$${HARD_CAPS.budgetRaiseAbs}/day a step`;
  if (kind === "placement") return `placements move at most ${HARD_CAPS.placementStep} points a step`;
  if (kind === "price") return `prices move at most ${HARD_CAPS.priceChangePct * 100}% a step, inside your min/max`;
  return `at most ${HARD_CAPS.changesPerAccountPerDay} changes a day per account`;
}
