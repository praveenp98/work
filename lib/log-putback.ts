import { updateBody } from "./listings";
import { priceBody } from "./reseller";
import type { LogRow } from "./rules/log-merge";

/**
 * "Put it back" for a change another tool made (Rocco Logs). Rocco never writes it straight away: this builds the
 * reverse DataDoe Action, the route dry-runs it (free) and saves it as a normal Actions plan, and the change happens
 * only when a person approves it through the usual approve path (app/api/w/actions op "run": checked again, gateway,
 * logged). Supported, from what Amazon recorded (old value known):
 *  - campaign daily budget, campaign on/off (Amazon's ads change history)
 *  - keyword / target bid, keyword / target on/off (Amazon's ads change history; Sponsored Products)
 *  - listing price, title, backend search terms, bullets (daily listing snapshot)
 */
export interface PutBack { type: string; details: Record<string, unknown>; summary: string; lines: string[] }

const num = (s?: string) => { const n = Number(String(s ?? "").replace(/[$£€¥₹,\s]/g, "")); return s != null && s !== "" && Number.isFinite(n) ? n : null; };
const r2 = (n: number) => Math.round(n * 100) / 100;
const STATE = (s?: string) => { const x = String(s ?? "").toUpperCase(); return x === "ENABLED" || x === "PAUSED" ? x : null; };

export function putBackPlan(r: LogRow, country: string): PutBack | { error: string } {
  if (r.source === "rocco") return { error: "Rocco's own changes have their own Undo." };
  if (!r.observedId) return { error: "Amazon hasn't recorded this change yet, so Rocco can't see the old value. Try again after the next daily pull." };
  const feed = String(r.raw?.feed ?? "");
  const CANT = "Rocco can't put this kind of change back automatically. Change it in Seller Central or ask Rocco on the Actions page.";
  if (feed === "promotions" || feed === "aplus" || feed === "branded_content") return { error: CANT };
  const adProduct = String(r.raw?.adProduct ?? "");
  if (adProduct && adProduct !== "SPONSORED_PRODUCTS") return { error: `Put back works on Sponsored Products changes. This one is ${adProduct === "SPONSORED_DISPLAY" ? "Sponsored Display" : "Sponsored Brands"}: change it back in the Amazon Ads console.` };
  if (feed === "ads_settings" && !["budget", "state", "bid"].includes(r.area)) return { error: CANT };
  const type = String(r.raw?.entityType ?? "").toUpperCase();
  const back = `Put back: ${r.entity}${r.campaign ? ` in “${r.campaign}”` : ""}`;
  const line = `${r.to ?? "now"} → ${r.from ?? "before"}`;
  if (r.area === "budget" && type === "CAMPAIGN" && r.entityId) {
    const v = num(r.from);
    if (v == null || v < 1) return { error: "The old budget isn't known." };
    return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: r.entityId, budgets: [{ budgetType: "MONETARY", recurrenceTimePeriod: "DAILY", budgetValue: { monetaryBudgetValue: { monetaryBudget: { value: r2(v) } } } }] }] }, summary: `${back}: daily budget back to ${r2(v).toFixed(2)}`, lines: [`Daily budget ${line}`] };
  }
  if (r.area === "state" && type === "CAMPAIGN" && r.entityId) {
    const st = STATE(r.from);
    if (!st) return { error: "The old on/off state isn't known." };
    return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: r.entityId, state: st }] }, summary: `${back}: campaign ${st === "ENABLED" ? "back on" : "paused again"}`, lines: [`Campaign ${line}`] };
  }
  if ((r.area === "bid" || r.area === "state") && /KEYWORD|TARGET/.test(type) && !/NEGATIVE/.test(type) && r.entityId) {
    if (r.area === "bid") {
      const v = num(r.from);
      if (v == null || v <= 0.02) return { error: "The old bid isn't known." };
      return { type: "AMAZON_ADS_TARGETS_UPDATE", details: { targets: [{ targetId: r.entityId, adProduct: "SPONSORED_PRODUCTS", bid: r2(v) }] }, summary: `${back}: bid back to ${r2(v).toFixed(2)}`, lines: [`Bid ${line}`, "Sponsored Products. Amazon's free check says so first if it's a Sponsored Brands target."] };
    }
    const st = STATE(r.from);
    if (!st) return { error: "The old on/off state isn't known." };
    return { type: "AMAZON_ADS_TARGETS_UPDATE", details: { targets: [{ targetId: r.entityId, adProduct: "SPONSORED_PRODUCTS", state: st }] }, summary: `${back}: ${st === "ENABLED" ? "back on" : "paused again"}`, lines: [`On/off ${line}`] };
  }
  if ((r.source === "snapshot_diff" || r.raw?.field) && feed !== "ads_settings") {
    const sku = r.entityId;
    const field = String(r.raw?.field ?? "");
    if (!sku) return { error: "The SKU isn't known." };
    if (field === "price") {
      const v = num(r.from);
      if (v == null || v <= 0) return { error: "The old price isn't known." };
      return { type: "AMAZON_LISTINGS_PRICING_UPDATE", details: priceBody(sku, v), summary: `${back}: price back to ${r2(v).toFixed(2)}`, lines: [`Price ${line}`, "Your min / max prices and repricer rules still apply."] };
    }
    if (field === "title" || field === "keywords") {
      if (!r.from) return { error: "The old text isn't known." };
      const w = updateBody(sku, country, field, r.from);
      return { type: w.type, details: w.details, summary: `${back}: ${field === "title" ? "title" : "backend search terms"} back to the earlier text`, lines: [`Before: ${r.from.slice(0, 180)}`, `Now: ${(r.to ?? "").slice(0, 180)}`] };
    }
    if (field === "bullets") {
      const list = Array.isArray(r.raw?.fromList) ? (r.raw!.fromList as unknown[]).map(String).filter(Boolean) : [];
      if (!list.length) return { error: "The old bullets aren't known." };
      const w = updateBody(sku, country, "bullets", list);
      return { type: w.type, details: w.details, summary: `${back}: bullets back to the earlier text`, lines: list.slice(0, 5).map((b, i) => `${i + 1}. ${b.slice(0, 160)}`) };
    }
  }
  return { error: "Rocco can't put this kind of change back automatically. Change it in Seller Central or ask Rocco on the Actions page." };
}
