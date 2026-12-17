import { describe, expect, it } from "vitest";
import { adsByKeyword, keywordWatch, trendOf } from "./keyword-watch";

const sq = (q: string, d: string, asin: string, ai: number, ti: number, ac = 0, tc = 100, ap = 0, tp = 10, v = 1000) => ({
  search_query: q, date: d, child_asin: asin, child_asin_impression_count: ai, search_query_total_impression_count: ti,
  child_asin_click_count: ac, search_query_total_click_count: tc, child_asin_purchase_count: ap, search_query_total_purchase_count: tp, search_query_volume: v,
});

describe("trendOf", () => {
  it("needs both a 15% move and half a point of share", () => {
    expect(trendOf(0.12, 0.1)).toBe("up");
    expect(trendOf(0.08, 0.1)).toBe("down");
    expect(trendOf(0.104, 0.1)).toBe("steady");
    expect(trendOf(0.003, 0.002)).toBe("steady"); // +50% but only 0.1 point
    expect(trendOf(0.1, undefined)).toBe("new");
  });
});

describe("keywordWatch from SQP", () => {
  const rows = [
    sq("collagen gummies", "2026-11-23", "B1", 50, 1000, 5, 100, 1, 10),
    sq("collagen gummies", "2026-11-30", "B1", 50, 1000, 5, 100, 1, 10),
    sq("collagen gummies", "2026-12-07", "B1", 120, 1000, 12, 100, 3, 10),
    sq("collagen gummies", "2026-12-07", "B2", 30, 1000, 3, 100, 0, 10), // second ASIN, same week: summed, totals once
    sq("marine collagen", "2026-11-30", "B1", 100, 1000, 10, 100, 2, 10),
    sq("marine collagen", "2026-12-07", "B1", 40, 1000, 4, 100, 0, 10),
  ];
  const w = keywordWatch(rows, []);
  it("uses SQP and sums your ASINs per week", () => {
    expect(w.source).toBe("sqp");
    const g = w.rows.find((r) => r.search === "collagen gummies")!;
    expect(g.imprShare).toBeCloseTo(0.15);
    expect(g.imprSharePrev).toBeCloseTo(0.05);
    expect(g.trend).toBe("up");
    expect(g.buyShare).toBeCloseTo(0.3);
  });
  it("flags a slipping search not in the ads", () => {
    const m = w.rows.find((r) => r.search === "marine collagen")!;
    expect(m.trend).toBe("down");
    expect(m.next).toMatch(/Rank campaign/);
  });
});

describe("keywordWatch from ads only", () => {
  const t = (d: string, kw: string, i: number, cl = 0, o = 0, sp = 0) => ({ date: d, ad_keyword: kw, ad_impressions: i, ad_clicks: cl, ad_orders: o, ad_spend: sp });
  const rows = [t("2026-11-20", "yoga mat", 1000, 10, 1, 8), t("2026-12-10", "yoga mat", 400, 4, 0, 3), t("2026-12-10", "close-match", 999), t("2026-12-10", "thick mat", 300, 12, 0, 9)];
  it("skips auto groups and compares 14 days with the 14 before", () => {
    const a = adsByKeyword(rows);
    expect(a.has("close-match")).toBe(false);
    expect(a.get("yoga mat")).toMatchObject({ impressions: 400, impressionsPrev: 1000, orders: 1 });
    const w = keywordWatch([], rows);
    expect(w.source).toBe("ads");
    expect(w.rows.find((r) => r.search === "yoga mat")!.trend).toBe("down");
    expect(w.rows.find((r) => r.search === "thick mat")!.trend).toBe("new");
  });
  it("says none when there's no data", () => { expect(keywordWatch([], []).source).toBe("none"); });
});

describe("keywordWatchOf + proDue", () => {
  it("shows the newer of the weekly and on-demand checks, and re-runs pro when keywords are missing", async () => {
    const { keywordWatchOf, proDue } = await import("../pro-tactics");
    const view = { source: "ads" as const, rows: [] };
    const ws = { amazon: { pro: { A: { at: "2026-12-10T00:00:00Z", keywords: view } }, keywordWatch: { A: { at: "2026-12-17T00:00:00Z", view: { ...view, source: "sqp" as const } } } } } as never;
    expect(keywordWatchOf(ws, "A")?.view.source).toBe("sqp");
    const old = { amazon: { pro: { A: { at: new Date().toISOString() } } } } as never;
    expect(proDue(old, "A")).toBe(true);
    const fresh = { amazon: { pro: { A: { at: new Date().toISOString(), keywords: view } } } } as never;
    expect(proDue(fresh, "A")).toBe(false);
  });
});
