import { describe, expect, it } from "vitest";
import { buckets, organicShare, ratioPoints, windowOf } from "./trends";
import { addDays, type Daily } from "./daily";

const make = (n: number, end = "2026-12-08"): Daily => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(end, -i), { s: 100 + i, u: 2 + (i % 3), se: 40, as: 10, asa: 30 }]));

describe("trends", () => {
  it("window ends 2 days before the newest day", () => {
    expect(windowOf(make(100), 30)).toEqual({ from: "2026-11-07", to: "2026-12-06" });
    expect(windowOf({}, 30)).toBeNull();
  });
  it("weekly buckets carry real day-to-day movement, not a flat 30-day average", () => {
    const d = make(100);
    const w = windowOf(d, 90)!;
    const bs = buckets(d, w.from, w.to, 7);
    expect(bs.every((b) => b.t.days === 7)).toBe(true);
    const conv = ratioPoints(bs, (t) => t.conv);
    expect(conv.length).toBe(bs.length);
    expect(new Set(conv.map((p) => p.y.toFixed(2))).size).toBeGreaterThan(1);
  });
  it("skips undefined ratios and computes organic share", () => {
    const d: Daily = { "2026-12-01": { s: 0, se: 0 }, "2026-12-02": { s: 200, asa: 50, se: 10, u: 1 } };
    expect(ratioPoints(buckets(d, "2026-12-01", "2026-12-02", 1), (t) => t.conv)).toEqual([{ x: "2026-12-02", y: 10 }]);
    expect(organicShare({ sales: 200, adSales: 50 } as never)).toBe(0.75);
  });
});
