import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CASE, caseProblems, photoUrl, type CaseStudy } from "./founder";

describe("Veen's case study gate", () => {
  it("stays hidden until it has real numbers, screenshots and the brand owner's OK", () => {
    expect(caseProblems(CASE).length).toBeGreaterThan(0);
    const dir = mkdtempSync(join(tmpdir(), "pub-"));
    mkdirSync(join(dir, "case"));
    writeFileSync(join(dir, "case", "log.png"), "x");
    const ok: CaseStudy = { published: true, account: "a US home brand", permission: "Brand owner, Dec 8 2026, by email", period: "Nov 1 – Dec 7, 2026", headline: "Wasted spend down by a third", stats: [{ value: "−31%", label: "wasted spend", detail: "change log" }, { value: "214", label: "changes", detail: "change log" }, { value: "96%", label: "measured", detail: "change log" }], screenshots: [{ src: "/case/log.png", alt: "Change log" }], waiting_for: "" };
    expect(caseProblems(ok, dir)).toEqual([]);
    expect(caseProblems({ ...ok, permission: "" }, dir)).toContain("permission from the brand owner must be recorded");
    expect(caseProblems({ ...ok, stats: ok.stats.slice(0, 2) }, dir)[0]).toMatch(/at least 3 stats/);
    expect(caseProblems({ ...ok, screenshots: [{ src: "/case/missing.png", alt: "x" }] }, dir)[0]).toMatch(/screenshot/);
  });
  it("uses the photo only when the file exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "pub-"));
    expect(photoUrl(dir)).toBeNull();
    writeFileSync(join(dir, "veen.jpg"), "x");
    expect(photoUrl(dir)).toBe("/veen.jpg");
  });
});
