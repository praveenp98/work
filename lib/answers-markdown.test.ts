import { describe, expect, it } from "vitest";
import { ANSWERS } from "./answers";
import { parseAnswer, plainText, rawMarkdown } from "./answers-md";

describe("answer pages show no raw Markdown (Praveen, Dec 13: stars on the ranking page)", () => {
  it("bold and bullets parse; anything else is refused", () => {
    expect(plainText("a **b** c")).toBe("a b c");
    expect(rawMarkdown("a **b** c")).toBeNull();
    expect(rawMarkdown("a **b c")).toMatch(/unclosed/);
    expect(rawMarkdown("see [this](/x)")).toMatch(/link/);
    expect(rawMarkdown("work: - **Launch ads for")).toMatch(/unclosed/);
    expect(rawMarkdown("# Heading")).toMatch(/heading/);
    const a = parseAnswer(`---\nslug: x\nquestion: "Q?"\n---\n# Q?\n\nShort.\n\n## Details\n\nIntro:\n- **One** thing\n- Two\n\n## FAQ\n\n### F?\n\nA.\n`)!;
    expect(a.details).toEqual(["Intro:", "- **One** thing", "- Two"]);
  });
  it("no live answer has text the page can't render", () => {
    const bad = ANSWERS.flatMap((a) => [a.short, ...(a.steps ?? []), ...a.details, ...a.faq.flatMap((f) => [f.q, f.a])].filter((t) => rawMarkdown(t)).map((t) => `${a.slug}: ${t.slice(0, 50)}`));
    expect(bad).toEqual([]);
    expect(ANSWERS.some((a) => a.slug === "does-rocco-do-ranking-strategy")).toBe(true);
  });
});

describe("AI text on the dashboard", () => {
  it("drops bold and headings, keeps lists as bullets", async () => {
    const { plainChat } = await import("./answers-md");
    expect(plainChat("## Today\n**Raise** the bid.\n- one\n- two")).toBe("Today\nRaise the bid.\n• one\n• two");
  });
});
