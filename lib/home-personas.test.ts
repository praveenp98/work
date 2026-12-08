import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { EVERYONE, PERSONAS } from "./home-personas";
import { answerBySlug } from "./answers";
import { VERSUS } from "./answers-md";

/** Every link on the home page's objection blocks must point at something live (docs/OBJECTIONS.md: only what's true today). */
const live = (href: string) => {
  const a = href.match(/^\/answers\/(.+)$/);
  if (a) return !!answerBySlug(a[1]);
  const c = href.match(/^\/compare\/(.+)$/);
  if (c) return c[1] in VERSUS;
  return existsSync(join(process.cwd(), "app", href.slice(1), "page.tsx"));
};

describe("home page personas and objections", () => {
  it("covers every buyer type, each with objections, a plan and an honest not-for-you line", () => {
    expect(PERSONAS.map((p) => p.id)).toEqual(["brand", "agency", "reseller", "vendor"]);
    for (const p of PERSONAS) {
      expect(p.objections.length).toBeGreaterThan(1);
      expect(p.notFor.length).toBeGreaterThan(20);
      expect(live(p.plan.href), p.plan.href).toBe(true);
    }
  });
  it("links only to live pages (never a draft answer)", () => {
    const links = [...PERSONAS.flatMap((p) => p.objections.map((o) => o.link?.href)), ...EVERYONE.map((e) => e.link.href)].filter(Boolean) as string[];
    expect(links.filter((h) => !live(h))).toEqual([]);
    expect(links).not.toContain("/answers/who-built-rocco");
    expect(links).not.toContain("/answers/rocco-vendor-central");
  });
  it("the vendor panel says it's early access (no live vendor test yet)", () => {
    expect(PERSONAS.find((p) => p.id === "vendor")!.objections[0].a).toMatch(/early access/i);
  });
});
