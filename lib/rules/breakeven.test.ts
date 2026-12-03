import { describe, expect, it } from "vitest";
import { breakevenOf } from "./settings";

describe("ad roast break-even ACoS (Dec 3 item 13)", () => {
  it("is 1.5× the target when no margin is given (the 45% at a 30% target)", () => {
    expect(breakevenOf(0.3)).toEqual({ acos: 0.3 * 1.5, fromMargin: false });
    expect(Math.round(breakevenOf(0.3).acos * 100)).toBe(45);
  });
  it("equals the seller's margin when entered", () => {
    expect(breakevenOf(0.3, 38)).toEqual({ acos: 0.38, fromMargin: true });
    expect(breakevenOf(0.2, 60).acos).toBeCloseTo(0.6);
  });
  it("ignores nonsense margins", () => {
    for (const m of [0, -5, 120, Number.NaN, null, undefined]) expect(breakevenOf(0.3, m as number).fromMargin).toBe(false);
  });
});
