import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { buildPack, plain } from "./invoice-pack";
import { cleanRead, coverage, invoiceProblems, matchItems, matchLine, newInvoice, packInvoices, type Invoice } from "./invoices";
import { itemsFor } from "./dash-nav";
import { can } from "./tier";

const NOW = new Date("2026-12-08T12:00:00Z");
const products = [
  { asin: "B000000001", sku: "MUG-BLU", title: "Contigo Autoseal West Loop Travel Mug 16 oz Blue", units: 40 },
  { asin: "B000000002", sku: "LEGO-1", title: "LEGO Classic Medium Creative Brick Box 10696", units: 12 },
  { asin: "B000000003", sku: "SOCK", title: "Hanes Men's Crew Socks 6 Pack", units: 0 },
];
const inv = (p: Partial<Invoice>): Invoice => ({ ...newInvoice({ account: "a1", by: "me", file: { path: "w/x.pdf", type: "application/pdf", name: "x.pdf", size: 1 } }, NOW), status: "read", supplier: "Walmart", supplierAddress: "702 SW 8th St, Bentonville AR", buyer: "Acme LLC", buyerAddress: "1 Main St", date: "2026-11-20", orderNo: "1", total: 10, currency: "USD", items: [], ...p });

describe("matching invoice lines", () => {
  it("matches a clear title and refuses weak ones", () => {
    expect(matchLine("Contigo West Loop Autoseal Travel Mug, 16oz, Blue", products)).toBe("B000000001");
    expect(matchLine("LEGO Classic 10696 Medium Brick Box", products)).toBe("B000000002");
    expect(matchLine("Paper towels", products)).toBeNull();
  });
  it("keeps lines the seller matched by hand", () => {
    const out = matchItems([{ title: "Contigo travel mug autoseal", qty: 2, unitPrice: 0, upc: "", asin: "B000000009", matchedBy: "you" }, { title: "Contigo Autoseal West Loop Mug Blue", qty: 3, unitPrice: 0, upc: "", asin: null }], products);
    expect(out[0].asin).toBe("B000000009");
    expect(out[1]).toMatchObject({ asin: "B000000001", matchedBy: "auto" });
  });
});

describe("coverage", () => {
  it("flags no-invoice, short and covered; ignores old invoices", () => {
    const list = [
      inv({ items: [{ title: "mug", qty: 30, unitPrice: 5, upc: "", asin: "B000000001" }] }),
      inv({ date: "2025-10-01", items: [{ title: "mug", qty: 100, unitPrice: 5, upc: "", asin: "B000000001" }] }),
      inv({ items: [{ title: "lego", qty: 12, unitPrice: 20, upc: "", asin: "B000000002" }, { title: "lego", qty: 2, unitPrice: 20, upc: "", asin: "B000000002" }] }),
    ];
    const c = coverage(list, products, NOW);
    expect(c.map((x) => [x.asin, x.status, x.gap, x.invoices])).toEqual([["B000000001", "short", 10, 1], ["B000000002", "covered", 0, 1]]);
    expect(coverage([], products, NOW).map((x) => x.status)).toEqual(["none", "none"]);
    expect(packInvoices(list, "B000000001", NOW)).toHaveLength(1);
  });
});

describe("invoice checks", () => {
  it("names what Amazon will miss", () => {
    expect(invoiceProblems(inv({ items: [{ title: "m", qty: 1, unitPrice: 0, upc: "", asin: "B000000001" }] }), NOW)).toEqual([]);
    const p = invoiceProblems(inv({ supplierAddress: "", buyer: "", date: "2025-01-01", items: [{ title: "m", qty: 1, unitPrice: 0, upc: "", asin: null }] }), NOW);
    expect(p.join(" ")).toMatch(/supplier address/);
    expect(p.join(" ")).toMatch(/buyer name/);
    expect(p.join(" ")).toMatch(/365 days/);
    expect(p.join(" ")).toMatch(/matched/);
  });
  it("cleans what the model returned", () => {
    const r = cleanRead({ isPurchaseDocument: true, readable: true, supplier: " Target <b> ", supplierAddress: "", buyer: "A", buyerAddress: "", date: "12/01/2026", orderNo: "9", total: -1, currency: "usd", items: [{ title: "Shipping", qty: 0, unitPrice: 5, upc: "" }, { title: "Mug", qty: 2.4, unitPrice: 3, upc: "0-12345-67890-5" }] });
    expect(r).toMatchObject({ supplier: "Target b", date: "", total: 0, currency: "USD", problem: null });
    expect(r.items).toEqual([{ title: "Mug", qty: 2, unitPrice: 3, upc: "012345678905", asin: null }]);
    expect(cleanRead({ ...({} as never), isPurchaseDocument: false, readable: true, supplier: "", supplierAddress: "", buyer: "", buyerAddress: "", date: "", orderNo: "", total: 0, currency: "", items: [] }).problem).toMatch(/doesn't look like/);
  });
});

describe("pack", () => {
  it("puts a cover page and every original into one PDF", async () => {
    const src = await PDFDocument.create(); src.addPage(); src.addPage();
    const pdfBytes = await src.save();
    // 1×1 PNG
    const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
    const a = inv({ file: { path: "p1", type: "application/pdf", name: "a.pdf", size: 1 }, items: [{ title: "Mug – blue “16oz”", qty: 3, unitPrice: 0, upc: "", asin: "B000000001" }] });
    const b = inv({ file: { path: "p2", type: "image/png", name: "b.png", size: 1 }, items: [{ title: "Mug", qty: 2, unitPrice: 0, upc: "", asin: "B000000001" }] });
    const c = inv({ file: { path: "p3", type: "application/pdf", name: "c.pdf", size: 1 }, items: [{ title: "Mug", qty: 2, unitPrice: 0, upc: "", asin: "B000000001" }] });
    const files = new Map([["p1", { bytes: pdfBytes, type: "application/pdf" }], ["p2", { bytes: png, type: "image/png" }], ["p3", { bytes: new Uint8Array([1, 2, 3]), type: "application/pdf" }]]);
    const out = await buildPack({ asin: "B000000001", title: "Mug ✓", invoices: [a, b, c], files });
    const doc = await PDFDocument.load(out.pdf);
    expect(doc.getPageCount()).toBe(1 + 2 + 1);
    expect(out.added).toBe(2);
    expect(out.skipped).toEqual([{ name: "c.pdf", why: expect.stringMatching(/couldn't be added/) }]);
    expect(plain("Mug – “x” ✓")).toBe('Mug - "x" ');
  });
});

describe("plans and nav", () => {
  it("every plan gets the vault; resellers see it in the main nav", () => {
    for (const tier of ["full", "reseller", "agency"] as const) expect(can({ tier } as never, "invoices")).toBe(true);
    expect(itemsFor("reseller", false, false).find((i) => i.path === "/invoices")?.main).toBe(true);
    expect(itemsFor("full", false, false).find((i) => i.path === "/invoices")?.main).toBe(false);
  });
});
