import { describe, expect, it } from "vitest";
import { itemsFor } from "./dash-nav";

describe("dashboard menu per plan", () => {
  it("Hire Rocco gets Sourcing as a non-main item, and keeps Images and Tidy", () => {
    const full = itemsFor("full");
    const s = full.find((i) => i.path === "/sourcing");
    expect(s).toBeTruthy();
    expect(s?.main).toBe(false);
    expect(full.some((i) => i.path === "/images")).toBe(true);
    expect(full.some((i) => i.path === "/tidy")).toBe(true);
    expect(full.filter((i) => i.main).map((i) => i.path)).toEqual(["", "/actions", "/products", "/images"]);
  });
  it("Rocco Reseller keeps Sourcing in the main bar, without Images or Tidy", () => {
    const r = itemsFor("reseller");
    expect(r.find((i) => i.path === "/sourcing")?.main).toBe(true);
    expect(r.some((i) => i.path === "/images" || i.path === "/tidy" || i.path === "/launch-kit")).toBe(false);
  });
  it("brands get the Launch kit under More", () => {
    expect(itemsFor("full").find((i) => i.path === "/launch-kit")?.main).toBeFalsy();
  });
  it("Health is on every plan; Vendor only with a vendor account", () => {
    for (const t of ["full", "reseller", "agency"] as const) expect(itemsFor(t).some((i) => i.path === "/health")).toBe(true);
    expect(itemsFor("full").some((i) => i.path === "/vendor")).toBe(false);
    expect(itemsFor("full", false, true).some((i) => i.path === "/vendor")).toBe(true);
  });
  it("Listing calendar is under More for brands and agencies, not for resellers", () => {
    expect(itemsFor("full").find((i) => i.path === "/listings")?.main).toBeFalsy();
    expect(itemsFor("agency").some((i) => i.path === "/listings")).toBe(true);
    expect(itemsFor("reseller").some((i) => i.path === "/listings")).toBe(false);
  });
});
