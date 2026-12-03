import { describe, expect, it } from "vitest";
import { demoSeasonLine } from "./demo-season";
import { blackFriday } from "./season";

describe("demo morning line is date-aware (Dec 3 item 12)", () => {
  it("names Black Friday only in the days before it, with the right count", () => {
    const bf = blackFriday(2026); // Nov 27, 2026
    const before = new Date(bf.getTime() - 5 * 86_400_000);
    expect(demoSeasonLine(before)).toMatch(/Black Friday.* in 5 days/);
  });
  it("never says 'Black Friday is Friday' in December or in spring", () => {
    for (const d of ["2026-12-03T12:00:00Z", "2027-04-20T12:00:00Z", "2027-08-10T12:00:00Z"]) {
      const line = demoSeasonLine(new Date(d));
      expect(line).not.toMatch(/Black Friday is Friday/);
      expect(line.length).toBeGreaterThan(20);
    }
  });
  it("is never in the past tense", () => {
    for (let i = 0; i < 365; i += 7) {
      const line = demoSeasonLine(new Date(Date.UTC(2026, 0, 1) + i * 86_400_000));
      expect(line).not.toMatch(/ended|ago|in -\d|in 0 days/);
    }
  });
});
