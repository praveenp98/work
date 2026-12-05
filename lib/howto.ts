import type { Proposal } from "./rules/types";

const money = (n?: number) => (n === undefined ? "" : `$${n.toFixed(2)}`);

/**
 * Exact steps to make one approved change by hand in the Amazon Ads console (report-inbox teams have no connector
 * to do it for them). Menu names vary a little by marketplace; the campaign / ad group / term are exact.
 */
export function howTo(p: Proposal): string {
  const where = `Campaign Manager → “${p.campaign}”${p.adGroup ? ` → ad group “${p.adGroup}”` : ""}`;
  switch (p.kind) {
    case "negative":
      return `${where} → Negative targeting → Add “${p.target}” as ${p.matchType ?? "negative exact"} → Save.`;
    case "harvest":
      return `Add “${p.target}” as an exact keyword${p.proposed ? ` at ${money(p.proposed)}` : ""} in your manual exact campaign. Then ${p.reason.split("Then ")[1] ?? "add it as a negative exact where it came from."}`;
    case "bid":
      return `${where} → Targeting → “${p.target}”${p.matchType ? ` (${p.matchType})` : ""} → bid ${money(p.current)} → ${money(p.proposed)} → Save.`;
    case "budget":
    case "pacing":
      return `Campaign Manager → “${p.campaign}” → Settings → Daily budget ${money(p.current)} → ${money(p.proposed)} → Save.`;
    case "placement":
      return `Campaign Manager → “${p.campaign}” → Settings → Adjust bids by placement → ${p.target}${p.proposed !== undefined ? ` → ${Math.round(p.proposed)}%` : p.changePct ? ` → ${p.changePct > 0 ? "raise" : "lower"} by ${Math.abs(p.changePct)} points (not below 0%)` : ""} → Save.`;
    case "daypart":
      return p.rule
        ? `Campaign Manager → “${p.campaign}” → Budget rules → Add rule → Schedule → ${p.rule.days.length ? `weekly on ${p.rule.days.map((d) => d[0] + d.slice(1).toLowerCase()).join(", ")}` : "daily"}${p.rule.hours ? `, ${p.rule.hours.start.slice(0, 5)}–${p.rule.hours.end.slice(0, 5)}` : ""}, from ${p.rule.startDate} to ${p.rule.endDate}, increase budget by ${p.rule.raisePct}% → Save.`
        : p.reason;
    default:
      return p.reason;
  }
}
