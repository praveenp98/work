import { describe, expect, it } from "vitest";
import { PLAN } from "../pricing";
import { AGENCY } from "../tier";
import { MAKEOVER, FREE_PREVIEWS } from "../makeover";
import { GUARANTEE_DAYS } from "../guarantee";
import { PARTNER_SHARE } from "../partners";
import {
  BUILT_IN_SUPPRESSION, FACTS, dedupe, firstLine, leadKey, mergeSuppression, pickOffer, rank, recency, roleFit, score,
  sequence, smartleadRow, suppressedBy, toHtml, type Lead,
} from "./engine";

const TODAY = "2026-12-16";
const lead = (over: Partial<Lead> = {}): Lead => ({
  firstName: "Ana", lastName: "Example", title: "Co-Founder & CEO", company: "Acme Kitchen", domain: "acmekitchen.com",
  email: "ana@acmekitchen.com", emailVerified: true, country: "US", orgType: "brand",
  evidence: [{ kind: "hiring", at: "2026-11-20", detail: "Amazon PPC Specialist", source: "hiring_leads", facts: { jobTitle: "Amazon PPC Specialist" } }],
  ...over,
});

describe("facts the copy states match the product", () => {
  it("prices, guarantee, previews, agency band, partner share", () => {
    expect(FACTS.hireMonthlyUsd * 100).toBe(PLAN.monthlyCents);
    expect(FACTS.hireAnnualUsd * 100).toBe(PLAN.annualCents);
    expect(FACTS.guaranteeDays).toBe(GUARANTEE_DAYS);
    expect(FACTS.makeoverUsd).toBe(MAKEOVER.priceUsd);
    expect(FACTS.freePreviews).toBe(FREE_PREVIEWS);
    expect(FACTS.agencyMinAccounts).toBe(AGENCY.minSeats);
    expect(FACTS.agencyPerAccountYearlyUsd * 100).toBe(AGENCY.bands[0].perMonthYearlyCents);
    expect(FACTS.agencyPerAccountMonthlyUsd * 100).toBe(AGENCY.bands[0].monthlyCents);
    expect(FACTS.partnerSharePct / 100).toBe(PARTNER_SHARE);
    expect(FACTS.makeoverIncluded).toBe(MAKEOVER.included);
  });
});

describe("dedupe", () => {
  it("merges the same person from two sources and keeps both signals", () => {
    const a = lead({ email: "ANA@AcmeKitchen.com " });
    const b = lead({ email: null, linkedinUrl: "https://linkedin.com/in/AnaExample/", evidence: [{ kind: "engaged", at: "2026-12-10", detail: "Helium 10 post", source: "gojiberry" }] });
    const c = lead({ linkedinUrl: "https://www.linkedin.com/in/anaexample?trk=x" });
    const out = dedupe([a, b, c]);
    expect(out).toHaveLength(1);
    expect(out[0].email).toBe("ana@acmekitchen.com");
    expect(out[0].linkedinUrl).toBe("https://www.linkedin.com/in/anaexample");
    expect(out[0].evidence.map((e) => e.kind).sort()).toEqual(["engaged", "hiring"]);
  });
  it("keeps different people at one company apart", () => {
    expect(dedupe([lead(), lead({ firstName: "Wendy", email: "wendy@acmekitchen.com", linkedinUrl: null })])).toHaveLength(2);
  });
  it("keys fall back from email to LinkedIn to company + name", () => {
    expect(leadKey(lead())).toBe("e:ana@acmekitchen.com");
    expect(leadKey(lead({ email: null, linkedinUrl: "https://www.linkedin.com/in/x" }))).toBe("li:https://www.linkedin.com/in/x");
    expect(leadKey(lead({ email: null }))).toBe("n:acmekitchen.com:ana:example");
  });
});

describe("suppression", () => {
  const supp = mergeSuppression(BUILT_IN_SUPPRESSION, { emails: ["gone@brand.com"], domains: ["https://www.customer.com/x"] });
  it("blocks unsubscribes, customers, competitors and hard rule 1 names", () => {
    expect(suppressedBy(lead({ email: "gone@brand.com" }), supp)).toHaveLength(1);
    expect(suppressedBy(lead({ domain: "customer.com" }), supp)).toHaveLength(1);
    expect(suppressedBy(lead({ email: "x@shop.customer.com", domain: null }), supp)).toHaveLength(1);
    expect(suppressedBy(lead({ domain: "helium10.com", email: "a@helium10.com" }), supp).length).toBeGreaterThan(0);
    expect(suppressedBy(lead({ company: "ShelfPilot", domain: "x.io", email: "a@x.io" }), supp)).toContain("suppressed company name");
    expect(suppressedBy(lead({ company: "My Amazon Guy", domain: "myamazonguy.com", email: "a@myamazonguy.com" }), supp).length).toBe(2);
    expect(suppressedBy(lead(), supp)).toEqual([]);
  });
  it("does not block a company whose name only contains a suppressed word inside another word", () => {
    expect(suppressedBy(lead({ company: "Perpetual Foods", domain: "pf.com", email: "a@pf.com" }), supp)).toEqual([]);
  });
});

describe("scoring", () => {
  it("recency fades", () => {
    expect(recency(3)).toBe(1);
    expect(recency(30)).toBeLessThan(recency(10));
    expect(recency(400)).toBe(0.1);
    expect(recency(null)).toBe(0.5);
  });
  it("founders outrank managers", () => {
    expect(roleFit("Co-Founder & CEO")).toBeGreaterThan(roleFit("Ecommerce Manager"));
    expect(roleFit("Intern")).toBe(0);
    expect(roleFit("Executive Assistant to CEO")).toBe(0);
  });
  it("a fresh hiring signal beats an old one, and stacked signals add", () => {
    const fresh = score(lead({ evidence: [{ kind: "hiring", at: "2026-12-14", detail: "Amazon PPC Manager", source: "x" }] }), TODAY);
    const old = score(lead({ evidence: [{ kind: "hiring", at: "2026-08-01", detail: "Amazon PPC Manager", source: "x" }] }), TODAY);
    const stacked = score(lead({ evidence: [{ kind: "hiring", at: "2026-12-14", detail: "Amazon PPC Manager", source: "x" }, { kind: "shopify_amazon", at: "2026-12-01", detail: "WebBee Amazon MCF", source: "storeradar" }] }), TODAY);
    expect(fresh).toBeGreaterThan(old);
    expect(stacked).toBeGreaterThan(fresh);
    expect(stacked).toBeLessThanOrEqual(100);
  });
  it("enterprises score low", () => {
    expect(score(lead({ employees: 20000 }), TODAY)).toBeLessThan(score(lead(), TODAY) - 20);
  });
});

describe("offer", () => {
  it("matches the signal", () => {
    expect(pickOffer(lead())).toBe("hire");
    expect(pickOffer(lead({ orgType: "agency" }))).toBe("agency");
    expect(pickOffer(lead({ evidence: [{ kind: "hiring", at: TODAY, detail: "Amazon Catalog Specialist: listings and content", source: "x" }] }))).toBe("aplus");
    expect(pickOffer(lead({ evidence: [{ kind: "engaged", at: TODAY, detail: "complained about A+ content", source: "x" }] }))).toBe("aplus");
    expect(pickOffer(lead({ evidence: [{ kind: "engaged", at: TODAY, detail: "ACoS complaint", source: "x" }] }))).toBe("hire");
    expect(pickOffer(lead({ evidence: [{ kind: "shopify_amazon", at: TODAY, detail: "Amazon MCF", source: "storeradar" }] }))).toBe("aplus");
  });
});

describe("first line", () => {
  it("states only the fact we saw", () => {
    expect(firstLine(lead(), TODAY)).toBe("Saw Acme Kitchen is hiring an Amazon PPC Specialist (posted Nov 20).");
    expect(firstLine(lead({ evidence: [{ kind: "shopify_amazon", at: "2026-11-19", detail: "x", source: "storeradar", facts: { app: "WebBee Amazon MCF", addedRecently: "yes" } }] }), TODAY))
      .toBe("Noticed Acme Kitchen added WebBee Amazon MCF to its Shopify store around Nov 19, so Amazon is getting more of your orders.");
    expect(firstLine(lead({ evidence: [{ kind: "hiring", at: null, detail: "Sr. Amazon PPC Manager - Remote", source: "x" }] }), TODAY)).toBe("Saw Acme Kitchen is hiring a Sr. Amazon PPC Manager.");
  });
});

describe("copy", () => {
  const sender = { name: "Veen", postalAddress: "Rocco, 1 Main St, City, ST 00000" };
  for (const offer of ["hire", "aplus", "agency"] as const) {
    it(`${offer}: at most one link with UTM, opt-out, address, no banned names`, () => {
      const steps = sequence(offer, `${offer}_dec17`, sender);
      expect(steps).toHaveLength(4);
      for (const step of steps) {
        const urls = step.body.match(/https?:\/\/\S+/g) ?? [];
        expect(urls.length).toBeLessThanOrEqual(1);
        for (const u of urls) expect(u).toContain("utm_source=coldemail");
        expect(step.body).toContain('Reply "no"');
        expect(step.body).toContain(sender.postalAddress);
        expect(step.body.toLowerCase()).not.toMatch(/shelfpilot|fbamz|fb-amz|guarantee(d)? results|#1|best in/);
        expect(step.subject).not.toMatch(/^(re|fw|fwd):/i);
      }
      // Email 1 offers the free listing by reply and carries no link at all; the follow-ups thread as replies.
      expect(steps[0].body.match(/https?:\/\//g)).toBeNull();
      expect(steps[0].body).toContain("reply with the link");
      expect(steps.slice(1).every((s) => s.subject === "")).toBe(true);
      expect(steps[1].body).toContain("rocco.works/demo?");
    });
  }
  it("flags a missing postal address in the copy itself", () => {
    expect(sequence("hire", "hire_dec17", { name: "Veen", postalAddress: "" })[0].body).toContain("POSTAL ADDRESS NEEDED");
  });
  it("html keeps the text and escapes it", () => {
    expect(toHtml("a <b>\n c\n\nd")).toBe("<p>a &lt;b&gt;<br> c</p><p>d</p>");
  });
});

describe("rank", () => {
  it("puts sendable leads first and says why others are held", () => {
    const out = rank([lead({ email: null }), lead({ firstName: "W", email: "w@acmekitchen.com", linkedinUrl: null }), lead({ firstName: "G", email: "g@shop.co.uk", domain: "shop.co.uk", country: "GB", linkedinUrl: null })], BUILT_IN_SUPPRESSION, TODAY);
    expect(out[0].sendable).toBe(true);
    expect(out.find((l) => l.country === "GB")?.blockedBy).toContain("country GB not emailed yet");
    expect(out.find((l) => !l.email)?.blockedBy).toContain("no email yet");
    expect(smartleadRow(out[0]).custom_fields.first_line).toMatch(/^Saw Acme Kitchen/);
    const other = rank([lead({ email: "ana@othercompany.com" })], BUILT_IN_SUPPRESSION, TODAY)[0];
    expect(other.sendable).toBe(false);
    expect(other.blockedBy.join()).toMatch(/othercompany\.com/);
  });
});
