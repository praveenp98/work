import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Action, Workspace, WriteLog } from "./store/types";
import { ANSWERS, ANSWERS_DIR, answerBySlug, readAnswerFiles } from "./answers";
import { frontMatter, mustBeTrue, parseAnswer } from "./answers-md";
import { logCsv, logPdf, logRows } from "./log-export";
import { parseCommand } from "./text/commands";
import { cheaperAt, agencyPrice } from "./tier";
import { forgetAccountData } from "./accounts";

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
const md = (o: { q?: string; h1?: string; short?: string; published?: string; slug?: string; buyer?: string } = {}) => `---
slug: ${o.slug ?? "test-answer"}
question: "${o.q ?? "Is this a test?"}"
buyer: ${o.buyer ?? "reseller"}
topic: "Ads"
updated: 2026-12-01
author: Veen
published: ${o.published ?? "true"}
---

# ${o.h1 ?? o.q ?? "Is this a test?"}

${o.short ?? words(50)}

## Step by step

1. One
2. Two

## Details

A detail.

## FAQ

### Does it work?

Yes.
`;

describe("answer pages from Markdown", () => {
  it("every live file passes the Must be true checks; drafts are only held back by published: false and say what they wait for", () => {
    const files = readAnswerFiles();
    expect(files.length).toBeGreaterThanOrEqual(87);
    const drafts = files.filter((f) => f.answer && !f.answer.published);
    expect(files.filter((f) => f.answer?.published && f.problems.length).map((f) => `${f.file}: ${f.problems.join("; ")}`)).toEqual([]);
    for (const d of drafts) expect(readFileSync(join(ANSWERS_DIR, d.file), "utf8")).toMatch(/^waiting_for: ".+"$/m);
    expect(ANSWERS.length).toBe(files.length - drafts.length);
    expect(answerBySlug("who-built-rocco")).toBeUndefined(); // no company name yet
    expect(answerBySlug("rocco-kill-switch")?.buyer).toBe("agency");
    expect(new Set(ANSWERS.map((a) => a.slug)).size).toBe(ANSWERS.length);
  });
  it("parses front matter, the answer paragraph, steps, details and FAQ", () => {
    const a = parseAnswer(md())!;
    expect(a.q).toBe("Is this a test?");
    expect(a.h1).toBe(a.q);
    expect(a.steps).toEqual(["One", "Two"]);
    expect(a.details).toEqual(["A detail."]);
    expect(a.faq).toEqual([{ q: "Does it work?", a: "Yes." }]);
    expect(mustBeTrue(a, "test-answer.md")).toEqual([]);
    expect(frontMatter("no front matter")).toBeNull();
  });
  it("a draft, a mismatched H1, a long first paragraph or an unknown buyer is not published", () => {
    expect(mustBeTrue(parseAnswer(md({ published: "false" }))!, "test-answer.md")).toContain("published must be true");
    expect(mustBeTrue(parseAnswer(md({ h1: "Something else?" }))!, "test-answer.md")).toContain("H1 must equal the question");
    expect(mustBeTrue(parseAnswer(md({ short: words(61) }))!, "test-answer.md")[0]).toMatch(/40-60 words \(is 61\)/);
    expect(mustBeTrue(parseAnswer(md({ short: words(39) }))!, "test-answer.md")[0]).toMatch(/is 39/);
    expect(mustBeTrue(parseAnswer(md({ buyer: "everyone" }))!, "test-answer.md")).toContain("buyer must be all, brand, reseller, agency or vendor");
    expect(mustBeTrue(parseAnswer(md())!, "other-name.md")).toContain("slug must match the file name");
  });
  it("only passing files from a folder are read as live", () => {
    const dir = mkdtempSync(join(tmpdir(), "answers-"));
    writeFileSync(join(dir, "test-answer.md"), md());
    writeFileSync(join(dir, "draft.md"), md({ slug: "draft", published: "false" }));
    const f = readAnswerFiles(dir);
    expect(f.filter((x) => !x.problems.length).map((x) => x.answer?.slug)).toEqual(["test-answer"]);
  });
});

describe("change log export", () => {
  const ws: Pick<Workspace, "amazon"> = { amazon: { accounts: [{ id: "A", name: "Client A", country: "US", connectedAt: "x" }, { id: "B", name: "Client B", country: "US", connectedAt: "x" }] } };
  const act = (o: Partial<Action>): Action => ({ id: "1", workspaceId: "w", brand: "Client A", runId: "r", code: "B1", proposal: { code: "B1", kind: "bid", target: "=HYPERLINK(\"x\")", reason: "why", value: 5, current: 1, proposed: 1.2 } as unknown as Action["proposal"], appliedAt: "2026-12-02T10:00:00Z", followUpAt: "2026-12-09", status: "worked", accountId: "A", approvedBy: "Sam", result: { savedEstimate: 42 } as Action["result"], ...o });
  const wr = (o: Partial<WriteLog>): WriteLog => ({ id: "w1", workspaceId: "w", accountId: "B", type: "AMAZON_ADS_KEYWORDS_UPDATE", at: "2026-12-03T10:00:00Z", items: 1, next: { bid: 1.2 }, previous: { bid: 1 }, approval: { by: "rule", ruleId: "r", rule: "Waste cuts" }, ok: true, measureAt: "x", ...o });

  it("has changes and Amazon writes, newest first, with who approved and the verdict", () => {
    const rows = logRows(ws, [act({})], [wr({})]);
    expect(rows.map((r) => r.kind)).toEqual(["amazon_write", "change"]);
    expect(rows[1]).toMatchObject({ account: "Client A", before: "1", after: "1.2", approved_by: "Sam", usd_per_month: "42" });
    expect(rows[0].approved_by).toMatch(/auto-approved by rule "Waste cuts"/);
  });
  it("one account's export holds only that account (isolation)", () => {
    const rows = logRows(ws, [act({}), act({ id: "2", accountId: "B", brand: "Client B" })], [wr({}), wr({ id: "w2", accountId: "A" })], "A");
    expect(new Set(rows.map((r) => r.account))).toEqual(new Set(["Client A"]));
    expect(rows.length).toBe(2);
  });
  it("CSV escapes quotes and blocks spreadsheet formulas; PDF is a PDF", () => {
    const csv = logCsv(logRows(ws, [act({})], []));
    expect(csv.split("\r\n")[0]).toBe("date,account,kind,change,target,before,after,proposed_by,approved_by,result,usd_per_month,detail");
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(logPdf(logRows(ws, [act({})], []), { team: "t" }).subarray(0, 5).toString()).toBe("%PDF-");
  });
});

describe("reply 1 to approve", () => {
  it("'1' approves the last offered batch; codes still work", () => {
    expect(parseCommand("1")).toEqual({ kind: "approve", codes: [], last: true });
    expect(parseCommand(" 1 👍")).toEqual({ kind: "approve", codes: [], last: true });
    expect(parseCommand("YES N1 B2")).toEqual({ kind: "approve", codes: ["N1", "B2"] });
    expect(parseCommand("12").kind).not.toBe("approve");
  });
});

describe("agency price cliffs", () => {
  it("offers 25 when 20-24 cost more in total, and 50 for 42-49; never offers more when fewer is cheaper", () => {
    expect(cheaperAt(24)).toEqual({ seats: 25, total: agencyPrice(25).total });
    expect(cheaperAt(20)?.seats).toBe(25);
    expect(cheaperAt(19)).toBeNull();
    expect(cheaperAt(45)?.seats).toBe(50);
    expect(cheaperAt(30)).toBeNull();
    expect(cheaperAt(50)).toBeNull();
    for (let s = 10; s <= 60; s++) { const c = cheaperAt(s); if (c) expect(c.total).toBeLessThanOrEqual(agencyPrice(s).total); }
  });
});

describe("disconnect", () => {
  it("deletes one account's cached data and leaves the other account's alone", () => {
    const ws = { amazon: { accounts: [], daily: { A: {}, B: {} }, products: { A: { at: "x", items: [] }, B: { at: "x", items: [] } } }, reseller: { rules: { A: {}, B: {} } }, extra: { A: {}, B: {} }, portals: { A: { v: 1, createdAt: "x", by: "x" } } } as unknown as Workspace;
    forgetAccountData(ws, "A");
    expect(Object.keys(ws.amazon!.daily!)).toEqual(["B"]);
    expect(Object.keys(ws.amazon!.products!)).toEqual(["B"]);
    expect(Object.keys(ws.reseller!.rules!)).toEqual(["B"]);
    expect(Object.keys(ws.extra!)).toEqual(["B"]);
    expect(ws.portals).toEqual({});
  });
});

describe("versus pages (docs/OBJECTIONS.md)", () => {
  it("every versus page in the doc exists and says who should pick the other option", async () => {
    const { COMPETITORS, competitor } = await import("./compare");
    for (const s of ["amazon-ads-agent", "datadoe-claude", "amazon-ppc-autopilot", "amazon-ppc-va", "pacvue", "amazon-ppc-agency", "perpetua"]) {
      const c = competitor(s);
      expect(c, s).toBeDefined();
      expect(c!.pickThem.length).toBeGreaterThan(0);
      expect(c!.source.length).toBeGreaterThan(10);
    }
    expect(competitor("amazon-ppc-autopilot")!.pickThem.join(" ")).toMatch(/under \$1,000/);
    expect(new Set(COMPETITORS.map((c) => c.slug)).size).toBe(COMPETITORS.length);
  });
  it("an answer's versus link must point at a real comparison", () => {
    const withVs = (v: string) => md().replace("published: true", `published: true\nversus: ${v}`);
    expect(parseAnswer(withVs("pacvue"))!.versus).toBe("pacvue");
    expect(mustBeTrue(parseAnswer(withVs("pacvue"))!, "test-answer.md")).toEqual([]);
    expect(mustBeTrue(parseAnswer(withVs("nope"))!, "test-answer.md")[0]).toMatch(/versus must be a comparison page/);
    expect(answerBySlug("amazon-ppc-small-budget")?.versus).toBe("amazon-ppc-autopilot");
  });
});
