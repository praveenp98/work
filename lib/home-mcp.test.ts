import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHATS, PRODUCTS } from "./home-mcp";

const dir = path.join(__dirname, "mcp");
const src = fs.readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
const registered = new Set([...src.matchAll(/(?:registerTool|tool)\(\s*"([a-z_]+)"/g)].map((m) => m[1]));

describe("home page prompts (every claim true today)", () => {
  it("a 'works in Claude' product names only connector tools that exist", () => {
    for (const p of PRODUCTS) {
      if (p.where === "dashboard") { expect(p.tools).toEqual([]); continue; }
      expect(p.tools.length, p.id).toBeGreaterThan(0);
      for (const t of p.tools) expect(registered.has(t), `${p.id}: ${t}`).toBe(true);
    }
  });
  it("chat demos only log real tool names", () => {
    for (const c of CHATS) for (const l of c.log ?? []) {
      const name = l.split(" ")[0];
      if (name !== "follow-up") expect(registered.has(name), `${c.id}: ${name}`).toBe(true);
    }
  });
});
