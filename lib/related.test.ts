import { describe, expect, it } from "vitest";
import { ANSWERS } from "./answers";
import { relatedAnswers } from "./related";

describe("related answers (internal links for indexing)", () => {
  it("links every live answer from at least 4 other answers", () => {
    const inbound: Record<string, number> = {};
    for (const a of ANSWERS) for (const r of relatedAnswers(a, ANSWERS)) inbound[r.slug] = (inbound[r.slug] ?? 0) + 1;
    const weak = ANSWERS.filter((a) => (inbound[a.slug] ?? 0) < 4).map((a) => a.slug);
    expect(weak).toEqual([]);
  });
  it("never links a page to itself or twice, and stays short", () => {
    for (const a of ANSWERS) {
      const r = relatedAnswers(a, ANSWERS).map((x) => x.slug);
      expect(r).not.toContain(a.slug);
      expect(new Set(r).size).toBe(r.length);
      expect(r.length).toBeLessThanOrEqual(6);
    }
  });
});
