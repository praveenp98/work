import { describe, expect, it } from "vitest";
import { securityTxt, VDP } from "./vdp";

describe("security.txt (RFC 9116)", () => {
  it("has the required Contact and a future Expires under a year, plus the policy link", () => {
    const now = new Date("2026-12-22T10:00:00Z");
    const t = securityTxt(now);
    expect(t).toMatch(new RegExp(`^Contact: mailto:${VDP.contact.replace(".", "\\.")}$`, "m"));
    const exp = new Date(t.match(/^Expires: (.+)$/m)![1]);
    expect(exp.getTime()).toBeGreaterThan(now.getTime());
    expect(exp.getTime() - now.getTime()).toBeLessThanOrEqual(366 * 86_400_000);
    expect(t).toMatch(/^Policy: https?:\/\/.+\/vdp$/m);
    expect(t).toMatch(/^Canonical: https?:\/\/.+\/\.well-known\/security\.txt$/m);
  });
});
