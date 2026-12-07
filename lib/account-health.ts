/**
 * Account health from DataDoe's amazon_seller_performance table (Seller Central's Account Health page, one row per
 * marketplace per day). Pure: rows in, alerts out. New alerts (not in the last check) are texted to the team.
 * The table has to be switched on in DataDoe for the account (Settings → Data sources); Rocco says so when it's off.
 */
export const HEALTH_COLS = [
  "date", "seller_account_status", "seller_account_health_rating_6m_status", "seller_account_health_rating_6m_score",
  "seller_order_defect_rate_fba_60d_value", "seller_order_defect_rate_fbm_60d_value", "seller_late_shipping_rate_30d_value",
  "seller_pre_fulfillment_cancellation_rate_7d_value", "seller_valid_tracking_rate_30d_value",
  "seller_received_intellectual_property_complaints_6m_count", "seller_suspected_intellectual_property_policy_violations_6m_count",
  "seller_product_authenticity_customer_complaints_6m_count", "seller_product_safety_customer_complaints_6m_count",
  "seller_listing_policy_violations_6m_count", "seller_restricted_product_policy_violations_6m_count",
  "seller_food_and_product_safety_issues_6m_count", "seller_customer_product_reviews_policy_violations_6m_count",
  "seller_other_policy_violations_6m_count", "seller_policy_violations_6m_warning_count",
] as const;

export interface HealthAlert { id: string; level: "critical" | "warning"; text: string; fix: string }
export interface HealthView { at?: string; status?: string; score?: number; alerts: HealthAlert[] }

const num = (v: unknown): number | null => { if (v === null || v === undefined || v === "") return null; const x = Number(String(v).replace(/[%,\s]/g, "")); return Number.isFinite(x) ? x : null; };
/** Rates come as fractions (0.012) or percents (1.2): read both as a fraction. */
const rate = (v: unknown): number | null => { const x = num(v); return x === null ? null : x > 1 ? x / 100 : x; };
const pct = (f: number) => `${(Math.round(f * 1000) / 10).toFixed(1)}%`;

const COUNTS: { col: string; id: string; level: HealthAlert["level"]; what: string; fix: string }[] = [
  { col: "seller_received_intellectual_property_complaints_6m_count", id: "ip", level: "critical", what: "intellectual property complaint", fix: "Seller Central → Performance → Account Health → Intellectual Property Complaints: read each one, remove the listing or send proof (invoice / authorisation) through the appeal." },
  { col: "seller_suspected_intellectual_property_policy_violations_6m_count", id: "ip_suspected", level: "critical", what: "suspected IP violation", fix: "Account Health → Suspected Intellectual Property Violations: fix or remove the flagged listings." },
  { col: "seller_product_authenticity_customer_complaints_6m_count", id: "authenticity", level: "critical", what: "inauthenticity complaint", fix: "Account Health → Product Authenticity Customer Complaints: keep supplier invoices ready; appeal with invoices that match the units sold." },
  { col: "seller_product_safety_customer_complaints_6m_count", id: "safety", level: "critical", what: "product safety complaint", fix: "Account Health → Product Safety: check the listing and send the safety documents Amazon asks for." },
  { col: "seller_food_and_product_safety_issues_6m_count", id: "food_safety", level: "critical", what: "food or product safety issue", fix: "Account Health → Food and Product Safety Issues." },
  { col: "seller_restricted_product_policy_violations_6m_count", id: "restricted", level: "critical", what: "restricted product violation", fix: "Account Health → Restricted Product Policy Violations: remove or fix the listing." },
  { col: "seller_listing_policy_violations_6m_count", id: "listing_policy", level: "warning", what: "listing policy violation", fix: "Account Health → Listing Policy Violations." },
  { col: "seller_customer_product_reviews_policy_violations_6m_count", id: "reviews", level: "critical", what: "review policy violation", fix: "Account Health → Customer Product Reviews Policy Violations: stop any review-request practice Amazon flags." },
  { col: "seller_other_policy_violations_6m_count", id: "other_policy", level: "warning", what: "other policy violation", fix: "Account Health → Other Policy Violations." },
];

/** The newest row's alerts. */
export function healthOf(rows: Record<string, unknown>[]): HealthView {
  const r = [...rows].sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))[0];
  if (!r) return { alerts: [] };
  const alerts: HealthAlert[] = [];
  const status = String(r.seller_account_health_rating_6m_status ?? "").trim() || undefined;
  const score = num(r.seller_account_health_rating_6m_score) ?? undefined;
  const acct = String(r.seller_account_status ?? "").trim();
  if (acct && !/normal|active|^$/i.test(acct)) alerts.push({ id: "account_status", level: "critical", text: `Account status: ${acct}`, fix: "Seller Central → Performance → Account Health. Act today." });
  if ((score !== undefined && score < 200) || (status && /at.?risk|critical|bad|poor/i.test(status))) alerts.push({ id: "ahr", level: score !== undefined && score < 100 ? "critical" : "warning", text: `Account Health Rating ${score ?? ""}${status ? ` (${status})` : ""}`.trim(), fix: "Seller Central → Performance → Account Health: fix the items listed there; below 100 the account can be deactivated." });
  for (const c of COUNTS) { const n = num(r[c.col]); if (n && n > 0) alerts.push({ id: c.id, level: c.level, text: `${n} ${c.what}${n === 1 ? "" : "s"} in the last 6 months`, fix: c.fix }); }
  const odr = Math.max(rate(r.seller_order_defect_rate_fba_60d_value) ?? 0, rate(r.seller_order_defect_rate_fbm_60d_value) ?? 0);
  if (odr >= 0.01) alerts.push({ id: "odr", level: "critical", text: `Order defect rate ${pct(odr)} (target under 1%)`, fix: "Account Health → Order Defect Rate: answer A-to-z claims and negative feedback, check chargebacks." });
  else if (odr >= 0.007) alerts.push({ id: "odr", level: "warning", text: `Order defect rate ${pct(odr)}, close to the 1% limit`, fix: "Account Health → Order Defect Rate." });
  const late = rate(r.seller_late_shipping_rate_30d_value);
  if (late !== null && late >= 0.04) alerts.push({ id: "late", level: "warning", text: `Late shipment rate ${pct(late)} (target under 4%)`, fix: "Ship FBM orders on time or move them to FBA." });
  const cancel = rate(r.seller_pre_fulfillment_cancellation_rate_7d_value);
  if (cancel !== null && cancel >= 0.025) alerts.push({ id: "cancel", level: "warning", text: `Cancellation rate ${pct(cancel)} (target under 2.5%)`, fix: "Keep FBM stock counts right so orders aren't cancelled." });
  const vtr = rate(r.seller_valid_tracking_rate_30d_value);
  if (vtr !== null && vtr < 0.95 && vtr > 0) alerts.push({ id: "vtr", level: "warning", text: `Valid tracking rate ${pct(vtr)} (target over 95%)`, fix: "Add tracking to every FBM shipment." });
  const warn = num(r.seller_policy_violations_6m_warning_count);
  if (warn && warn > 0 && !alerts.some((a) => a.id.includes("policy"))) alerts.push({ id: "policy_warnings", level: "warning", text: `${warn} policy warning${warn === 1 ? "" : "s"}`, fix: "Account Health → Policy Compliance." });
  return { at: String(r.date ?? "") || undefined, status, score, alerts: alerts.sort((a, b) => (a.level === b.level ? 0 : a.level === "critical" ? -1 : 1)) };
}

/** Alerts that weren't there last time (what gets texted). Same id with a changed text counts as new. */
export function newAlerts(prev: HealthAlert[] | undefined, cur: HealthAlert[]): HealthAlert[] {
  const seen = new Set((prev ?? []).map((a) => `${a.id}:${a.text}`));
  return cur.filter((a) => !seen.has(`${a.id}:${a.text}`));
}

export const healthText = (account: string, a: HealthAlert[]) => `⚠️ ${account}: account health${a.length > 1 ? ` (${a.length} new)` : ""}. ${a.slice(0, 3).map((x) => x.text).join("; ")}. Details on your Rocco Health page.`;
