import { accountMemory, applyTuning, tuning } from "./memory";
import { respectStockAndBox } from "./ad-holds";
import { respectStrategy } from "./strategy";
import { cooldown, tagAll, weekTotal } from "./job-history";
import { basisKey } from "./manager";
import { buildJobs } from "./jobs";
import { promoJobs } from "./promos";
import { howTo } from "./howto";
import { modeOf } from "./modes";
import { visibleProposals } from "./plan-gate";
import { tierOf } from "./tier";
import type { Proposal } from "./rules/types";
import type { Action, Run, Snapshot, Workspace } from "./store/types";

/**
 * Today's work for one brand, from its open proposals: the same pipeline the dashboard (app/w/[token]/page.tsx) and the
 * Rocco connector (lib/mcp/amazonTools.ts) use, so Claude and the page always show the same jobs with the same codes.
 *  plan gate → strategy → stock / Buy Box holds → what this account taught Rocco → 7-day cooldown → jobs.
 */
export function todaysWork(ws: Workspace, o: {
  brand: string;
  open: Proposal[];
  actions: Action[];
  runs: Run[];
  tacos: number | null;
  inv?: Snapshot; biz?: Snapshot; lh?: Snapshot;
}) {
  const { brand } = o;
  const tune = tuning(accountMemory(o.actions, ws.skips), ws.skips);
  // Rocco Reseller: no ad jobs (negatives, harvests, bids, budgets, placements, structure); stock and price jobs stay.
  // Per-client strategy (lib/strategy.ts): ACoS ceiling, TACoS target, launch / seasonal phase hold changes back.
  const strat0 = respectStrategy(ws.brands[brand], visibleProposals(ws, o.open), { tacos: o.tacos !== null ? o.tacos / 100 : null });
  // Stock-aware ads (all modes) and Buy Box-aware ads (reseller mode): no added spend the product can't use (lib/ad-holds.ts).
  const acct = ws.amazon?.accounts?.find((a) => a.name === brand);
  const box = respectStockAndBox(ws, acct?.id, strat0.kept, { mode: modeOf(ws, acct), stockDays: ws.brands[brand]?.stockDays });
  const strat = { kept: box.kept, held: [...strat0.held, ...box.held] };
  const tuned = applyTuning(strat.kept, tune);
  // Day to day (lib/job-history.ts): nothing changed in the last 7 days comes back; each item says new / repeat / follow-up.
  const allRuns = o.runs.filter((r) => r.brand === brand);
  const latestIds = new Set<string>(); const kindsSeen = new Set<string>();
  for (const r of allRuns) if (!kindsSeen.has(r.kind)) { kindsSeen.add(r.kind); latestIds.add(r.id); }
  const brandActions = o.actions.filter((a) => a.brand === brand);
  const { kept: shown, cooling } = cooldown(tuned.shown, brandActions);
  const tags = tagAll(shown, allRuns.filter((r) => !latestIds.has(r.id)), brandActions);
  const week = weekTotal(allRuns.map((r) => ({ ...r, proposals: visibleProposals(ws, r.proposals) })), brandActions); // resellers: no ad fixes in the weekly count
  const byCode = new Map(shown.map((p) => [p.code, p]));
  const plan = ws.manager?.[brand];
  const stratAt = ws.brands[brand]?.strategySetAt;
  // AI notes written before the owner changed the strategy quote the old target: drop them until the next pass.
  const planBasis = new Set((plan?.basis ?? "").split(","));
  const planOk = !!plan && plan.picks.length > 0 && (!stratAt || plan.at >= stratAt) && plan.picks.every((pk) => pk.codes.every((c) => byCode.has(c) && planBasis.has(basisKey(byCode.get(c)!))));
  // Today's work as jobs (lib/jobs.ts): one section per kind of change (stock, blocks, bids, budgets, new campaigns,
  // coupons & promotions, listings); inside a section, Claude's picks then risks.
  const jobs = buildJobs(shown, { plan: planOk ? plan : null, inv: o.inv, biz: o.biz, lh: o.lh, promos: promoJobs({ country: acct?.country, biz: o.biz, brandRegistry: tierOf(ws) !== "reseller" }) })
    .map((j) => (j.mode === "manual" && !j.steps && j.codes[0] && byCode.get(j.codes[0]) ? { ...j, steps: howTo(byCode.get(j.codes[0])!) } : j))
    .map((j) => ({ ...j, items: j.items.map((it) => (tags[it.code] ? { ...it, tag: tags[it.code] } : it)) }))
    // What each code meant when this page was drawn, so a tap on an old page can't approve a different keyword.
    .map((j) => ({ ...j, keys: Object.fromEntries(j.codes.filter((c) => byCode.has(c)).map((c) => [c, basisKey(byCode.get(c)!)])) }));
  return { strat, held: tuned.held, shown, cooling, week, byCode, plan, planOk, stratAt, jobs };
}
