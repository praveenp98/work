import { applyMakeoverPayment } from "./makeover";
import { applyVideoPayment } from "./sb-ads";
import { extraListingProduct, extraProduct, extraVideoProduct, launchKitProduct, makeoverProduct, fetchPayment, fetchSubscription, latestPaymentOf, ourProducts, planOfProduct, tacticsPlanOf, type DodoSubscription } from "./payments";
import { AGENCY, agencyBand, LISTINGS, LOGS, RESELLER, TACTICS_PLAN } from "./tier";
import { activeAgencySeats } from "./accounts";
import type { Store, Workspace } from "./store/types";
import { trackServer } from "./track-server";
import { usdFromCode } from "./currency";
import { priceMatches } from "./ppp";
import { cleanCode } from "./partners";
import { PLAN } from "./pricing";
import { markReferralRefunded, recordReferral } from "./partner-db";

/**
 * Turn a Dodo webhook into the workspace's billing state. The webhook body is never trusted: it only names a
 * subscription or payment, which is fetched from Dodo's API. The workspace comes from the checkout link's
 * metadata_ref (hireUrl). Returns what changed so the caller can tell the team.
 *
 *  - subscription active, nothing charged yet  → trial (trialEndsAt = next billing date, else +3 days)
 *  - succeeded payment                          → paid (paidUntil = next billing date, else +1 year)
 *  - failed / expired / on_hold                 → access ends now
 *  - cancelled                                  → no more charges; access runs to the end of the trial/period
 */
export type BillingChange = "trial" | "paid" | "ended" | "cancelled" | null;

export async function syncBilling(store: Store, body: { type?: string; data?: { subscription_id?: string; payment_id?: string } }, now = new Date()): Promise<{ ws: Workspace | null; change: BillingChange }> {
  const data = body.data ?? {};
  let pay = data.payment_id ? await fetchPayment(String(data.payment_id)) : null;
  const subId = data.subscription_id ?? pay?.subscription_id ?? undefined;
  const sub = subId ? await fetchSubscription(String(subId)) : null;
  // Only a subscription id (some return links): look up its latest succeeded payment so access turns on right away.
  if (!pay && sub && ["active", "pending"].includes(sub.status ?? "")) pay = await latestPaymentOf(sub.subscription_id).catch(() => null);
  const ref = sub?.metadata?.ref ?? pay?.metadata?.ref;
  if (!ref || !/^[A-Za-z0-9-]{6,64}$/.test(ref)) return { ws: null, change: null };
  const ws = await store.getWorkspaceById(ref);
  if (!ws) return { ws: null, change: null };
  // The partner who sent this team (checkoutUrl → metadata_partner). Not "ref", which is the workspace id above.
  const partner = cleanCode(sub?.metadata?.partner ?? pay?.metadata?.partner) ?? cleanCode(ws.partner);

  // Only our own products unlock Rocco (another product on the same Dodo account must never grant access).
  const product = sub?.product_id ?? pay?.product_cart?.[0]?.product_id;
  if (product && product === extraProduct()) return { ws: await syncExtra(store, ws, sub, pay, now), change: null };
  if (product && product === extraListingProduct()) return { ws: await syncExtraListings(store, ws, sub, pay, now), change: null };
  if (tacticsPlanOf(product)) return { ws: await syncTactics(store, ws, sub, pay, now, partner ?? undefined), change: null };
  // $19 listing makeover (lib/makeover.ts): +1 per succeeded payment, taken back on refund or dispute. Never access.
  // Launch kit ($49 one time, lib/tier.ts LAUNCH_KIT): one product's copy + listing images + A+ = one makeover credit,
  // usable without a plan (app/api/w/creative). Same rule: +1 per succeeded payment, back on refund or dispute.
  // $10 extra brand video (lib/sb-ads.ts): same rule, +1 video. Never access.
  if (product && (product === makeoverProduct() || product === launchKitProduct() || product === extraVideoProduct())) {
    if (!pay?.payment_id) return { ws: null, change: null };
    const bad = (pay.refunds ?? []).some((r) => /succeed/i.test(r.status ?? "")) || (pay.disputes ?? []).some((d) => !/won|cancel|expired/i.test(d.dispute_status ?? d.status ?? ""));
    if (product === extraVideoProduct()) applyVideoPayment(ws, pay.payment_id, pay.status === "succeeded" && !bad);
    else applyMakeoverPayment(ws, pay.payment_id, pay.status === "succeeded" && !bad);
    await store.saveWorkspace(ws);
    return { ws, change: null };
  }
  if (!product || !ourProducts().includes(product)) return { ws: null, change: null };

  let change: BillingChange = null;
  // Refund or chargeback: access ends now (the 14-day guarantee refund, or a dispute).
  // Checked on the payment itself (not the event type), so replaying an old "payment succeeded" webhook for a
  // refunded payment can never switch access back on.
  const refunded = (pay?.refunds ?? []).some((r) => /succeed/i.test(r.status ?? ""));
  const disputed = (pay?.disputes ?? []).some((d) => !/won|cancel|expired/i.test(d.dispute_status ?? d.status ?? ""));
  const bought = planOfProduct(product);
  // Rocco Agency: each agency subscription is a block of seats (lib/accounts.ts AgencySlot). An add-on (more accounts
  // bought from Settings, metadata addon=1) only adds or removes its own seats; it never ends the team's access.
  const subKey = sub?.subscription_id ?? pay?.subscription_id ?? pay?.payment_id;
  const addon = bought?.tier === "agency" && (sub?.metadata?.addon ?? pay?.metadata?.addon) === "1" && !!ws.agencySubs?.some((x) => x.subscriptionId !== subKey && new Date(x.until) > now);
  if (refunded || disputed) {
    if (bought?.tier === "agency" && subKey) ws.agencySubs = (ws.agencySubs ?? []).map((x) => (x.subscriptionId === subKey ? { ...x, until: now.toISOString(), status: refunded ? "refunded" : "disputed" } : x));
    if (bought?.tier === "agency") ws.seats = activeAgencySeats(ws, now) || ws.seats;
    if (addon) {
      await store.saveWorkspace(ws);
      if (partner) await markReferralRefunded(ws.id, pay?.payment_id);
      trackServer(ws.id, "refunded", { kind: refunded ? "refund" : "dispute", addon: true, usd: pay?.total_amount ? usdFromCode(pay.total_amount / 100, pay.currency) : undefined });
      return { ws, change: null };
    }
    if (ws.paidUntil && new Date(ws.paidUntil) > now) ws.paidUntil = now.toISOString();
    if (ws.trialEndsAt && new Date(ws.trialEndsAt) > now) ws.trialEndsAt = now.toISOString();
    if (sub) { ws.subscriptionId = sub.subscription_id; ws.subStatus = sub.status; }
    await store.saveWorkspace(ws);
    if (partner) await markReferralRefunded(ws.id, pay?.payment_id); // no partner payout for a refunded or disputed sale
    trackServer(ws.id, "refunded", { kind: refunded ? "refund" : "dispute", usd: pay?.total_amount ? usdFromCode(pay.total_amount / 100, pay.currency) : undefined });
    return { ws, change: "ended" };
  }
  if (sub && !addon) { ws.subscriptionId = sub.subscription_id; ws.subStatus = sub.status; }
  const nextBill = sub?.next_billing_date ? new Date(sub.next_billing_date) : null;

  // Before this payment: does the team have a running Hire Rocco (or Rocco Agency) period?
  const fullActive = ws.licensed && (ws.tier ?? "full") === "full" && !!ws.paidUntil && new Date(ws.paidUntil) > now;
  const agencyActive = ws.licensed && ws.tier === "agency" && !!ws.paidUntil && new Date(ws.paidUntil) > now;
  // Rocco Listings includes the change log, so a Logs payment never downgrades a running Listings period.
  const listingsActive = ws.licensed && ws.tier === "listings" && !!ws.paidUntil && new Date(ws.paidUntil) > now;
  if (pay?.status === "succeeded" && (!sub || ["active", "pending", "cancelled"].includes(sub.status ?? ""))) {
    // The paid period is counted from when Dodo says the payment happened, so replaying an old webhook can't stretch
    // it: monthly covers ~a month from that payment, yearly ~a year.
    // Which product was paid for (lib/tier.ts): Rocco Reseller products → tier "reseller", Hire Rocco → "full",
    // Rocco Agency → "agency" with seats = the quantity paid for.
    const monthly = bought?.plan === "monthly";
    const tier = bought?.tier ?? "full";
    const qty = tier === "agency" || tier === "logs" ? paidQuantity(sub, pay, product) : 1;
    const paidAt = pay.created_at ? new Date(pay.created_at) : now;
    const cover = new Date(paidAt.getTime() + (monthly ? 32 : 367) * 86_400_000);
    const until = nextBill && nextBill > now && nextBill <= cover ? nextBill : cover;
    if (until > now) {
      if (!ws.licensed || !ws.paidUntil || new Date(ws.paidUntil) < until) { change = "paid"; trackServer(ws.id, ws.licensed ? "renewed" : "paid", { plan: monthly ? "monthly" : "annual", tier, currency: pay.currency, usd: pay.total_amount ? usdFromCode(pay.total_amount / 100, pay.currency) : undefined });
        // The funnel's last step for PostHog, same person as signed_up (distinct id = workspace id).
        // plan = which product (hire | reseller), billing = monthly | annual (Dec 3: plan used to hold billing).
        // Rocco Agency: plan = "agency", seats = accounts paid for.
        if (!ws.licensed) trackServer(ws.id, "purchase_completed", { plan: tier === "reseller" ? "reseller" : tier === "agency" ? "agency" : tier === "listings" ? "listings" : tier === "logs" ? "logs" : "hire", billing: monthly ? "monthly" : "annual", tier, ...(tier === "agency" || tier === "logs" ? { seats: qty } : {}), amount_usd: pay.total_amount ? usdFromCode(pay.total_amount / 100, pay.currency) : undefined, currency: pay.currency });
        // The site showed a local price (LOCAL_PRICES): if Dodo charged something else, flag it so the table gets fixed.
        if (tier === "full" && pay.total_amount && priceMatches(pay.currency, pay.total_amount / 100, monthly ? "monthly" : "annual") === false) {
          console.warn(`[pricing] local price drift: charged ${pay.total_amount / 100} ${pay.currency} (${monthly ? "monthly" : "annual"}); update LOCAL_PRICES`);
          trackServer(ws.id, "price_mismatch", { currency: pay.currency, charged: pay.total_amount / 100, plan: monthly ? "monthly" : "annual" });
        } }
      ws.licensed = true;
      if (!ws.paidUntil || new Date(ws.paidUntil) < until) ws.paidUntil = until.toISOString();
      ws.hiredAt ??= now.toISOString(); // for "Rocco has earned N× his price" on the dashboard
      if (product && !addon) ws.plan = monthly ? "monthly" : "annual";
      // Paying for Hire Rocco makes the team "full" (a reseller upgrading). A reseller payment sets "reseller", except
      // while a Hire Rocco or Agency period is still running (an old or overlapping payment never downgrades it).
      // Rocco Agency is a superset: an agency payment always sets "agency", and only an agency payment changes seats.
      if (tier === "agency") {
        if (subKey) ws.agencySubs = [...(ws.agencySubs ?? []).filter((x) => x.subscriptionId !== subKey), { subscriptionId: subKey, seats: qty, until: until.toISOString(), status: sub?.status, addon: addon || undefined }];
        ws.seats = activeAgencySeats(ws, now) || qty;
        ws.tier = "agency";
      } else if (tier === "logs") {
        // Rocco Logs: per account; seats = accounts paid for (lib/accounts.ts reads them as the account limit).
        if (!fullActive && !agencyActive && !listingsActive) { ws.tier = "logs"; ws.seats = qty; }
      } else if ((tier === "full" && !agencyActive) || (!fullActive && !agencyActive)) ws.tier = tier;
      ws.trialEndsAt = undefined;
      // Partner code is stored on the team. The offer is 20% of every payment for as long as the seller stays, so
      // every payment (first and renewals) gets its own partner_referrals row; replays are ignored by payment id.
      // The first payment is due after the guarantee, renewals right away (lib/partner-db.ts recordReferral).
      if (partner) {
        ws.partner ??= partner;
        await recordReferral({ partner, workspaceId: ws.id, paymentId: pay.payment_id, plan: monthly ? "monthly" : "annual", amountUsd: pay.total_amount ? usdFromCode(pay.total_amount / 100, pay.currency) : (() => { if (tier === "agency") { const b = agencyBand(Math.max(qty, AGENCY.minSeats)); return ((monthly ? b.monthlyCents : b.annualCents) * qty) / 100; } const P = tier === "reseller" ? RESELLER : tier === "listings" ? LISTINGS : tier === "logs" ? LOGS : PLAN; return ((monthly ? P.monthlyCents : P.annualCents) * (tier === "logs" ? qty : 1)) / 100; })(), currency: pay.currency, paidAt: paidAt.toISOString() });
      }
    }
  } else if (sub && ["failed", "expired", "on_hold"].includes(sub.status ?? "") && addon) {
    // An agency add-on stopped: only its seats go (connected accounts stay; adding more waits for a free seat).
    ws.agencySubs = (ws.agencySubs ?? []).map((x) => (x.subscriptionId === subKey ? { ...x, until: now.toISOString(), status: sub.status } : x));
    ws.seats = activeAgencySeats(ws, now) || ws.seats;
  } else if (sub && ["failed", "expired", "on_hold"].includes(sub.status ?? "")) {
    if (bought?.tier === "agency" && subKey) ws.agencySubs = (ws.agencySubs ?? []).map((x) => (x.subscriptionId === subKey ? { ...x, until: now.toISOString(), status: sub.status } : x));
    if (ws.trialEndsAt && new Date(ws.trialEndsAt) > now) ws.trialEndsAt = now.toISOString();
    if (ws.paidUntil && new Date(ws.paidUntil) > now) ws.paidUntil = now.toISOString();
    change = "ended";
  } else if (sub?.status === "cancelled") {
    change = "cancelled";
  }
  // No more trials (pay at signup): a "pending" or "trialing" subscription unlocks nothing. Access only ever comes
  // from a succeeded payment that Dodo itself reports.
  await store.saveWorkspace(ws);
  return { ws, change };
}

/**
 * "Extra Amazon account" subscription: one slot per subscription, valid while paid (≈ a month from each payment,
 * capped by the next billing date). Refund, dispute, failure or end → the slot goes away.
 */
async function syncExtra(store: Store, ws: Workspace, sub: DodoSubscription | null, pay: Awaited<ReturnType<typeof fetchPayment>>, now: Date): Promise<Workspace> {
  const id = sub?.subscription_id ?? pay?.subscription_id ?? pay?.payment_id;
  if (!id) return ws;
  const slots = (ws.extraAccounts ?? []).filter((x) => x.subscriptionId !== id);
  const bad = (pay?.refunds ?? []).some((r) => /succeed/i.test(r.status ?? "")) || (pay?.disputes ?? []).some((d) => !/won|cancel|expired/i.test(d.dispute_status ?? d.status ?? "")) || ["failed", "expired", "on_hold"].includes(sub?.status ?? "");
  const prev = (ws.extraAccounts ?? []).find((x) => x.subscriptionId === id);
  let until = prev?.until;
  if (!bad && pay?.status === "succeeded") {
    const paidAt = pay.created_at ? new Date(pay.created_at) : now;
    const cover = new Date(paidAt.getTime() + 32 * 86_400_000);
    const next = sub?.next_billing_date ? new Date(sub.next_billing_date) : null;
    const u = next && next > now && next <= cover ? next : cover;
    if (!until || new Date(until) < u) until = u.toISOString();
  }
  if (bad) until = now.toISOString();
  if (until) slots.push({ subscriptionId: id, until, status: sub?.status });
  ws.extraAccounts = slots;
  await store.saveWorkspace(ws);
  return ws;
}

/**
 * The tactics library: open while paid, a year or a month from each payment. Refund, dispute or a failed renewal
 * closes it now; a cancelled subscription runs to the end of what was paid. It never touches the team's Rocco plan.
 * Partners get their share on it like on any plan.
 */
async function syncTactics(store: Store, ws: Workspace, sub: DodoSubscription | null, pay: Awaited<ReturnType<typeof fetchPayment>>, now: Date, partner?: string): Promise<Workspace> {
  const id = sub?.subscription_id ?? pay?.subscription_id ?? pay?.payment_id;
  if (!id) return ws;
  const prev = (ws.tactics ?? []).find((x) => x.subscriptionId === id);
  const plan = tacticsPlanOf(sub?.product_id ?? pay?.product_cart?.[0]?.product_id) ?? "monthly";
  const refunded = (pay?.refunds ?? []).some((r) => /succeed/i.test(r.status ?? ""));
  const back = refunded || (pay?.disputes ?? []).some((d) => !/won|cancel|expired/i.test(d.dispute_status ?? d.status ?? ""));
  const bad = back || ["failed", "expired", "on_hold"].includes(sub?.status ?? "");
  const usd = pay?.total_amount ? usdFromCode(pay.total_amount / 100, pay.currency) : undefined;
  let until = prev?.until;
  if (!bad && pay?.status === "succeeded") {
    const paidAt = pay.created_at ? new Date(pay.created_at) : now;
    const cover = new Date(paidAt.getTime() + (plan === "monthly" ? 32 : 367) * 86_400_000);
    const next = sub?.next_billing_date ? new Date(sub.next_billing_date) : null;
    const u = next && next > now && next <= cover ? next : cover;
    if (!until || new Date(until) < u) {
      until = u.toISOString();
      if (u > now) trackServer(ws.id, prev ? "renewed" : "purchase_completed", { plan: "tactics", billing: plan, amount_usd: usd, currency: pay.currency });
    }
    if (partner) {
      ws.partner ??= partner;
      await recordReferral({ partner, workspaceId: ws.id, paymentId: pay.payment_id, plan, amountUsd: usd ?? (plan === "monthly" ? TACTICS_PLAN.monthlyCents : TACTICS_PLAN.annualCents) / 100, currency: pay.currency, paidAt: paidAt.toISOString() });
    }
  }
  if (bad && (!until || new Date(until) > now)) until = now.toISOString();
  if (back && partner) await markReferralRefunded(ws.id, pay?.payment_id);
  if (until) ws.tactics = [...(ws.tactics ?? []).filter((x) => x.subscriptionId !== id), { subscriptionId: id, until, status: sub?.status }];
  await store.saveWorkspace(ws);
  return ws;
}

/**
 * Rocco Listings extra listings: each subscription adds its quantity of listings to the calendar while it's paid
 * (monthly; the period from Dodo's payment date, like extra accounts). Refund, dispute or a failed renewal ends it now.
 */
export async function syncExtraListings(store: Store, ws: Workspace, sub: DodoSubscription | null, pay: Awaited<ReturnType<typeof fetchPayment>>, now: Date): Promise<Workspace> {
  const id = sub?.subscription_id ?? pay?.subscription_id ?? pay?.payment_id;
  if (!id) return ws;
  const prev = (ws.extraListings ?? []).find((x) => x.subscriptionId === id);
  const slots = (ws.extraListings ?? []).filter((x) => x.subscriptionId !== id);
  const bad = (pay?.refunds ?? []).some((r) => /succeed/i.test(r.status ?? "")) || (pay?.disputes ?? []).some((d) => !/won|cancel|expired/i.test(d.dispute_status ?? d.status ?? "")) || ["failed", "expired", "on_hold"].includes(sub?.status ?? "");
  let until = prev?.until;
  if (!bad && pay?.status === "succeeded") {
    const paidAt = pay.created_at ? new Date(pay.created_at) : now;
    const cover = new Date(paidAt.getTime() + 32 * 86_400_000);
    const next = sub?.next_billing_date ? new Date(sub.next_billing_date) : null;
    const u = next && next > now && next <= cover ? next : cover;
    if (!until || new Date(until) < u) until = u.toISOString();
  }
  if (bad) until = now.toISOString();
  const qty = paidQuantity(sub, pay, extraListingProduct() ?? undefined);
  if (until) slots.push({ subscriptionId: id, qty, until, status: sub?.status });
  ws.extraListings = slots;
  await store.saveWorkspace(ws);
  return ws;
}

/**
 * Rocco Agency: how many Amazon accounts were paid for. Dodo's subscription quantity, else the payment's cart line for
 * that product. At least 1 (a 10+ product bought below 10 still counts what was paid; the /agency link never offers that).
 */
export function paidQuantity(sub: Pick<DodoSubscription, "quantity"> | null, pay: { product_cart?: { product_id: string; quantity?: number }[] | null } | null, product?: string): number {
  const line = pay?.product_cart?.find((c) => c.product_id === product) ?? pay?.product_cart?.[0];
  const q = Math.floor(Number(sub?.quantity ?? line?.quantity ?? 1));
  return Number.isFinite(q) && q >= 1 ? Math.min(q, 10_000) : 1;
}
