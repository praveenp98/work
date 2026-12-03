import { momentsOn, upcoming, type Market } from "./season";

/**
 * The demo's morning line (/demo and the demo film), date-aware (Dec 3 fix: it used to say "Black Friday is Friday"
 * all year). Uses the seller calendar (lib/season.ts): a shopping event on now or within 3 weeks is named, otherwise a
 * neutral line. Only peak / gifting events (not fee dates or returns).
 */
export function demoSeasonLine(now = new Date(), market: Market = "US"): string {
  const live = momentsOn(market, now).find((m) => (m.event.kind === "peak" || m.event.kind === "gifting") && m.daysToStart <= 0 && m.daysToEnd >= 0);
  if (live) return `${live.event.name} is on now. Block the junk searches and keep the winners funded while traffic is high.`;
  const today = now.toISOString().slice(0, 10);
  const next = upcoming(market, now, 21).find((e) => (e.kind === "peak" || e.kind === "gifting") && e.start > today);
  if (next) {
    const days = Math.round((Date.parse(`${next.start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
    return `${next.name} is ${days === 1 ? "tomorrow" : `in ${days} days`}. Block the junk searches and fund the winners before peak traffic.`;
  }
  return "Block the junk searches and fund the winners: that's where today's money is.";
}
