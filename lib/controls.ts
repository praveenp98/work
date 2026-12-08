import { randomUUID } from "node:crypto";
import { HARD_CAPS } from "./amazon/caps";
import type { Proposal, ProposalKind } from "./rules/types";
import type { Action, Workspace } from "./store/types";

/**
 * Control features (Build 2): auto-approve rules, per-client pause, the measured verdict, what can't be undone.
 *
 * Approval by default: nothing reaches Amazon until a person approves it, unless an auto-approve rule matches.
 * A rule is per Amazon account (or every account): which job types, the largest change it may approve, and a daily cap.
 * Rules can only be stricter than the server's hard caps (lib/amazon/caps.ts), never looser.
 * Listing, A+, price, new campaign, restock and structure changes are never auto-approved.
 */
export const RULE_KINDS = ["negative", "bid", "budget", "pacing", "placement", "ads_down"] as const satisfies readonly ProposalKind[];
export type RuleKind = (typeof RULE_KINDS)[number];

export interface AutoRule {
  id: string;
  name: string;
  /** DataDoe account id, or "*" for every account in the organisation. */
  accountId: string;
  kinds: RuleKind[];
  /** "down" = only changes that spend less (bid/budget cuts); "any" = raises too, inside the limits below. */
  direction: "down" | "any";
  /** Largest bid change it approves (fraction, ≤ HARD_CAPS.bidChangePct). */
  maxBidChangePct: number;
  /** Largest daily budget increase it approves, in the account's currency per day. */
  maxBudgetIncrease: number;
  /** Most changes it approves per account per day (≤ 100). */
  maxPerDay: number;
  enabled: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

export const RULE_LIMITS = { maxPerDay: 100, maxBudgetIncrease: HARD_CAPS.budgetRaiseAbs } as const;

/** Clean a rule from the UI: clamps every limit inside the hard caps. Null when it isn't a usable rule. */
export function cleanRule(x: Partial<AutoRule>, by: string, accounts: string[], now = new Date()): AutoRule | null {
  const kinds = (Array.isArray(x.kinds) ? x.kinds : []).filter((k): k is RuleKind => (RULE_KINDS as readonly string[]).includes(String(k)));
  if (!kinds.length) return null;
  const accountId = x.accountId === "*" || (x.accountId && accounts.includes(x.accountId)) ? x.accountId : null;
  if (!accountId) return null;
  const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  return {
    id: x.id && /^[a-z0-9-]{8,40}$/i.test(x.id) ? x.id : randomUUID(),
    name: String(x.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || "Auto-approve rule",
    accountId, kinds, direction: x.direction === "any" ? "any" : "down",
    maxBidChangePct: num(x.maxBidChangePct, 0.01, HARD_CAPS.bidChangePct, 0.2),
    maxBudgetIncrease: num(x.maxBudgetIncrease, 0, RULE_LIMITS.maxBudgetIncrease, 50),
    maxPerDay: Math.round(num(x.maxPerDay, 1, RULE_LIMITS.maxPerDay, 25)),
    enabled: x.enabled !== false,
    createdBy: x.createdBy ?? by, createdAt: x.createdAt ?? now.toISOString(), updatedAt: now.toISOString(),
  };
}

const down = (p: Proposal) => typeof p.proposed === "number" && typeof p.current === "number" && p.proposed < p.current;

/** Does this rule cover this change (kind, direction, size)? Pure. */
export function ruleCovers(r: AutoRule, p: Proposal, accountId: string): boolean {
  if (!r.enabled || (r.accountId !== "*" && r.accountId !== accountId)) return false;
  if (!(r.kinds as string[]).includes(p.kind)) return false;
  if (p.kind === "negative") return true;
  if (p.kind === "ads_down") return p.current === 0; // out of stock: pausing its own ads only saves money
  if (typeof p.current !== "number" || typeof p.proposed !== "number") return false;
  if (r.direction === "down" && !down(p)) return false;
  if (p.kind === "bid") return p.current > 0 && Math.abs(p.proposed - p.current) <= p.current * r.maxBidChangePct + 0.011;
  if (p.kind === "budget" || p.kind === "pacing") return down(p) || p.proposed - p.current <= r.maxBudgetIncrease + 0.005;
  if (p.kind === "placement") return down(p) || r.direction === "any";
  return false;
}

/**
 * The rule that approves this change today, if any (first match with room left in its daily cap).
 * usedToday: rule id → changes it already approved in this account in the last 24 h.
 */
export function pickRule(rules: AutoRule[], p: Proposal, accountId: string, usedToday: Record<string, number>): AutoRule | null {
  return rules.find((r) => ruleCovers(r, p, accountId) && (usedToday[r.id] ?? 0) < r.maxPerDay) ?? null;
}

/**
 * The team's rules. Teams that picked a level on the old autonomy ladder get it as rules (same behaviour):
 * "guardrails" = money-saving changes only; "auto" = raises too, inside 20% / $50 a day.
 */
export function rulesOf(ws: Pick<Workspace, "autoRules" | "autonomy" | "autonomySetAt">): AutoRule[] {
  if (ws.autoRules) return ws.autoRules;
  const at = ws.autonomySetAt ?? "2026-01-01T00:00:00.000Z";
  if (ws.autonomy === "guardrails") return [{ id: "ladder-guardrails", name: "Inside guardrails", accountId: "*", kinds: ["negative", "bid", "budget", "ads_down"], direction: "down", maxBidChangePct: 0.2, maxBudgetIncrease: 0, maxPerDay: 25, enabled: true, createdBy: "autonomy setting", createdAt: at }];
  if (ws.autonomy === "auto") return [{ id: "ladder-auto", name: "Fully autonomous", accountId: "*", kinds: ["negative", "bid", "budget", "ads_down"], direction: "any", maxBidChangePct: 0.2, maxBudgetIncrease: 50, maxPerDay: 25, enabled: true, createdBy: "autonomy setting", createdAt: at }];
  return [];
}

/** What each rule approved (change log entries carry ruleId). */
export function ruleActivity(actions: Action[], rules: AutoRule[], now = new Date()): Record<string, { total: number; today: number; last?: string }> {
  const out: Record<string, { total: number; today: number; last?: string }> = Object.fromEntries(rules.map((r) => [r.id, { total: 0, today: 0 }]));
  const dayAgo = now.getTime() - 86_400_000;
  for (const a of actions) {
    if (!a.ruleId || !out[a.ruleId]) continue;
    const o = out[a.ruleId];
    o.total++;
    if (new Date(a.appliedAt).getTime() > dayAgo) o.today++;
    if (!o.last || a.appliedAt > o.last) o.last = a.appliedAt;
  }
  return out;
}

/** Per-client pause: one switch per account stops all changes immediately (the gateway refuses them). Logged. */
export function setPaused(ws: Workspace, accountId: string, paused: boolean, by: string, now = new Date()): boolean {
  const a = ws.amazon?.accounts?.find((x) => x.id === accountId);
  if (!a) return false;
  if (paused) { a.pausedAt = now.toISOString(); a.pausedBy = by; } else { delete a.pausedAt; delete a.pausedBy; }
  ws.controlLog = [{ at: now.toISOString(), by, what: paused ? "paused" : "resumed", accountId, account: a.name }, ...(ws.controlLog ?? [])].slice(0, 200);
  return true;
}

/** Verdict in plain words, the same buckets as the change log filters: worked, worse or undone, no effect, or still
 * being checked (including "not enough data yet", which is waiting, not a result). */
export type Verdict = "kept" | "reversed" | "inconclusive" | "measuring";
export function verdictOf(a: Pick<Action, "status">): Verdict {
  if (a.status === "worked") return "kept";
  if (a.status === "worse" || a.status === "reverted") return "reversed";
  if (a.status === "no_effect") return "inconclusive";
  return "measuring";
}
export const VERDICT_LABEL: Record<Verdict, string> = { kept: "Worked", reversed: "Worse or undone", inconclusive: "No effect", measuring: "Being checked" };
