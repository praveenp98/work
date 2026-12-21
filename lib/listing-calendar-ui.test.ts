import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ListingCalendar } from "../components/dash/ListingCalendar";
import { ListingCalCard } from "../components/dash/ListingCalCard";
import { applyPlan, nextMoment, planListing, yearStrip, type SqpWeek } from "./rules/listing-calendar";
import type { ListingMonth } from "./listing-calendar";

const now = new Date("2026-12-02T10:00:00Z");
const l = { sku: "BB-01", asin: "B0BAMBOO01", brand: "Woodly", title: "Woodly Bamboo Cutting Board Set", bullets: ["EASY CARE: wipe clean with warm water.", "THREE SIZES: small, medium and large boards.", "KIND TO KNIVES: bamboo keeps knives sharp."], keywords: "chopping block" };
const wk = (search: string, week: string, volume: number): SqpWeek => ({ search, asin: "B0BAMBOO01", week, volume, ai: 100, ac: 10, ap: 1, ti: 1000, tc: 200, tp: 20 });
const plan = planListing({ listing: l, sqp: [wk("cutting board gift", "2026-11-30", 900), wk("cutting board gift", "2026-10-26", 300), wk("bamboo cutting board", "2026-11-30", 3000), wk("bamboo cutting board", "2026-10-26", 3000)], market: "US", now })!;
const month = (status: ListingMonth["status"], extra: Partial<ListingMonth> = {}): ListingMonth => ({ month: plan.month, at: now.toISOString(), plan, draft: applyPlan(l, plan, { bullet: "A GIFT FOR COOKS: three boards in a gift-ready box.", searchTerms: "present" }), before: { title: l.title, bullets: l.bullets, keywords: l.keywords }, status, editIds: [], ...extra });

describe("listing calendar UI (server render)", () => {
  it("draft: the strip, the searches, the kept title, the new bullet and the approval", () => {
    const html = renderToStaticMarkup(createElement(ListingCalendar, { token: "t", account: { id: "a", name: "main" }, strip: yearStrip("US", now), moment: nextMoment("US", now) ?? null, months: [month("draft")], past: {}, canApprove: true, hasProducts: true }));
    expect(html).toMatch(/Christmas/);
    expect(html).toMatch(/What shoppers searched vs what your listing says/);
    expect(html).toMatch(/cutting board gift/);
    expect(html).toMatch(/lc-lock/);
    expect(html).toMatch(/New this month/);
    expect(html).toMatch(/Put these changes live/);
    expect(html).toMatch(/Skip this month/);
  });
  it("free first look: no approve button, a hire link instead", () => {
    const html = renderToStaticMarkup(createElement(ListingCalendar, { token: "t", account: { id: "a", name: "main" }, strip: yearStrip("US", now), moment: null, months: [month("draft")], past: {}, canApprove: false, hire: "/hire", hasProducts: true }));
    expect(html).not.toMatch(/Put these changes live/);
    expect(html).toMatch(/Hire Rocco to put it live/);
  });
  it("live and worse: the result and the Undo suggestion", () => {
    const html = renderToStaticMarkup(createElement(ListingCalendar, { token: "t", account: { id: "a", name: "main" }, strip: yearStrip("US", now), moment: null, months: [month("live", { liveAt: now.toISOString(), editIds: ["e1"], result: { verdict: "worse", days: 14, before: { clickShare: 0.1, buyShare: 0.05, clicks: 40 }, after: { clickShare: 0.08, buyShare: 0.02, clicks: 30 }, line: "Your purchase share on these searches: 5.0% before → 2.0% in the 14 days after. Worse: Rocco suggests putting the old text back.", checkedAt: now.toISOString() } })], past: {}, canApprove: true, hasProducts: true }));
    expect(html).toMatch(/Put the old text back/);
    expect(html).toMatch(/2.0%/);
  });
  it("Today card points to the review", () => {
    const html = renderToStaticMarkup(createElement(ListingCalCard, { token: "t", account: "a", country: "US", months: { "BB-01": { ...month("draft"), month: new Date().toISOString().slice(0, 7) } } }));
    expect(html).toMatch(/Review this month/);
  });

  it("own events: the list, the legend and the add button", () => {
    const html = renderToStaticMarkup(createElement(ListingCalendar, { token: "t", account: { id: "a", name: "main" }, strip: yearStrip("US", now, [{ id: "e1", name: "Spring launch", date: "03-20", words: ["spring"] }]), moment: null, months: [], past: {}, canApprove: true, hasProducts: true, events: [{ id: "e1", name: "Spring launch", date: "03-20", words: ["spring"] }], products: [{ sku: "BB-01", title: "Board" }], canEditEvents: true }));
    expect(html).toMatch(/Your own events/);
    expect(html).toMatch(/Mar 20/);
    expect(html).toMatch(/Add an event/);
    expect(html).toMatch(/k-own/);
    expect(html).toMatch(/US holiday/);
  });
});
