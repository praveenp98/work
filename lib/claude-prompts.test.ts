import { readFileSync, readdirSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCOUNT_PROMPTS, AD_PROMPTS } from "./claude-prompts";

const mcpSource = readdirSync("lib/mcp").filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => readFileSync(`lib/mcp/${f}`, "utf8")).join("\n");

describe("Claude prompts on the free check pages", () => {
  it("only name connector tools that exist", () => {
    for (const p of [...AD_PROMPTS, ...ACCOUNT_PROMPTS]) expect(mcpSource, p.tool).toContain(`registerTool("${p.tool}"`);
  });
  it("use the shared (no sign-in) connector only for analyze_report", () => {
    for (const p of [...AD_PROMPTS, ...ACCOUNT_PROMPTS].filter((x) => x.needs === "shared")) expect(p.tool).toBe("analyze_report");
  });
  it("ship the skill file the pages link to", () => {
    expect(existsSync("public/skills/rocco-amazon-check.zip")).toBe(true);
    expect(readFileSync("skills/rocco-amazon-check/SKILL.md", "utf8")).toMatch(/^---\nname: rocco-amazon-check\n/);
  });
});
