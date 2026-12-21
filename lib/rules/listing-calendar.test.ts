import { describe, expect, it } from "vitest";
import { applyPlan, backendFor, cleanOwnEvent, keepsLocked, listingResult, lockedWords, nextMoment, ownMoment, parseSqp, planDue, planListing, relevantMissing, usHolidays, wordDiff, yearStrip, type CalListing, type SqpWeek } from "./listing-calendar";
import type { BaRow } from "./rank";

const L: CalListing = {
  sku: "BB-01", asin: "B0BAMBOO01", brand: "Woodly",
  title: "Woodly Bamboo Cutting Board Set of 3 with Juice Groove",
  bullets: [
    "EASY CARE: Wipe clean with warm water and dry; no oil needed for the first months.",
    "THREE SIZES: Small, medium and large boards for fruit, bread and meat.",
    "JUICE GROOVE: A deep groove catches juice when you carve meat or slice tomatoes.",
    "KIND TO KNIVES: Bamboo is softer than glass or stone, so your knives stay sharp longer.",
    "WHAT YOU GET: Three boards with hanging holes, packed in a recyclable box.",
  ],
  keywords: "chopping block kitchen wood",
};

/** One week of SQP for one search. */
const wk = (search: string, week: string, volume: number, mine: Partial<SqpWeek> = {}, tot: Partial<SqpWeek> = {}): SqpWeek => ({ search, asin: "B0BAMBOO01", week, volume, ai: 100, ac: 10, ap: 1, ti: 1000, tc: 200, tp: 20, ...tot, ...mine });
const weeks = (latest: string, n: number) => Array.from({ length: n }, (_, k) => { const d = new Date(`${latest}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 7 * k); return d.toISOString().slice(0, 10); });

// 8 weeks up to Nov 30, 2026 (a Monday): "cutting board gift" doubles this month; "bamboo cutting board" holds.
const W = weeks("2026-11-30", 8);
const SQP: SqpWeek[] = [
  ...W.slice(0, 4).map((w) => wk("cutting board gift", w, 800)), ...W.slice(4).map((w) => wk("cutting board gift", w, 400)),
  ...W.map((w) => wk("bamboo cutting board", w, 3000, { ac: 40, ap: 6 })),
  ...W.slice(0, 4).map((w) => wk("charcuterie board", w, 500, { ac: 2, ap: 0 })),
  ...W.slice(4).map((w) => wk("charcuterie board", w, 200, { ac: 1, ap: 0 })),
];
const NOW = new Date("2026-12-02T10:00:00Z");

describe("parseSqp", () => {
  it("reads the export columns and drops rows without a search or week", () => {
    const r = parseSqp([{ search_query: " Bamboo  Board ", child_asin: "b0x", date: "2026-11-30", child_asin_impression_count: "1,200", child_asin_click_count: "12", child_asin_purchase_count: "2", search_query_total_impression_count: "9000", search_query_total_click_count: "300", search_query_total_purchase_count: "30", search_query_volume: "4000" }, { search_query: "", date: "2026-11-30" }]);
    expect(r).toEqual([{ search: "bamboo board", asin: "B0X", week: "2026-11-30", ai: 1200, ac: 12, ap: 2, ti: 9000, tc: 300, tp: 30, volume: 4000 }]);
  });
});

describe("planListing", () => {
  const plan = planListing({ listing: L, sqp: SQP, market: "US", now: NOW })!;

  it("finds the rising searches from this month vs last month", () => {
    expect(plan.month).toBe("2026-12");
    const rising = plan.rising.map((s) => s.search);
    expect(rising).toContain("cutting board gift");
    expect(rising).toContain("charcuterie board");
    expect(rising).not.toContain("bamboo cutting board");
    const gift = plan.searches.find((s) => s.search === "cutting board gift")!;
    expect(gift.volume).toBe(3200);
    expect(gift.volumePrev).toBe(1600);
    expect(gift.change).toBeCloseTo(1);
  });

  it("lists the words shoppers use that the listing never says", () => {
    expect(plan.missingWords).toEqual(expect.arrayContaining(["gift", "charcuterie"]));
    expect(plan.missingWords).not.toContain("bamboo");
  });

  it("locks the brand and the title words the best-selling searches use", () => {
    expect(plan.locked.titleWords).toEqual(expect.arrayContaining(["woodly", "bamboo", "cutting", "board"]));
    expect(plan.locked.mainImage).toBe(true);
    expect(plan.locked.price).toBe(true);
  });

  it("picks up Christmas as the season moment, with the seller's own evidence", () => {
    expect(plan.moment?.id).toBe("christmas");
    expect(plan.moment?.daysToStart).toBe(23);
    expect(plan.moment?.evidence).toContain("cutting board gift");
    expect(plan.newBulletFocus).toBe("season");
  });

  it("only changes the seasonal layer: bullet order, one new bullet, backend terms", () => {
    const kinds = plan.changes.map((c) => c.kind);
    expect(kinds.every((k) => ["bullet_order", "new_bullet", "backend_terms"].includes(k))).toBe(true);
    expect(kinds).toContain("new_bullet");
    expect(kinds).toContain("backend_terms");
    expect(plan.replaceAt).toBe(4);
    expect(plan.backend).toMatch(/charcuterie/);
    expect(new TextEncoder().encode(plan.backend).length).toBeLessThanOrEqual(240);
    // never repeats words already in the title or bullets, never the brand
    expect(plan.backend.split(" ")).not.toContain("bamboo");
    expect(plan.backend.split(" ")).not.toContain("woodly");
  });

  it("uses last year's same weeks when there's no last month", () => {
    const thisMonth = SQP.filter((r) => r.week >= "2026-11-09");
    const ly = weeks("2025-12-01", 4).map((w) => wk("bamboo cutting board", w, 1500));
    const p = planListing({ listing: L, sqp: thisMonth, sqpLastYear: ly, market: "US", now: NOW })!;
    const s = p.searches.find((x) => x.search === "bamboo cutting board")!;
    expect(s.volumeLastYear).toBe(6000);
    expect(s.rising).toBe(true);
    expect(p.data.lastYear).toBe(true);
  });

  it("adds Brand Analytics searches that describe the product and are climbing", () => {
    const ba: BaRow[] = [
      { term: "bamboo cutting board set", rank: 9000, asin: "B0OTHER001", name: "x", click: 0.2, conv: 0.2, date: "2026-11-02" },
      { term: "bamboo cutting board set", rank: 5000, asin: "B0OTHER001", name: "x", click: 0.2, conv: 0.2, date: "2026-11-30" },
      { term: "marble rolling pin", rank: 100, asin: "B0OTHER002", name: "x", click: 0.2, conv: 0.2, date: "2026-11-30" },
    ];
    const p = planListing({ listing: L, sqp: SQP, ba, market: "US", now: NOW })!;
    const s = p.searches.find((x) => x.search === "bamboo cutting board set");
    expect(s?.source).toBe("ba");
    expect(s?.rising).toBe(true);
    expect(p.searches.some((x) => x.search === "marble rolling pin")).toBe(false);
  });

  it("returns null with no data at all", () => {
    expect(planListing({ listing: L, sqp: [], market: "US", now: NOW })).toBeNull();
  });
});

describe("locked words", () => {
  it("a title change must keep every locked word", () => {
    const locked = lockedWords(L, ["bamboo cutting board"]);
    expect(keepsLocked("Woodly Bamboo Cutting Board, 3 Pack Gift Set", locked)).toBe(true);
    expect(keepsLocked("Woodly Wooden Chopping Boards, 3 Pack", locked)).toBe(false);
  });
  it("with no search data, keeps the first title words", () => {
    expect(lockedWords(L, [])).toEqual(["woodly", "bamboo", "cutting"]);
  });
});

describe("backendFor", () => {
  it("fits 240 bytes, new words first, old words last", () => {
    const b = backendFor(L, ["charcuterie", "gift"], ["stocking stuffer"]);
    expect(b.startsWith("charcuterie gift stocking stuffer")).toBe(true);
    expect(b).toMatch(/chopping/);
    const long = backendFor(L, Array.from({ length: 80 }, (_, i) => `word${i}`), []);
    expect(new TextEncoder().encode(long).length).toBeLessThanOrEqual(240);
  });
});

describe("applyPlan", () => {
  it("re-orders, puts the new bullet in the weakest slot and merges the writer's terms", () => {
    const plan = planListing({ listing: L, sqp: SQP, market: "US", now: NOW })!;
    const d = applyPlan(L, plan, { bullet: "A GIFT THEY'LL USE: Three boards in a gift-ready box for anyone who cooks.", searchTerms: "present housewarming bamboo" });
    expect(d.bullets).toHaveLength(5);
    expect(d.bullets[d.newBullet!]).toMatch(/^A GIFT/);
    expect(d.keywords).toMatch(/housewarming/);
    expect(d.keywords.split(" ")).not.toContain("bamboo");
    // without the writer: same bullets (re-ordered), plan backend
    const d2 = applyPlan(L, plan);
    expect([...d2.bullets].sort()).toEqual([...L.bullets].sort());
    expect(d2.keywords).toBe(plan.backend);
  });
});

describe("wordDiff", () => {
  it("marks added, removed and locked words", () => {
    const d = wordDiff("Bamboo board for meat", "Bamboo board for meat and cheese", ["bamboo"]);
    expect(d.filter((t) => t.kind === "add").map((t) => t.text)).toEqual(["and", "cheese"]);
    expect(d[0]).toEqual({ text: "Bamboo", kind: "same", locked: true });
    const d2 = wordDiff("one two three", "one three");
    expect(d2.filter((t) => t.kind === "del").map((t) => t.text)).toEqual(["two"]);
  });
});

describe("listingResult", () => {
  const before = weeks("2026-11-23", 4).map((w) => wk("bamboo cutting board", w, 3000, { ac: 40, ap: 6 }));
  it("waits 14 days", () => {
    expect(listingResult(before, "2026-12-01", new Date("2026-12-08")).verdict).toBe("not_enough_data");
  });
  it("worse when purchase share falls (Undo suggestion)", () => {
    const after = weeks("2026-12-08", 2).map((w) => wk("bamboo cutting board", w, 3000, { ac: 30, ap: 2 }));
    const r = listingResult([...before, ...after], "2026-12-01", new Date("2026-12-16"));
    expect(r.verdict).toBe("worse");
    expect(r.days).toBe(14);
    expect(r.line).toMatch(/Undo|old text/);
  });
  it("better when purchase share rises; 28 days once that much has passed", () => {
    const after = weeks("2026-12-22", 4).map((w) => wk("bamboo cutting board", w, 3000, { ac: 50, ap: 10 }));
    const r = listingResult([...before, ...after], "2026-12-01", new Date("2027-01-02"));
    expect(r.verdict).toBe("better");
    expect(r.days).toBe(28);
  });
  it("same within the noise band", () => {
    const after = weeks("2026-12-08", 2).map((w) => wk("bamboo cutting board", w, 3000, { ac: 40, ap: 6 }));
    expect(listingResult([...before, ...after], "2026-12-01", new Date("2026-12-16")).verdict).toBe("same");
  });
});

describe("calendar", () => {
  it("12 months with the marketplace's events", () => {
    const s = yearStrip("US", NOW);
    expect(s).toHaveLength(12);
    expect(s[0].month).toBe("2026-12");
    expect(s[0].events.map((e) => e.id)).toContain("christmas");
    expect(s.some((m) => m.events.some((e) => e.id === "primeday"))).toBe(true);
  });
  it("next moment skips fees and returns", () => {
    expect(nextMoment("US", new Date("2026-12-02"))?.id).toBe("christmas");
  });
  it("a new plan is due each month and when a season's 3-week window opens", () => {
    expect(planDue(undefined, "US", NOW)).toBe(true);
    expect(planDue({ month: "2026-11", at: "2026-11-01T00:00:00Z" }, "US", NOW)).toBe(true);
    // Dec 1 plan, Dec 5: Christmas is 20 days out and its window opened Dec 4 → re-plan.
    expect(planDue({ month: "2026-12", at: "2026-12-01T00:00:00Z" }, "US", new Date("2026-12-05T00:00:00Z"))).toBe(true);
    // planned after the window opened → not again
    expect(planDue({ month: "2026-12", at: "2026-12-04T12:00:00Z" }, "US", new Date("2026-12-05T00:00:00Z"))).toBe(false);
  });
});

describe("own events, US holidays and searches from other tools (Dec 21)", () => {
  it("US holidays are on the amazon.com calendar only, on the right dates", () => {
    const us = usHolidays(2027);
    expect(us.find((e) => e.id === "memorial")?.start).toBe("2027-05-31");
    expect(us.find((e) => e.id === "labor")?.start).toBe("2027-09-06");
    expect(us.find((e) => e.id === "thanksgiving")?.start).toBe("2027-11-25");
    expect(us.find((e) => e.id === "july4")?.start).toBe("2027-07-04");
    const strip = yearStrip("US", NOW).flatMap((m) => m.events.map((e) => e.id));
    expect(strip).toContain("july4");
    expect(yearStrip("UK", NOW).flatMap((m) => m.events.map((e) => e.id))).not.toContain("july4");
    // 4th of July is the next moment in mid-June, but its words only go in when shoppers search them.
    expect(nextMoment("US", new Date("2027-06-25"))?.id).toBe("july4");
  });

  it("a seller's own event leads when it comes first, with their words, for that product only", () => {
    const own = [{ id: "e1", name: "Woodly anniversary sale", date: "12-10", sku: "BB-01", words: ["anniversary sale"] }];
    const p = planListing({ listing: L, sqp: SQP, market: "US", now: NOW, own })!;
    expect(p.moment?.kind).toBe("own");
    expect(p.moment?.name).toBe("Woodly anniversary sale");
    expect(p.backend).toContain("anniversary sale");
    expect(p.data.own).toBe(true);
    const other = planListing({ listing: { ...L, sku: "OTHER" }, sqp: SQP, market: "US", now: NOW, own })!;
    expect(other.moment?.kind).not.toBe("own");
    expect(ownMoment(own, "BB-01", NOW)?.daysToStart).toBe(8);
    expect(ownMoment([{ ...own[0], date: "11-01" }], "BB-01", NOW)?.start).toBeUndefined(); // next year's is past the 60-day horizon
    const strip = yearStrip("US", NOW, own);
    expect(strip[0].events.some((e) => e.kind === "own" && e.sku === "BB-01")).toBe(true);
  });

  it("an own event inside the 3-week window makes a new plan due", () => {
    // amazon.ae has no Amazon event in the next 3 weeks after Dec 20, so only the seller's own event makes it due.
    const own = [{ id: "e2", name: "Launch", date: "12-28", words: ["launch"] }];
    expect(planDue({ month: "2026-12", at: "2026-12-06T00:00:00Z" }, "AE", new Date("2026-12-20T00:00:00Z"), { events: own, sku: "BB-01" })).toBe(true);
    expect(planDue({ month: "2026-12", at: "2026-12-06T00:00:00Z" }, "AE", new Date("2026-12-20T00:00:00Z"))).toBe(false);
  });

  it("searches from another tool are used next to SQP, labelled, and alone they still make a plan", () => {
    const tools = [{ search: "Cutting Board for Meat", tool: "RankTool" }, { search: "bamboo cutting board", tool: "RankTool" }];
    const p = planListing({ listing: L, sqp: SQP, market: "US", now: NOW, tools })!;
    const t = p.searches.find((s) => s.source === "tool");
    expect(t?.search).toBe("cutting board for meat");
    expect(t?.tool).toBe("RankTool");
    expect(p.searches.filter((s) => s.search === "bamboo cutting board")).toHaveLength(1); // SQP row wins, no duplicate
    expect(p.data.tools).toBe(true);
    const alone = planListing({ listing: L, sqp: [], market: "US", now: NOW, tools: [{ search: "cutting board for meat", tool: "RankTool" }] });
    expect(alone?.searches[0].source).toBe("tool");
  });

  it("cleanOwnEvent checks the date, the product and the words", () => {
    expect(cleanOwnEvent({ name: "  Spring   launch ", month: 3, day: 20, words: "Spring Workout, gift!!, ,spring workout" }, ["BB-01"], "x")).toEqual({ id: "x", name: "Spring launch", date: "03-20", words: ["spring workout", "gift"] });
    expect(cleanOwnEvent({ name: "Leap", month: 2, day: 29 }, [], "x")).toMatchObject({ date: "02-29" });
    expect(cleanOwnEvent({ name: "Bad", month: 4, day: 31 }, [], "x")).toEqual({ error: "Pick a real month and day." });
    expect(cleanOwnEvent({ name: "", month: 1, day: 1 }, [], "x")).toEqual({ error: "Give the event a name." });
    expect(cleanOwnEvent({ name: "X", month: 1, day: 1, sku: "NOPE" }, ["BB-01"], "x")).toEqual({ error: "That product isn't on this account." });
    expect(cleanOwnEvent({ name: "Teacher week", month: 5, day: 4 }, [], "x")).toMatchObject({ words: ["teacher", "week"] });
  });
});

describe("bullet order note", () => {
  it("names the bullet that actually moves to the top", () => {
    const l: CalListing = { sku: "S", asin: "B0X", title: "Woodly Board Set", bullets: ["EASY CARE: wipe clean.", "THREE SIZES: small, medium and large cutting boards.", "KIND TO KNIVES: bamboo keeps knives sharp."], keywords: "" };
    const w = (search: string, week: string, volume: number): SqpWeek => ({ search, asin: "B0X", week, volume, ai: 100, ac: 10, ap: 1, ti: 1000, tc: 200, tp: 20 });
    const p = planListing({ listing: l, sqp: [w("large cutting boards", "2026-11-30", 3000), w("large cutting boards", "2026-10-26", 3000)], market: "US", now: new Date("2026-12-02T10:00:00Z") })!;
    const note = p.changes.find((c) => c.kind === "bullet_order")!;
    expect(note.why).toMatch(/^Puts "THREE SIZES" first/);
    expect(note.why).toMatch(/large cutting boards/);
  });
});

describe("Habit Nest December plan fixes (Dec 21, night)", () => {
  it("skips a gifting moment under 5 days away and plans New Year resolutions when shoppers search it", () => {
    const m = nextMoment("US", new Date("2026-12-21T12:00:00Z"), ["new year resolution gifts", "workout journal"]);
    expect(m?.id).toBe("resolutions");
    expect(m?.daysToStart).toBe(11);
    expect(m?.evidence[0]).toBe("new year resolution gifts");
  });
  it("without resolution searches, the moment after Christmas is not New Year resolutions", () => {
    expect(nextMoment("US", new Date("2026-12-21T12:00:00Z"), ["workout journal"])?.id).not.toBe("resolutions");
  });
  it("never proposes shopping words or words from searches the product isn't part of", () => {
    const have = new Set(["workout", "journal", "fitness", "dumbbell"]);
    expect(relevantMissing("best sellers in fitness", have, 0, 0)).toEqual([]);
    expect(relevantMissing("xbx booklet", have, 0, 0)).toEqual([]);
    expect(relevantMissing("habitnest workout journal", have, 0.28, 0.35)).toEqual(["habitnest"]);
    expect(relevantMissing("dumbbell workout tracker", have, 0, 0)).toEqual(["tracker"]);
  });
});
