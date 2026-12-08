import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Invoice } from "./invoices";

/**
 * The ready pack for one ASIN (Invoice vault): a cover page listing every invoice and the units on it for this ASIN,
 * then each original invoice, unchanged (Amazon rejects edited invoices). PDFs are copied page for page; JPG/PNG
 * photos become one page each. The seller uploads the pack in Seller Central themselves.
 */

/** Seller Central steps shown on the page and printed nowhere else (the pack itself goes to Amazon). */
export const SELLER_CENTRAL_STEPS = [
  "In Seller Central, open Performance → Account Health.",
  "Click the policy that names this ASIN (for example Product Authenticity Customer Complaints or Product Condition Customer Complaints).",
  "Find the ASIN in the list and choose Appeal (or Submit a plan of action).",
  "Attach this PDF where Amazon asks for invoices. Add a short note: where you bought the units and that the invoices cover them.",
  "Submit, then check Account Health and your Performance Notifications for Amazon's answer.",
];

/** Amazon's invoice requirements, in plain words, for the page. */
export const AMAZON_INVOICE_RULES = [
  "Dated within the last 365 days.",
  "The supplier's name and address on it.",
  "Your name or business name and address, matching your Seller Central account.",
  "Product names that match the ASIN, with quantities.",
  "Unedited. You may hide prices, nothing else.",
];

/** Helvetica (WinAnsi) can't draw every character: keep the cover page to plain text. */
export const plain = (s: string) => s.normalize("NFKD").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7E]/g, "");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of plain(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) <= width) line = next;
    else { if (line) out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out;
}

export interface PackInput { asin: string; title: string; invoices: Invoice[]; files: Map<string, { bytes: Uint8Array; type: string }>; sellerName?: string; now?: Date }
export interface PackResult { pdf: Uint8Array; added: number; skipped: { name: string; why: string }[] }

export async function buildPack(p: PackInput): Promise<PackResult> {
  const doc = await PDFDocument.create();
  doc.setTitle(plain(`Invoices for ASIN ${p.asin}`));
  doc.setProducer("Rocco");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792, M = 54;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const text = (s: string, f = font, size = 10, color = rgb(0.1, 0.1, 0.12)) => {
    for (const l of wrap(s, f, size, W - 2 * M)) {
      if (y < M + size) { page = doc.addPage([W, H]); y = H - M; }
      page.drawText(l, { x: M, y: y - size, size, font: f, color });
      y -= size * 1.45;
    }
  };
  const gap = (n = 8) => { y -= n; };

  const units = (inv: Invoice) => inv.items.filter((i) => i.asin === p.asin).reduce((s, i) => s + i.qty, 0);
  const total = p.invoices.reduce((s, i) => s + units(i), 0);
  text("Supplier invoices", bold, 18);
  gap(2);
  text(`ASIN ${p.asin}${p.title ? ` - ${p.title}` : ""}`, bold, 11);
  if (p.sellerName) text(`Seller: ${p.sellerName}`);
  text(`${p.invoices.length} invoice${p.invoices.length === 1 ? "" : "s"}, ${total} unit${total === 1 ? "" : "s"} of this product. The original invoices follow this page, unedited.`);
  gap(12);
  text("Invoices in this file", bold, 12);
  gap(2);
  p.invoices.forEach((inv, n) => {
    text(`${n + 1}. ${inv.supplier || "Supplier"}${inv.date ? `, ${inv.date}` : ""}${inv.orderNo ? `, order ${inv.orderNo}` : ""}: ${units(inv)} unit${units(inv) === 1 ? "" : "s"}`, bold, 10);
    for (const i of inv.items.filter((x) => x.asin === p.asin)) text(`   ${i.qty} x ${i.title}`, font, 9, rgb(0.3, 0.3, 0.34));
    gap(3);
  });

  let added = 0;
  const skipped: PackResult["skipped"] = [];
  for (const inv of p.invoices) {
    const f = p.files.get(inv.file.path);
    if (!f) { skipped.push({ name: inv.file.name, why: "The file is missing." }); continue; }
    try {
      if (inv.file.type === "application/pdf") {
        const src = await PDFDocument.load(f.bytes, { ignoreEncryption: true });
        const pages = await doc.copyPages(src, src.getPageIndices());
        pages.forEach((pg) => doc.addPage(pg));
      } else {
        const img = inv.file.type === "image/png" ? await doc.embedPng(f.bytes) : await doc.embedJpg(f.bytes);
        const scale = Math.min((W - 2 * 36) / img.width, (H - 2 * 36) / img.height, 1);
        const pg = doc.addPage([W, H]);
        pg.drawImage(img, { x: (W - img.width * scale) / 2, y: (H - img.height * scale) / 2, width: img.width * scale, height: img.height * scale });
      }
      added++;
    } catch {
      skipped.push({ name: inv.file.name, why: "This file couldn't be added (it may be password-protected). Attach it separately." });
    }
  }
  return { pdf: await doc.save(), added, skipped };
}
