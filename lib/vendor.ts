/**
 * Vendor Central (1P) views from DataDoe's vendor tables (columns checked against DataDoe's data scheme, Dec 7):
 *  - amazon_vendor_purchase_orders_status: per PO line, ordered / accepted / rejected / received quantities
 *  - amazon_remittance_items: payments and deductions (no chargeback reason code, dispute status or PO link: DataDoe
 *    doesn't carry them, so Rocco lists deductions and suggests how to dispute, it can't file a dispute)
 *  - amazon_vendor_listings: catalog content and issues → retail readiness checklist
 * Pure functions: rows in, views out.
 */
export const PO_STATUS_COLS = ["purchase_order_number", "item_sequence_number", "purchase_order_status", "purchase_order_date", "asin", "ordered_quantity", "accepted_quantity", "rejected_quantity", "received_quantity", "receive_status", "confirmation_status", "net_cost_amount", "net_cost_currency", "last_receive_date"] as const;
export const REMIT_COLS = ["date", "unique_payment_id", "invoice_number", "invoice_issue_date", "invoice_type", "description", "invoice_amount", "net_amount_paid", "amount_paid", "currency", "terms_discount_taken", "withholding_amount"] as const;
export const VENDOR_LISTING_COLS = ["sku", "child_asin", "item_name", "brand", "product_description", "generic_keyword", "bullet_point_1", "bullet_point_2", "bullet_point_3", "bullet_point_4", "bullet_point_5", "main_image_url", "listing_is_buyable", "listing_is_discoverable", "listing_is_suppressed", "issues_error_count", "issues_warning_count", "list_price_value", "vendor_cost_price_value"] as const;

type Row = Record<string, unknown>;
const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(x) ? x : 0; };
const yes = (v: unknown) => v === true || /^(true|1|yes)$/i.test(String(v ?? ""));
const s = (v: unknown) => String(v ?? "").trim();

export interface PoView {
  open: number; closed: number; lines: number;
  ordered: number; accepted: number; received: number;
  /** accepted ÷ ordered (units), the confirmation rate Amazon watches */
  confirmRate: number | null;
  /** received ÷ accepted on closed lines: below 1 = shortages Amazon can charge back */
  fillRate: number | null;
  shortages: { po: string; asin: string; accepted: number; received: number; value: number }[];
  value: number; currency?: string;
}

export function poView(rows: Row[]): PoView {
  const pos = new Map<string, boolean>();
  let ordered = 0, accepted = 0, received = 0, acceptedClosed = 0, value = 0, currency: string | undefined;
  const shortages: PoView["shortages"] = [];
  for (const r of rows) {
    const po = s(r.purchase_order_number);
    if (!po) continue;
    const closed = /closed/i.test(s(r.purchase_order_status));
    pos.set(po, (pos.get(po) ?? true) && closed);
    const o = n(r.ordered_quantity), a = n(r.accepted_quantity), rc = n(r.received_quantity);
    ordered += o; accepted += a; received += rc; value += a * n(r.net_cost_amount);
    currency ??= s(r.net_cost_currency) || undefined;
    if (closed) {
      acceptedClosed += a;
      if (a > rc) shortages.push({ po, asin: s(r.asin), accepted: a, received: rc, value: Math.round((a - rc) * n(r.net_cost_amount) * 100) / 100 });
    }
  }
  const closedCount = [...pos.values()].filter(Boolean).length;
  const receivedClosed = rows.filter((r) => /closed/i.test(s(r.purchase_order_status))).reduce((t, r) => t + n(r.received_quantity), 0);
  return {
    open: pos.size - closedCount, closed: closedCount, lines: rows.length, ordered, accepted, received,
    confirmRate: ordered > 0 ? accepted / ordered : null, fillRate: acceptedClosed > 0 ? receivedClosed / acceptedClosed : null,
    shortages: shortages.sort((x, y) => y.value - x.value).slice(0, 50), value: Math.round(value), currency,
  };
}

export interface Deduction { date: string; invoice: string; type: string; description: string; amount: number; currency?: string; suggestion: string }

/** What a deduction most likely is, from its description, and how to dispute it in Vendor Central. */
function suggest(desc: string, type: string): string {
  const d = `${desc} ${type}`.toLowerCase();
  if (/short|shortage/.test(d)) return "Shortage claim: in Vendor Central → Payments → Invoices, open the invoice and dispute with proof of delivery (carrier POD, BOL) for the PO.";
  if (/price|cost|ppv/.test(d)) return "Price discrepancy: dispute with the PO's confirmed cost and your invoice; check the cost in Vendor Central matches the PO.";
  if (/coop|co-op|marketing|mdf|allowance/.test(d)) return "Co-op / allowance: check it against your signed agreement (Vendor Central → Payments → Co-op agreements) before disputing.";
  if (/damage|defect|return|rtv/.test(d)) return "Damage or return allowance: compare with your terms; dispute RTV deductions with the return authorisation.";
  if (/chargeback|compliance|asn|label|prep|carton/.test(d)) return "Operational chargeback: Vendor Central → Operational Performance → Chargebacks shows the issue; dispute within 30 days with ASN / label proof.";
  return "No reason given in the payment data: open the invoice in Vendor Central → Payments to see Amazon's backup, then dispute there if it's wrong.";
}

export function deductions(rows: Row[]): { items: Deduction[]; total: number } {
  const items: Deduction[] = [];
  for (const r of rows) {
    const amount = n(r.invoice_amount) || n(r.amount_paid);
    const type = s(r.invoice_type), desc = s(r.description);
    const isDeduction = amount < 0 || /deduct|chargeback|debit|shortage|allowance|co-?op/i.test(`${type} ${desc}`) || n(r.withholding_amount) > 0;
    if (!isDeduction) continue;
    items.push({ date: s(r.invoice_issue_date || r.date), invoice: s(r.invoice_number), type, description: desc, amount: -Math.abs(amount || n(r.withholding_amount)), currency: s(r.currency) || undefined, suggestion: suggest(desc, type) });
  }
  items.sort((a, b) => a.amount - b.amount);
  return { items: items.slice(0, 100), total: Math.round(items.reduce((t, x) => t + x.amount, 0) * 100) / 100 };
}

export interface ReadinessItem { asin: string; title: string; score: number; missing: string[] }

/** Retail readiness per ASIN: buyable, discoverable, not suppressed, no errors, 5 bullets, description, image, title length. */
export function readiness(rows: Row[]): { items: ReadinessItem[]; ready: number; total: number } {
  const items = rows.map((r): ReadinessItem => {
    const missing: string[] = [];
    if (!yes(r.listing_is_buyable)) missing.push("not buyable");
    if (!yes(r.listing_is_discoverable)) missing.push("not discoverable in search");
    if (yes(r.listing_is_suppressed)) missing.push("suppressed");
    if (n(r.issues_error_count) > 0) missing.push(`${n(r.issues_error_count)} listing error${n(r.issues_error_count) === 1 ? "" : "s"}`);
    const bullets = [1, 2, 3, 4, 5].filter((i) => s(r[`bullet_point_${i}`]).length >= 10).length;
    if (bullets < 5) missing.push(`${bullets}/5 bullet points`);
    if (s(r.product_description).length < 100) missing.push("short or no description");
    if (!s(r.main_image_url)) missing.push("no main image");
    const t = s(r.item_name);
    if (t.length < 40) missing.push("title under 40 characters");
    if (t.length > 200) missing.push("title over 200 characters");
    if (!s(r.generic_keyword)) missing.push("no backend search terms");
    return { asin: s(r.child_asin) || s(r.sku), title: t.slice(0, 90), score: Math.max(0, 100 - missing.length * 12), missing };
  }).sort((a, b) => a.score - b.score);
  return { items, ready: items.filter((i) => !i.missing.length).length, total: items.length };
}
