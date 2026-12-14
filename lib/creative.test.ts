import { describe, expect, it } from "vitest";
import { cleanConcepts, planInput, imageSlotBody, promptProblems } from "./creative";
import { keywordPlan, listingImages, parseListing } from "./listings";
import { productsByAdGroup, termsForProduct } from "./term-products";
import { termSnapshot } from "./rules/terms";
import { parseStatus } from "./higgsfield";
import { actionByType, availableFor, catalogueText, DOE_ACTIONS, itemCount } from "./doe-actions";
import { dryRunText, planFresh, resultText, type ActionPlan } from "./action-agent";

describe("image studio", () => {
  it("blocks what Amazon doesn't allow in images", () => {
    expect(promptProblems("Product on a kitchen counter with an Amazon's Choice badge in the corner")).toMatch(/amazon's choice/i);
    expect(promptProblems("Show the price $19.99 in big letters next to the product on white")).toMatch(/not allow|doesn't allow/);
    expect(promptProblems("Journal open on a wooden desk in morning light, coffee cup, soft shadows")).toBeNull();
  });

  it("cleans the model's plan: listing images are square slots 2–8, bad words stripped", () => {
    const c = cleanConcepts([
      { slot: "1", title: "Hero", why: "Shows it in use", prompt: "The notebook on a desk, best seller ribbon, morning light, clean scandinavian room", negative: "blur", aspect: "16:9", headline: "", body: "", section: "" },
      { slot: "x", title: "Too short", why: "", prompt: "tiny", negative: "", aspect: "1:1", headline: "", body: "", section: "" },
    ], "listing");
    expect(c).toHaveLength(1);
    expect(c[0].slot).toBe("2");
    expect(c[0].aspect).toBe("1:1");
    expect(c[0].prompt).not.toMatch(/best seller/i);
    expect(c[0].negative).toMatch(/altered product/);
  });

  it("A+ plans are one full page: banner 16:9 + 3 features + 4 steps + 2 side images, no text in the image, words in A+ fields", () => {
    const mk = (slot: string, aspect = "3:2") => ({ slot, title: slot, why: "w", prompt: "The journal on a gym bench, chalk dust, soft side light, dark background", negative: "blur", aspect, headline: `${slot} headline`, body: `${slot} body`, section: slot === "feature1" ? "Built for real lifters" : slot === "step1" ? "How it works" : "" });
    const c = cleanConcepts([mk("story2"), mk("step3"), mk("story"), mk("feature2"), mk("banner", "21:9"), mk("step1"), mk("feature1"), mk("step4"), mk("feature3"), mk("feature3"), mk("step2")], "aplus");
    expect(c.map((x) => `${x.slot}:${x.aspect}`)).toEqual(["banner:16:9", "feature1:1:1", "feature2:1:1", "feature3:1:1", "step1:1:1", "step2:1:1", "step3:1:1", "step4:1:1", "story:1:1", "story2:1:1"]);
    expect(c[0].prompt).toMatch(/No text/);
    expect(c[0].negative).toMatch(/any text/);
    expect(c[1]).toMatchObject({ headline: "feature1 headline", section: "Built for real lifters" });
    expect(c[4]).toMatchObject({ section: "How it works" });
    expect(c[5].section).toBeUndefined();
  });

  it("the plan input carries the seller's brand page and says the listing's facts win", () => {
    const site = { url: "https://brand.example/p", title: "Brand", sections: ["Hero | 12 workouts"], images: [{ url: "https://cdn.example/a.jpg", alt: "journal on a bench" }] };
    const t = planInput({ title: "Gym Journal", bullets: ["65 workouts"], description: "" }, [], "aplus", "make it like https://brand.example/p", site);
    expect(t).toContain("Brand page the seller wants matched: https://brand.example/p");
    expect(t).toContain("1. Hero | 12 workouts");
    expect(t).toContain("journal on a bench");
    expect(t).toContain("photos attached");
  });

  it("puts an image into Amazon's other_product_image_locator slot", () => {
    const b = imageSlotBody("SKU1", "NOTEBOOK", "US", 3, "https://cdn.example.com/a.png");
    expect(b.type).toBe("AMAZON_LISTINGS_DETAILS_UPDATE");
    const ch = (b.details.changes[0] as { change: { parameterName: string; value: { media_location: string; marketplace_id: string }[] } }).change;
    expect(ch.parameterName).toBe("other_product_image_locator_2");
    expect(ch.value[0]).toEqual({ media_location: "https://cdn.example.com/a.png", marketplace_id: "ATVPDKIKX0DER" });
    expect((imageSlotBody("S", "T", "US", 99, "https://x/y.png").details.changes[0] as { change: { parameterName: string } }).change.parameterName).toBe("other_product_image_locator_7");
  });

  it("reads Higgsfield statuses and finds Amazon image URLs in a listing", () => {
    expect(parseStatus({ status: "completed", request_id: "r1", images: [{ url: "https://cdn.x/1.png" }, { url: "nope" }] })).toEqual({ requestId: "r1", status: "completed", images: ["https://cdn.x/1.png"] });
    expect(parseStatus({ status: "nsfw", request_id: "r2" }).error).toMatch(/safety filter/);
    expect(listingImages({ summaries: [{ mainImage: { link: "https://m.media-amazon.com/images/I/abc.jpg" } }], other: "https://evil.com/x.jpg" })).toEqual(["https://m.media-amazon.com/images/I/abc.jpg"]);
  });
});

describe("actions catalogue", () => {
  it("covers every DataDoe area with a field for each type", () => {
    expect(DOE_ACTIONS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(DOE_ACTIONS.map((a) => a.type)).size).toBe(DOE_ACTIONS.length);
    for (const t of ["AMAZON_ADS_TARGETS_UPDATE", "AMAZON_LISTINGS_PRICING_UPDATE", "AMAZON_APLUS_CONTENT_PUBLISH", "AMAZON_ORDERS_SOLICITATION_FEEDBACK_SEND", "AMAZON_FBA_REMOVAL_ORDERS_ADD", "AMAZON_MCF_ORDERS_ADD"]) expect(actionByType(t), t).toBeTruthy();
    expect(actionByType("AMAZON_ADS_TARGETS_UPDATE")!.key).toBe("targets");
    expect(actionByType("AMAZON_ORDERS_CANCEL")!.risk).toBe("high");
    expect(actionByType("AMAZON_LISTINGS_FIND")!.mode).toBe("R");
  });

  it("keeps vendor-only types away from seller accounts", () => {
    const v = actionByType("AMAZON_VENDOR_PURCHASE_ORDERS_ACKNOWLEDGE")!;
    expect(availableFor(v, "SELLER")).toBe(false);
    expect(catalogueText("SELLER")).not.toMatch(/VENDOR_PURCHASE/);
    expect(itemCount("AMAZON_ADS_TARGETS_UPDATE", { targets: [{}, {}, {}] })).toBe(3);
  });

  it("plan helpers: dry-run text, 30-minute expiry, result text", () => {
    expect(dryRunText({ ok: true, status: "VALIDATED" })).toBe("VALIDATED");
    expect(dryRunText({ ok: false, error: "details.targets: must be an array." })).toMatch(/^NOT VALID/);
    const p = { status: "planned", at: new Date(Date.now() - 31 * 60_000).toISOString() } as ActionPlan;
    expect(planFresh(p)).toBe(false);
    expect(planFresh({ ...p, at: new Date().toISOString() })).toBe(true);
    expect(resultText({ status: "COMPLETED" })).toMatch(/Done/);
    expect(resultText({ status: "FAILED", error: { m: "x" } })).toMatch(/Amazon said no/);
  });
});

describe("listing keywords", () => {
  const raw = { result: [{ sku: "GB-1", asin: "B0TEST0001", attributes: { brand: [{ value: "Acme Home" }] }, content: { itemName: "The Weightlifting Transformation Gym Buddy Journal by Acme Home", genericKeyword: "workout log book, fitness planner", bulletPoints: ["12-week workout journal"] } }] };
  it("reads the title from Amazon's itemName and the brand from attributes", () => {
    const l = parseListing(raw, "GB-1")!;
    expect(l.title).toMatch(/^The Weightlifting/);
    expect(l.brand).toBe("Acme Home");
    expect(l.bullets).toHaveLength(1);
  });
  it("ties searches to a product only through ad groups that advertise just that product", () => {
    const row = (t: string, g: string, o: number) => ({ date: "2026-11-01", campaign: "C", adGroup: g, targeting: "x", matchType: "BROAD", searchTerm: t, impressions: 100, clicks: 10, spend: 5, sales: o * 30, orders: o, ids: { adGroupId: g } });
    const terms = termSnapshot([row("weightlifting transformation journal", "g1", 24), row("Finally Become Fit Book", "g2", 19), row("acme home", "g3", 31), row("acme home", "g1", 2)] as never);
    const map = { g1: ["GB-1"], g2: ["FBF-1"], g3: ["GB-1", "FBF-1"] };
    const r = termsForProduct(terms, ["GB-1", "B0TEST0001"], map);
    expect(r.linked).toBe(true);
    expect(r.terms.map((t) => [t.t, t.o])).toEqual([["weightlifting transformation journal", 24], ["acme home", 2]]);
    expect(r.shared).toEqual({ orders: 31, terms: 1 });
    expect(termsForProduct(terms, ["GB-1"], null).linked).toBe(false);
    const l = parseListing(raw, "GB-1")!;
    const p = keywordPlan(l, r.terms);
    expect(p.added).not.toContain("habit");
    expect(p.added).not.toContain("finally");
  });
  it("reads ad groups by ASIN: FBA and FBM SKUs of one book are one product", () => {
    const ad = (g: string, asin: string, sku: string, type = "SPONSORED_PRODUCTS") => ({ ad_group_id: g, ad_campaign_type: type, ad_state: "ENABLED", ad_creative_products: JSON.stringify([{ productId: asin, productIdType: "ASIN" }, { productId: sku, productIdType: "SKU" }]) });
    const m = productsByAdGroup([ad("g1", "0692726713", "Red FBM"), ad("g1", "0692726713", "Sunrise Red"), ad("g2", "0692726713", "Red FBM"), ad("g2", "B0OTHER001", "Blue"), ad("g3", "0692726713", "x", "SPONSORED_BRANDS")]);
    expect(m).toEqual({ g1: ["0692726713"], g2: ["0692726713", "B0OTHER001"] });
  });
});
