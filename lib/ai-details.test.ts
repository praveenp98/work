import { describe, expect, it } from "vitest";
import ptd from "../fixtures/ptd/planner-us.json";
import { checkValue, cleanSuggestion, detailFields, detailRows, detailScore, fillBody, hasValue, missingRows, undoBody } from "./ai-details";

// Real Amazon US definition for PLANNER (read Dec 22, 2026), trimmed to the fields that matter here.
const fields = detailFields(ptd.properties);
const by = (n: string) => fields.find((f) => f.name === n)!;

describe("product details AI reads: fields from Amazon's definition", () => {
  it("keeps plain fields in AI order and skips nested ones", () => {
    const names = fields.map((f) => f.name);
    expect(names[0]).toBe("special_feature");
    expect(names).toContain("recommended_uses_for_product");
    expect(names).toContain("material");
    expect(names).toContain("pages");
    // nested (weight has a unit, cover has no value, language needs a type) and colour without a required value
    expect(names).not.toContain("item_weight");
    expect(names).not.toContain("cover");
    expect(names).not.toContain("language");
    expect(names).not.toContain("color");
    expect(names.length).toBeLessThanOrEqual(12);
  });
  it("reads kinds, lists and multi-value fields", () => {
    expect(by("special_feature").multi).toBe(true);
    expect(by("special_feature").lang).toBe(true);
    expect(by("pages").kind).toBe("number");
    expect(by("binding").strict).toBe(true);
    expect(by("binding").options!.length).toBeGreaterThan(1);
    expect(by("material").strict).toBe(false);
    expect(by("material").options).toContain("Paper");
  });
});

describe("what's missing on Amazon", () => {
  const catalog = { material: [{ value: "Paper", language_tag: "en_US" }], special_feature: [{ value: "" }], pages: [] };
  it("only a real value counts", () => {
    expect(hasValue(catalog, "material")).toBe(true);
    expect(hasValue(catalog, "special_feature")).toBe(false);
    expect(hasValue(catalog, "pages")).toBe(false);
  });
  it("uses the catalog first, this account's listing second", () => {
    const rows = detailRows(fields, catalog, { pages: [{ value: 200 }] });
    expect(rows.find((r) => r.name === "pages")!.current).toEqual(["200"]);
    expect(missingRows(rows).some((r) => r.name === "material")).toBe(false);
    expect(detailScore(rows).filled).toBe(2);
  });
});

describe("suggestions only from the listing's own words", () => {
  const text = "The Bodyweight Transformation Journal: 65 guided workouts, no equipment needed. Hardcover, 13 weeks.";
  it("drops a quote that isn't in the listing", () => {
    expect(cleanSuggestion(by("special_feature"), { values: ["Waterproof"], quote: "fully waterproof cover" }, text)).toBeNull();
  });
  it("keeps a quoted value", () => {
    expect(cleanSuggestion(by("special_feature"), { values: ["No Equipment Needed"], quote: "no equipment needed" }, text)).toEqual({ suggest: ["No Equipment Needed"], quote: "no equipment needed" });
  });
  it("numbers must be in the quote", () => {
    expect(cleanSuggestion(by("pages"), { values: ["200"], quote: "65 guided workouts" }, text)).toBeNull();
  });
  it("list fields take Amazon's spelling, strict lists drop anything else", () => {
    expect(cleanSuggestion(by("binding"), { values: ["made-up binding"], quote: "Hardcover" }, text)).toBeNull();
    expect(cleanSuggestion(by("material"), { values: ["paper"], quote: "Hardcover" }, text)!.suggest).toEqual(["Paper"]);
  });
});

describe("checks before a write", () => {
  it("blocks empty, wrong-type and claim values", () => {
    expect(checkValue(by("pages"), ["many"])).toMatch(/number/);
    expect(checkValue(by("pages"), [""])).toMatch(/type a value/);
    expect(checkValue(by("binding"), ["Glued"])).toMatch(/Amazon's values/);
    expect(checkValue(by("special_feature"), ["Clinically proven"])).toMatch(/claims/);
    expect(checkValue(by("pages"), ["1", "2"])).toMatch(/one value/);
    expect(checkValue(by("special_feature"), ["No Equipment Needed", "Guided Workouts"])).toBeNull();
  });
  it("builds the fill and its undo", () => {
    const b = fillBody("SKU1", "PLANNER", "US", [{ field: by("special_feature"), values: ["Guided Workouts"] }, { field: by("pages"), values: ["212"] }]);
    expect(b.type).toBe("AMAZON_LISTINGS_DETAILS_UPDATE");
    expect(b.details.changes[0].change).toEqual({ parameterName: "special_feature", operation: "REPLACE", value: [{ value: "Guided Workouts", language_tag: "en_US", marketplace_id: "ATVPDKIKX0DER" }] });
    expect(b.details.changes[1].change.value).toEqual([{ value: 212, marketplace_id: "ATVPDKIKX0DER" }]);
    const u = undoBody("SKU1", "PLANNER", "pages", b.details.changes[1].change.value);
    expect(u.details.changes[0].change.operation).toBe("DELETE");
    expect(u.details.changes[0].change.value).toEqual([{ value: 212, marketplace_id: "ATVPDKIKX0DER" }]);
  });
});

describe("Amazon's codes vs display names", () => {
  it("accepts the display name and sends the code", async () => {
    const { optionCode, instance } = await import("./ai-details");
    const b = fields.find((f) => f.name === "binding")!;
    expect(b.labels).toContain("Ring Bound");
    expect(optionCode(b, "Ring Bound")).toBe("ring_bound");
    expect(optionCode(b, "hardcover")).toBe("hardcover");
    expect(checkValue(b, ["Hardcover"])).toBeNull();
    expect(instance(b, "Ring Bound", "US").value).toBe("ring_bound");
  });
});
