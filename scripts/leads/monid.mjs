// Monid client (api.monid.ai): discover → inspect → run. The key is injected by the session's network proxy
// (or MONID_API_KEY when run elsewhere). Refuses any endpoint that is not $0 unless ALLOW_PAID=1:
// Praveen approves every spend first (CLAUDE.md, docs/LEAD-ENGINE.md).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const BASE = "https://api.monid.ai/v1";
const CACHE = "data/leads/monid-cache.json";
const headers = { "content-type": "application/json", ...(process.env.MONID_API_KEY ? { authorization: `Bearer ${process.env.MONID_API_KEY}` } : {}) };

const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const save = () => { mkdirSync(dirname(CACHE), { recursive: true }); writeFileSync(CACHE, JSON.stringify(cache, null, 1)); };
const prices = new Map();

async function post(path, body) {
  const r = await fetch(`${BASE}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, body: j };
}

/** Price of one endpoint in USD per call (0 for the free tier). */
export async function priceOf(provider, endpoint) {
  const k = `${provider}${endpoint}`;
  if (!prices.has(k)) {
    const { body } = await post("/inspect", { provider, endpoint });
    const p = body?.price ?? {};
    const flat = Number(p.flatFee?.value ?? 0);
    const per = Number(p.amount?.value ?? NaN);
    // A matrix price is only free when every variant is free.
    const variants = (p.variants ?? []).map((v) => Number(v.price?.amount?.value ?? 0) + Number(v.price?.flatFee?.value ?? 0));
    prices.set(k, Number.isNaN(per) ? Infinity : Math.max(per + flat, ...variants));
  }
  return prices.get(k);
}

/** Run one endpoint. Cached for 7 days by input, so a re-run costs nothing and uses no daily quota. */
export async function run(provider, endpoint, body) {
  const key = JSON.stringify([provider, endpoint, body]);
  const hit = cache[key];
  if (hit && Date.now() - hit.at < 7 * 86_400_000) return hit.out;
  const price = await priceOf(provider, endpoint);
  if (price > 0 && process.env.ALLOW_PAID !== "1") throw new Error(`refused: ${provider}${endpoint} costs $${price} a call (set ALLOW_PAID=1 after Praveen approves)`);
  let out;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { status, body: res } = await post("/run", { provider, endpoint, input: { body } });
    if (status === 429 || /limit/i.test(res?.message ?? "")) throw Object.assign(new Error(`daily limit reached on ${endpoint}`), { quota: true });
    out = { status: res?.status ?? status, providerStatus: res?.providerResponse?.httpStatus ?? null, output: res?.output ?? null, cost: res?.billing?.reportedCost?.value ?? null };
    // The free email finder answers 503 while it is still looking: ask again a minute later (its own instructions).
    if (out.providerStatus && out.providerStatus >= 500) { await new Promise((r) => setTimeout(r, 60_000)); continue; }
    break;
  }
  // Cache only real answers (found, or 404 = nothing there), never a busy or failed call.
  if (out.providerStatus === 200 || out.providerStatus === 404) { cache[key] = { at: Date.now(), out }; save(); }
  return out;
}

/** People at a company with a given title (free: 30 a day, 10 results a call). */
export async function findPeople(company, title) {
  const r = await run("sft", "/free/linkedin/search", { company, title, limit: 10 });
  return r.output?.people ?? [];
}

/** Work email for a LinkedIn profile (free: 30 a day). null when none found. */
export async function findEmail(linkedinUrl) {
  const r = await run("sft", "/free/people/enrich", { url: linkedinUrl });
  const o = r.output ?? {};
  const email = o.email ?? o.workEmail ?? o.emails?.[0]?.email ?? null;
  return email ? { email: String(email).toLowerCase(), verified: Boolean(o.verified ?? o.emails?.[0]?.verified), domain: o.employer?.domain ?? null, employer: o.employer?.name ?? null } : null;
}
