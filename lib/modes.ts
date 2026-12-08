import type { JobKind } from "./jobs";
import type { ConnectedAccount, Workspace } from "./store/types";

/**
 * Account modes (Dec 7). One per organisation (ws.accountMode), with an override per connected account
 * (account.mode): an agency can run a vendor client next to brand clients. The mode decides the first screen, the
 * order of today's jobs, which jobs show by default, and the hints. It never widens what a plan can do: the plan
 * (lib/tier.ts / lib/plan-gate.ts) still gates features, the mode only picks what comes first.
 */
export type AccountMode = "agency" | "brand" | "reseller" | "vendor";
export const MODES: AccountMode[] = ["brand", "reseller", "agency", "vendor"];

export interface ModeInfo {
  label: string;
  /** the onboarding answer: "I …" */
  answer: string;
  /** first screen headline */
  focus: string;
  /** what the first screen leads with */
  lead: string[];
  /** job order: earlier = higher; kinds not listed come after, in Rocco's usual order */
  order: JobKind[];
  /** kinds hidden by default in this mode (the team can still find them under "More") */
  hide: JobKind[];
  hint: string;
}

export const MODE_DEFAULTS: Record<AccountMode, ModeInfo> = {
  brand: {
    label: "Brand", answer: "I sell my own brand on Amazon",
    focus: "Profit after ads, product by product",
    lead: ["Total sales", "TACoS", "Profit after ads", "Stock running out"],
    order: ["restock", "stock_ads", "listings", "negatives", "bids_down", "budget_down", "bids_up", "new_campaign", "budget_up", "placement", "pacing", "daypart", "structure", "buybox"],
    hide: [],
    hint: "Add your product costs (COGS) so Rocco can rank jobs by profit, not just ACoS.",
  },
  reseller: {
    label: "Reseller", answer: "I resell other brands (arbitrage or wholesale)",
    focus: "Buy Box, aged stock and account health",
    lead: ["Buy Box share", "Aged stock fees", "Account health"],
    order: ["buybox", "restock", "listings", "stock_ads"],
    hide: ["new_campaign", "daypart", "structure", "placement"],
    hint: "Price matching stays off until you set a min and max price for a SKU. Rocco never fights your repricer.",
  },
  agency: {
    label: "Agency", answer: "I manage Amazon accounts for clients",
    focus: "Every client's jobs in one queue",
    lead: ["Jobs waiting across clients", "Clients paused", "This week's results per client"],
    order: ["negatives", "bids_down", "budget_down", "restock", "stock_ads", "listings", "bids_up", "budget_up", "new_campaign", "placement", "pacing", "daypart", "structure", "buybox"],
    hide: [],
    hint: "Give each client its own strategy and auto-approve rules; proposers put changes forward, approvers make them.",
  },
  vendor: {
    label: "Vendor", answer: "I sell to Amazon as a vendor (1P, Vendor Central)",
    focus: "Purchase orders, deductions and retail readiness",
    lead: ["Open purchase orders", "Deductions this month", "Retail readiness"],
    order: ["listings", "negatives", "bids_down", "budget_down", "bids_up", "budget_up", "new_campaign"],
    hide: ["restock", "buybox", "stock_ads"],
    hint: "Vendor data comes from Vendor Central reports; chargeback reason codes aren't available through the API yet.",
  },
};

export const isMode = (x: unknown): x is AccountMode => typeof x === "string" && (MODES as string[]).includes(x);

/** The mode for one account (its override), else the organisation's, else a guess from the plan and account type. */
export function modeOf(ws: Pick<Workspace, "accountMode" | "tier">, account?: Pick<ConnectedAccount, "mode" | "accountType"> | null): AccountMode {
  if (account?.mode) return account.mode;
  if (account?.accountType === "VENDOR") return "vendor";
  if (ws.accountMode) return ws.accountMode;
  if (ws.tier === "agency") return "agency";
  if (ws.tier === "reseller") return "reseller";
  return "brand";
}

/**
 * A suggestion shown next to the onboarding question (never applied on its own).
 * Signals: a Vendor Central connection → vendor; several accounts or the agency plan → agency;
 * no ads and most sales on ASINs the seller doesn't own the brand of → reseller.
 */
export function suggestMode(s: { tier?: string; accounts?: Pick<ConnectedAccount, "accountType" | "ads">[]; brandOwnedShare?: number | null }): { mode: AccountMode; why: string } | null {
  const accts = s.accounts ?? [];
  if (accts.some((a) => a.accountType === "VENDOR")) return { mode: "vendor", why: "You connected a Vendor Central account." };
  if (s.tier === "agency" || accts.length >= 3) return { mode: "agency", why: accts.length >= 3 ? `You connected ${accts.length} accounts.` : "You're on Rocco Agency." };
  if (s.tier === "reseller") return { mode: "reseller", why: "You're on Rocco Reseller." };
  if (accts.length && accts.every((a) => a.ads === false) && s.brandOwnedShare != null && s.brandOwnedShare < 0.5) return { mode: "reseller", why: "No ads account and most of your sales are on brands you don't own." };
  return null;
}

/** Order today's jobs for this mode and hide the ones it doesn't lead with. Stable for kinds not listed. */
export function jobsForMode<J extends { kind: JobKind }>(jobs: J[], mode: AccountMode): { shown: J[]; hidden: J[] } {
  const m = MODE_DEFAULTS[mode];
  const rank = (k: JobKind) => { const i = m.order.indexOf(k); return i < 0 ? m.order.length : i; };
  const shown = jobs.map((j, i) => ({ j, i })).filter((x) => !m.hide.includes(x.j.kind)).sort((a, b) => rank(a.j.kind) - rank(b.j.kind) || a.i - b.i).map((x) => x.j);
  return { shown, hidden: jobs.filter((j) => m.hide.includes(j.kind)) };
}
