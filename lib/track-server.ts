/**
 * Server-side funnel events (signed up, paid, Amazon connected, first jobs, approvals) to PostHog's capture API.
 * Fire-and-forget: never slows or breaks a request. Off without POSTHOG_KEY. distinctId = workspace id.
 */
const HOST = process.env.POSTHOG_HOST || "https://us.i.posthog.com";

/** The product a team is on, for event props: "hire" (Hire Rocco) | "reseller" (Rocco Reseller); undefined until known. */
export function planOf(ws: { tier?: "full" | "reseller" | "agency" | "listings" | "logs"; licensed?: boolean } | null | undefined): "hire" | "reseller" | "agency" | "listings" | "logs" | undefined {
  if (!ws) return undefined;
  if (ws.tier === "listings" || ws.tier === "logs") return ws.tier;
  if (ws.tier === "reseller") return "reseller";
  if (ws.tier === "agency") return "agency";
  if (ws.tier === "full" || ws.licensed) return "hire";
  return undefined;
}

/** The host a request came in on (rocco.works, a preview URL…), from a Request or its Headers. */
export function hostOf(r: Request | Pick<Headers, "get"> | null | undefined): string | undefined {
  if (!r) return undefined;
  // Headers first: Next's dev headers() object answers `"headers" in h` with true, and then h.headers isn't Headers.
  const h: Pick<Headers, "get"> = typeof (r as Pick<Headers, "get">).get === "function" ? (r as Pick<Headers, "get">) : (r as Request).headers;
  let v = h.get("x-forwarded-host") || h.get("host");
  if (!v && "url" in r) { try { v = new URL(r.url).host; } catch { v = null; } }
  return v ? v.split(",")[0].trim().toLowerCase().slice(0, 100) : undefined;
}

/** Returns the send promise (never rejects) so edge code can hand it to waitUntil; callers may ignore it. */
export function trackServer(distinctId: string, event: string, props: Record<string, string | number | boolean | undefined> = {}): Promise<void> {
  const key = process.env.POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || !distinctId) return Promise.resolve();
  return fetch(`${HOST}/capture/`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ api_key: key, event, distinct_id: distinctId, properties: { ...props, $lib: "rocco-server" }, timestamp: new Date().toISOString() }),
  }).then(() => undefined, () => undefined);
}

/**
 * Join the browser's anonymous PostHog person to the team (workspace id) at signup/sign-in, server-side, so one
 * visitor's page views, hire sheet and signed_up land on one person even if the browser never reaches a team page.
 * Reads posthog-js's own cookie (ph_<key>_posthog). Fire-and-forget.
 */
export function identifyServer(cookieHeader: string | null | undefined, teamId: string, props: Record<string, string | number | boolean | undefined> = {}): void {
  const key = process.env.POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || !teamId || !cookieHeader) return;
  const raw = cookieHeader.split(/;\s*/).find((c) => c.startsWith(`ph_${key}_posthog=`))?.split("=").slice(1).join("=");
  let anon: string | undefined;
  try { anon = raw ? (JSON.parse(decodeURIComponent(raw)) as { distinct_id?: string }).distinct_id : undefined; } catch { anon = undefined; }
  if (!anon || anon === teamId) return;
  fetch(`${HOST}/capture/`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ api_key: key, event: "$identify", distinct_id: teamId, properties: { $anon_distinct_id: anon, $set: props, $lib: "rocco-server" }, timestamp: new Date().toISOString() }),
  }).catch(() => {});
}
