import { describe, expect, it } from "vitest";
import { applyMakeoverPayment, canMakeover, includedMakeovers, makeoverState, useMakeover } from "./makeover";
import type { Workspace } from "./store/types";

const ws = (tier?: string) => ({ id: "w1", tier } as unknown as Workspace);

describe("listing makeovers", () => {
  it("includes 10 with Hire Rocco and Agency, none with Reseller", () => {
    expect(includedMakeovers(ws())).toBe(10);
    expect(includedMakeovers(ws("full"))).toBe(10);
    expect(includedMakeovers(ws("agency"))).toBe(10);
    expect(includedMakeovers(ws("reseller"))).toBe(0);
    expect(canMakeover(ws("reseller"), "a", "s")).toBe(false);
  });
  it("counts one per product; re-renders are free; the 11th product is blocked", () => {
    const w = ws("full");
    for (let i = 0; i < 10; i++) { expect(canMakeover(w, "a", `s${i}`)).toBe(true); expect(useMakeover(w, "a", `s${i}`)).toBe(true); }
    expect(useMakeover(w, "a", "s3")).toBe(false);
    expect(canMakeover(w, "a", "s3")).toBe(true);
    expect(canMakeover(w, "a", "s10")).toBe(false);
    expect(canMakeover(w, "b", "s0")).toBe(false); // same SKU, other account = other product
    expect(makeoverState(w)).toMatchObject({ used: 10, total: 10, left: 0 });
  });
  it("a $19 payment adds one (idempotent); a refund takes it back", () => {
    const w = ws("full");
    for (let i = 0; i < 10; i++) useMakeover(w, "a", `s${i}`);
    applyMakeoverPayment(w, "pay_1", true);
    applyMakeoverPayment(w, "pay_1", true);
    expect(makeoverState(w)).toMatchObject({ total: 11, left: 1, bought: 1 });
    expect(canMakeover(w, "a", "s10")).toBe(true);
    applyMakeoverPayment(w, "pay_1", false);
    expect(makeoverState(w)).toMatchObject({ total: 10, left: 0, bought: 0 });
  });
});
