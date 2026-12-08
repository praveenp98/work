import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FOUNDER, photoUrl } from "./founder";

describe("founder", () => {
  it("uses the photo only when the file exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "pub-"));
    expect(photoUrl(dir)).toBeNull();
    writeFileSync(join(dir, "veen.jpg"), "x");
    expect(photoUrl(dir)).toBe("/veen.jpg");
  });
  it("tells the simple story, no single-account case study claims", () => {
    expect(FOUNDER.line).toMatch(/every day/);
    expect(FOUNDER.line).not.toMatch(/case study|day job|my account/i);
  });
});
