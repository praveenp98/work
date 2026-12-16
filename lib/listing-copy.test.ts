import { describe, expect, it } from "vitest";
import { cleanCopy, languageFor } from "./listing-copy";

describe("languageFor", () => {
  it("reads the marketplace from the link", () => {
    expect(languageFor("https://www.amazon.fr/-/en/x/dp/B0HJWWZKXQ")).toBe("French");
    expect(languageFor("https://www.amazon.de/dp/B0HJWWZKXQ")).toBe("German");
    expect(languageFor("https://www.amazon.com/dp/B0HJWWZKXQ")).toBe("English");
    expect(languageFor(undefined)).toBe("English");
    expect(languageFor("not a link")).toBe("English");
  });
});

describe("cleanCopy", () => {
  const raw = {
    titles: [
      { style: "search", text: "Yelsi Collagen Gummies Raspberry, 60 Gummies!" },
      { style: "clear", text: "Yelsi Collagen Gummies that cure joint pain fast" },
      { style: "weird", text: "Yelsi Raspberry Collagen Gummies for Daily Routine" },
    ],
    bullets: ["EASY TO TAKE: two chewy raspberry gummies a day, no water or shaker needed.", "short", "MONEY BACK GUARANTEE: we promise you will love it or your money back."],
    searchTerms: "collagen, gummies; " + "word ".repeat(80),
    searches: ["collagen gummies", " ", "raspberry gummies"],
    missing: ["How many gummies are in the jar?"],
  };
  const c = cleanCopy(raw);
  it("drops blocked claims and strips exclamation marks", () => {
    expect(c.titles.map((t) => t.text)).not.toContain("Yelsi Collagen Gummies that cure joint pain fast");
    expect(c.titles[0].text).toBe("Yelsi Collagen Gummies Raspberry, 60 Gummies");
  });
  it("fixes unknown styles", () => { expect(c.titles.every((t) => ["search", "clear", "bold"].includes(t.style))).toBe(true); });
  it("keeps only real, compliant bullets", () => { expect(c.bullets).toEqual([raw.bullets[0]]); });
  it("keeps backend terms lowercase, comma-free and under 240 bytes", () => {
    expect(c.searchTerms).not.toMatch(/[,;]/);
    expect(new TextEncoder().encode(c.searchTerms).length).toBeLessThanOrEqual(240);
  });
  it("drops empty searches", () => { expect(c.searches).toEqual(["collagen gummies", "raspberry gummies"]); });
});
