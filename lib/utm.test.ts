import { describe, expect, it } from "vitest";
import { campaignTag, emailLink, tagEmailLinks } from "./utm";

describe("email link UTMs (Dec 3 item 26)", () => {
  it("tags rocco.works links with source, medium and campaign", () => {
    const u = new URL(emailLink("https://rocco.works/w/rw_abc", "welcome"));
    expect(u.host).toBe("rocco.works");
    expect(u.pathname).toBe("/w/rw_abc");
    expect(Object.fromEntries(u.searchParams)).toEqual({ utm_source: "email", utm_medium: "email", utm_campaign: "welcome" });
  });
  it("accepts site paths and keeps other params and the hash", () => {
    const u = new URL(emailLink("/free/amazon-seller-wrapped?x=1#top", "magnet_amazon-seller-wrapped", "Result Card"));
    expect(u.searchParams.get("x")).toBe("1");
    expect(u.hash).toBe("#top");
    expect(u.searchParams.get("utm_campaign")).toBe("magnet_amazon_seller_wrapped");
    expect(u.searchParams.get("utm_content")).toBe("result_card");
  });
  it("replaces old utm values instead of doubling them", () => {
    const u = new URL(emailLink("https://rocco.works/pricing?utm_source=x&utm_campaign=old&utm_content=a", "reminder"));
    expect(u.searchParams.getAll("utm_source")).toEqual(["email"]);
    expect(u.searchParams.get("utm_campaign")).toBe("reminder");
    expect(u.searchParams.has("utm_content")).toBe(false);
  });
  it("never tags other sites", () => {
    expect(emailLink("https://sellercentral.amazon.com/x", "reminder")).toBe("https://sellercentral.amazon.com/x");
    expect(emailLink("mailto:human@rocco.works", "reminder")).toBe("mailto:human@rocco.works");
  });
  it("tags every rocco.works link in a body, leaving punctuation and other links", () => {
    const out = tagEmailLinks("Open https://rocco.works/w/rw_1. Or https://example.com/a and https://www.rocco.works/help!", "digest");
    expect(out).toContain("https://rocco.works/w/rw_1?utm_source=email&utm_medium=email&utm_campaign=digest.");
    expect(out).toContain("https://example.com/a ");
    expect(out).toContain("https://www.rocco.works/help?utm_source=email&utm_medium=email&utm_campaign=digest!");
  });
  it("cleans campaign names", () => {
    expect(campaignTag("Magnet: Ad Roast")).toBe("magnet_ad_roast");
    expect(campaignTag("***")).toBe("email");
  });
});
