import type { Job } from "./jobs";
import { marketOf, upcoming, fmtDate, type SeasonEvent } from "./season";
import type { Snapshot } from "./store/types";

/**
 * Coupons and promotions (Praveen, Dec 8): one section, per account and marketplace.
 * - A coupon for the next shopping moment in this marketplace (lib/season.ts), timed so it is live before the rush.
 * - Brand Tailored Promotions: Amazon already builds the audiences (cart abandoners, recent engagers, repeat and
 *   high-spend customers, brand followers); the seller only switches them on. Suggested from the traffic that didn't buy.
 * There is no API Rocco can use for either (DataDoe has no coupon or promotion action), so these are steps, never a fake button.
 */
type Base = Omit<Job, "cat" | "action">;
const days = (a: string, b: Date) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate())) / 86_400_000);
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");

/** The next gifting or sale moment worth a coupon: starts within 35 days (or is on now), skipping fee/returns windows. */
export function couponMoment(country: string | undefined, now = new Date()): SeasonEvent | null {
  const m = marketOf(country);
  return upcoming(m, now, 35).find((e) => (e.kind === "gifting" || e.kind === "peak") && days(e.end, now) >= 0) ?? null;
}

export function promoJobs(o: { country?: string; biz?: Snapshot; brandRegistry?: boolean; now?: Date }): Base[] {
  const now = o.now ?? new Date(), out: Base[] = [];
  const ev = couponMoment(o.country, now);
  if (ev) {
    const toStart = days(ev.start, now);
    // Coupons need time to be approved and show; start ~5 days before a gifting date, through its last day.
    const start = new Date(Math.max(now.getTime() + 86_400_000, Date.parse(`${ev.start}T00:00:00Z`) - 5 * 86_400_000)).toISOString().slice(0, 10);
    const when = toStart > 1 ? `in ${toStart} days` : toStart === 1 ? "tomorrow" : "on now";
    out.push({
      id: "coupon", kind: "coupon", icon: "🏷️", mode: "manual", value: 0, codes: [],
      title: `Coupon for ${ev.name} (${when})`,
      summary: `A ${ev.kind === "peak" ? "15–20%" : "10–15%"} coupon on your best sellers, live ${fmtDate(start)} to ${fmtDate(ev.end)}, so the badge shows while shoppers are buying.`,
      items: [{ code: "P1", label: `${ev.name}: ${fmtDate(start)} → ${fmtDate(ev.end)}`, detail: `${ev.kind === "peak" ? "15–20%" : "10–15%"} off, your 1–3 best sellers with stock for the rush. Budget: what you'd spend on ads for the same sales.${ev.note ? ` ${ev.note}` : ""}`, value: 0 }],
      steps: `Seller Central → Advertising → Coupons → Create a new coupon → add the ASINs → percentage off → budget → schedule ${fmtDate(start)} to ${fmtDate(ev.end)} → target all customers → submit. Amazon charges a fee per coupon: check it on the last screen before you submit.`,
    });
  }
  const sessions = Number(o.biz?.stats.sessions ?? 0), cvr = Number(o.biz?.stats.conversionPct ?? 0);
  if (o.brandRegistry !== false && sessions >= 500 && cvr > 0) {
    const lookers = sessions * (1 - cvr / 100);
    out.push({
      id: "brand_promo", kind: "brand_promo", icon: "🎯", mode: "manual", value: 0, codes: [],
      title: "Switch on Brand Tailored Promotions",
      summary: `${n0(sessions)} sessions last 30 days and ${cvr.toFixed(1)}% bought: about ${n0(lookers)} looked and left. Amazon already built these audiences; you only switch them on.`,
      items: [
        { code: "P2", label: "Cart abandoners", detail: "Added to cart, didn't buy. Smallest list, highest intent: 10% off.", value: 0 },
        { code: "P3", label: "Recent engagers", detail: "Viewed your products recently. 5–10% off.", value: 0 },
        { code: "P4", label: "Repeat and high-spend customers", detail: "Bought from you before: a thank-you offer brings them back.", value: 0 },
        { code: "P5", label: "Brand followers", detail: "Follow your brand store: they see the offer in their feed.", value: 0 },
      ],
      steps: "Seller Central → Brands → Brand Tailored Promotions → Create promotion → pick an audience → choose the ASINs → discount and dates → submit. Needs Brand Registry; Amazon shows each audience's size before you submit.",
    });
  }
  return out;
}
