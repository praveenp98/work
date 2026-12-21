import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { parse } }; } }));

import { fixAllBullets, hasGap, aiReadyDue, aiShoppingCheck, brandNamed, cleanFixes, cleanQuestions, competitorCoverage, fixedCount, isSentenceSearch, listingText, norm, openQuestions, outsideCheck, score, shopperSearches, validateChecks } from "./ai-ready";

const listing = {
  asin: "B0TESTBRD1", brand: "Oak & Ember",
  title: "Oak & Ember Bamboo Cutting Board, Large 18 x 12 Inch, Juice Groove",
  bullets: ["DEEP JUICE GROOVE: Catches juices from meat so the counter stays clean.", "KNIFE FRIENDLY: Bamboo is gentle on knife edges.", "EASY CARE: Hand wash with warm soapy water and dry upright."],
  description: "A large bamboo board for everyday chopping.",
};
const qs = cleanQuestions([{ q: "Is it dishwasher safe", from: "category" }, { q: "Will it fit my sink?", from: "category" }, { q: "Does it have a juice groove for meat?", from: "searches" }]);

describe("pure helpers", () => {
  it("cleans questions: ids, question marks, no repeats, max 20", () => {
    const many = cleanQuestions([...Array.from({ length: 30 }, (_, i) => ({ q: `Question number ${i} about the board`, from: "x" })), { q: "Question number 1 about the board?", from: "category" }, { q: "hi" , from: "category"}]);
    expect(many).toHaveLength(20);
    expect(many[0]).toEqual({ id: "q1", q: "Question number 0 about the board?", from: "category" });
    expect(qs[2].from).toBe("searches");
  });

  it("keeps an answer only when its quote is really in the listing", () => {
    const text = listingText(listing);
    const checks = validateChecks([
      { id: "q1", status: "answered", quote: "dishwasher safe" }, // not in the listing: dropped
      { id: "q2", status: "half", quote: "large  18 x 12 INCH" }, // spacing and case differ: kept
      { id: "q3", status: "answered", quote: "“Catches juices from meat”" },
    ], qs, text);
    expect(checks.map((c) => c.status)).toEqual(["missing", "half", "answered"]);
    expect(checks[0].quote).toBe("");
    expect(checks[2].quote).toBe("Catches juices from meat");
    // A question the model skipped counts as missing.
    expect(validateChecks([], qs, text).every((c) => c.status === "missing")).toBe(true);
  });

  it("scores answered + half", () => {
    const s = score([{ id: "q1", status: "answered", quote: "x" }, { id: "q2", status: "half", quote: "y" }, { id: "q3", status: "missing", quote: "" }, { id: "q4", status: "missing", quote: "" }]);
    expect(s).toEqual({ answered: 1, half: 1, missing: 2, total: 4, points: 1.5, pct: 38 });
    expect(score([]).pct).toBe(0);
  });

  it("cleans fixes: only open questions, no health claims, lengths capped", () => {
    const checks = validateChecks([{ id: "q3", status: "answered", quote: "Catches juices from meat" }], qs, listingText(listing));
    expect(openQuestions(checks)).toEqual(["q1", "q2"]);
    const f = cleanFixes({
      bullets: [
        { text: "CARE MADE SIMPLE: Hand wash only; the dishwasher's heat can warp bamboo, so rinse and dry it upright.", answers: ["q1", "q3", "q9"] },
        { text: "HEALTHY KITCHEN: Prevents disease with natural antibacterial bamboo in every slice you make.", answers: ["q2"] },
        { text: "too short", answers: ["q2"] },
        { text: "SIZE THAT FITS: 18 x 12 inches, sized for [fill in: sink width] sinks and most counters you have.", answers: ["q3"] },
      ],
      aplus: { headline: "", items: [{ id: "q2", q: "ignored", a: "At 18 x 12 inches it fits most double sinks." }, { id: "q3", q: "x", a: "Already answered, so dropped." }] },
      callouts: [{ text: "Hand wash only, never the dishwasher, it lasts much longer that way trust us please", answers: ["q1"] }, { text: "No answer ids", answers: [] }],
    }, qs, checks);
    expect(f.bullets).toHaveLength(1);
    expect(f.bullets[0].answers).toEqual(["q1"]);
    expect(f.aplus.items).toEqual([{ id: "q2", q: "Will it fit my sink?", a: "At 18 x 12 inches it fits most double sinks." }]);
    expect(f.aplus.headline).toBe("Your questions, answered");
    expect(f.callouts).toHaveLength(1);
    expect(f.callouts[0].text.length).toBeLessThanOrEqual(60);
    expect(fixedCount(f)).toBe(2);
  });

  it("finds full-sentence shopper searches for the product", () => {
    expect(isSentenceSearch("bamboo cutting board")).toBe(false);
    expect(isSentenceSearch("large bamboo cutting board with groove")).toBe(true);
    expect(isSentenceSearch("is bamboo safe")).toBe(true);
    const s = shopperSearches([
      { child_asin: "B0TESTBRD1", search_query: "bamboo cutting board", search_query_volume: 9000 },
      { child_asin: "B0TESTBRD1", search_query: "Cutting board for meat with juice groove", search_query_volume: 300 },
      { child_asin: "B0TESTBRD1", search_query: "is bamboo cutting board dishwasher safe", search_query_volume: 800 },
      { child_asin: "B0OTHER000", search_query: "how to oil a wooden cutting board", search_query_volume: 5000 },
    ], "b0testbrd1", [{ search_term: "what size cutting board do i need", search_frequency_rank: 5000 }]);
    expect(s).toEqual(["is bamboo cutting board dishwasher safe", "cutting board for meat with juice groove", "what size cutting board do i need"]);
  });

  it("spots the brand as a whole word only", () => {
    expect(brandNamed("Oak & Ember", "I'd look at OAK & EMBER or Totally Bamboo.")).toBe(true);
    expect(brandNamed("Oak", "Try Oaktree boards.")).toBe(false);
    expect(brandNamed("A", "a board")).toBe(false);
    expect(norm("  “Hi”  There ")).toBe('"hi" there');
  });

  it("builds the Fix all bullets: new first, current after, 5 max, gaps flagged", () => {
    const f = { bullets: [{ text: "NEW ONE: Answers the sink question with [fill in: width] for most sinks.", answers: ["q2"] }], aplus: { headline: "", items: [] }, callouts: [] };
    const b = fixAllBullets(f, ["a", "b", "c", "d", "e", "A"]);
    expect(b).toEqual([f.bullets[0].text, "a", "b", "c", "d"]);
    expect(hasGap(b)).toBe(true);
    expect(hasGap(["all filled"])).toBe(false);
  });

  it("is due again after 30 days", () => {
    const now = new Date("2026-12-31T00:00:00Z");
    expect(aiReadyDue(undefined, now)).toBe(true);
    expect(aiReadyDue("2026-12-20T00:00:00Z", now)).toBe(false);
    expect(aiReadyDue("2026-11-30T00:00:00Z", now)).toBe(true);
  });
});

describe("Claude calls (mocked)", () => {
  beforeEach(() => { process.env.ANTHROPIC_API_KEY = "test"; parse.mockReset(); });
  afterEach(() => { delete process.env.ANTHROPIC_API_KEY; });

  it("runs the check: questions, verified coverage, score, fixes", async () => {
    const questions = Array.from({ length: 12 }, (_, i) => ({ q: `Shopper question ${i + 1} about this board`, from: i === 0 ? "searches" : "category" }));
    parse.mockResolvedValueOnce({ stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 }, parsed_output: {
      questions,
      coverage: [{ id: "q1", status: "answered", quote: "Juice Groove" }, { id: "q2", status: "answered", quote: "made of steel" }, { id: "q3", status: "half", quote: "gentle on knife edges" }],
      fixes: { bullets: [{ text: "MADE TO LAST: Solid bamboo that is gentle on knives, hand wash and dry upright to keep it flat.", answers: ["q2"] }], aplus: { headline: "Questions", items: [] }, callouts: [] },
      prompts: ["best cutting board for meat", "", "best bamboo board for knives", "extra"],
    } });
    const r = await aiShoppingCheck({ listing, source: "page", searches: ["cutting board for meat with juice groove"], now: new Date("2026-12-21T00:00:00Z") });
    expect(r).not.toBeNull();
    expect(r!.questions).toHaveLength(12);
    expect(r!.checks.slice(0, 3).map((c) => c.status)).toEqual(["answered", "missing", "half"]);
    expect(r!.score).toMatchObject({ answered: 1, half: 1, total: 12 });
    expect(r!.fixes.bullets).toHaveLength(1);
    expect(r!.prompts).toEqual(["best cutting board for meat", "best bamboo board for knives", "extra"]);
    expect(r!.searches).toBe(1);
    expect(String(parse.mock.calls[0][0].messages[0].content)).toContain("Searches real shoppers typed");
  });

  it("gives up on too few questions, and when Claude is off", async () => {
    parse.mockResolvedValueOnce({ stop_reason: "end_turn", parsed_output: { questions: [{ q: "Only one question here?", from: "category" }], coverage: [], fixes: { bullets: [], aplus: { headline: "", items: [] }, callouts: [] }, prompts: [] } });
    expect(await aiShoppingCheck({ listing, source: "page" })).toBeNull();
    delete process.env.ANTHROPIC_API_KEY;
    expect(await aiShoppingCheck({ listing, source: "page" })).toBeNull();
  });

  it("checks a competitor on the same questions and the outside answers", async () => {
    parse.mockResolvedValueOnce({ parsed_output: { coverage: [{ id: "q1", status: "answered", quote: "not dishwasher safe" }] } });
    const comp = await competitorCoverage(qs, { asin: "B0COMP0001", title: "Rival Board", bullets: ["Hand wash, not dishwasher safe."], description: "" });
    expect(comp!.checks[0].status).toBe("answered");
    expect(comp!.score.answered).toBe(1);
    parse.mockResolvedValueOnce({ parsed_output: { answers: [{ prompt: "x", brands: ["Totally Bamboo", "Oak & Ember"], note: "" }, { prompt: "y", brands: [], note: "I don't know specific brands." }] } });
    const out = await outsideCheck("Oak & Ember", ["best cutting board for meat", "best bamboo board"]);
    expect(out!.answers.map((a) => a.named)).toEqual([true, false]);
  });
});
