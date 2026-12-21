/**
 * Rocco Logs (docs/LOGS.md): one log of every change to an Amazon account, whatever tool made it. Pure types shared by
 * the rules (lib/rules/log-*.ts), the store (lib/store) and the pages.
 *
 * Sources:
 *  - rocco           a change Rocco made (built on the fly from the change log, listing edits and the gateway write log)
 *  - reported        a change another tool made through Claude / ChatGPT / Claude Code, reported with `log_change`
 *  - amazon_history  Amazon's own ads change history (Sponsored Products + Brands), any tool, no "who"
 *  - snapshot_diff   the daily listing snapshot changed (title, bullets, backend terms, description, price, status)
 */
export type LogSource = "rocco" | "reported" | "amazon_history" | "snapshot_diff";

export type LogArea =
  | "bid" | "budget" | "state" | "target" | "negative" | "campaign" | "placement"
  | "listing" | "price" | "aplus" | "images" | "promo" | "stock" | "other";

export const AREAS: { id: LogArea; label: string }[] = [
  { id: "bid", label: "Bids" }, { id: "budget", label: "Budgets" }, { id: "state", label: "On / off" },
  { id: "target", label: "Targets" }, { id: "negative", label: "Negatives" }, { id: "campaign", label: "Campaigns" },
  { id: "placement", label: "Placements" }, { id: "listing", label: "Listing text" }, { id: "price", label: "Prices" },
  { id: "aplus", label: "A+" }, { id: "images", label: "Images" }, { id: "promo", label: "Promotions" },
  { id: "stock", label: "Stock" }, { id: "other", label: "Other" },
];
export const areaLabel = (a: LogArea) => AREAS.find((x) => x.id === a)?.label ?? "Other";
export const isArea = (a: unknown): a is LogArea => typeof a === "string" && AREAS.some((x) => x.id === a);

/** What happened after the change. Rocco's own changes carry their measured verdict; others get the account-level read. */
export type LogResult = "worked" | "no_effect" | "worse" | "not_enough_data" | "measuring" | "reverted";

export interface LogEntry {
  /** Deterministic for observed changes (the same history row pulled twice is one entry). */
  id: string;
  workspaceId: string;
  /** DataDoe sellerOrVendorId. */
  accountId: string;
  /** When the change happened (ISO). For snapshot diffs: when the new value was first seen. */
  at: string;
  area: LogArea;
  /** Plain name of what changed: a keyword, a campaign, "SKU-1 title". */
  entity: string;
  /** Amazon id (keyword / target / campaign id) or the SKU for listings. */
  entityId?: string;
  campaign?: string;
  campaignId?: string;
  from?: string;
  to?: string;
  source: LogSource;
  /** The tool that made it ("Helium 10", "Amazon Ads MCP", "Seller Central", "Rocco", a budget rule). */
  tool?: string;
  /** Who approved or reported it. */
  who?: string;
  why?: string;
  result?: LogResult;
  /** The entry on the other side of a match (a report ↔ the change Amazon recorded). */
  matchId?: string;
  /** Listing field for snapshot diffs (title, bullets, keywords, description, price, status), raw ids, the Rocco code. */
  raw?: Record<string, unknown>;
}
