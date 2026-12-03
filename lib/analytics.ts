"use client";
import posthog from "posthog-js";

/**
 * Product analytics (PostHog), off until POSTHOG_KEY is set in Vercel. No NEXT_PUBLIC_ prefix (Vercel warns when a
 * NEXT_PUBLIC_ variable is marked Sensitive): the root layout reads it on the server and hands it to <Analytics>.
 *  - Page views + the funnel events Rocco fires (docs/ANALYTICS.md).
 *  - Private team links (/w/rw_…, /mcp/rw_…) are scrubbed from every URL before anything leaves the browser.
 *  - Session replays only on public pages (home, pricing, help…), never inside a customer's Rocco, and every input
 *    is masked.
 *  - Sent through rocco.works/ingest (next.config rewrites), so ad blockers don't drop the funnel.
 * The hackathon traffic tracker (components/Tracker.tsx) is separate and stays on every page.
 */
let KEY: string | undefined;
let UI_HOST = "https://us.posthog.com";
let started = false;

/** Set once from the server (layout) before any event is sent. */
export function configureAnalytics(key?: string, uiHost?: string) {
  if (key) KEY = key;
  if (uiHost) UI_HOST = uiHost;
}

export const scrub = (s: string) => s.replace(/\/(w|mcp|j)\/[A-Za-z0-9_-]{6,}/g, "/$1/[team]").replace(/([?&](t|token|key)=)[^&#]+/g, "$1[x]");
const isApp = (path: string) => /^\/(w|me|welcome|mcp|j)(\/|$)/.test(path);

/**
 * Internal switch (same as brandarenas.com / appbroom.com): rocco.works/?internal=1 once per device stops PostHog
 * capture and replays there; ?internal=0 turns it back on. Kept in localStorage.ph_internal.
 */
function internalFlag(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get("internal");
    if (q === "1") localStorage.setItem("ph_internal", "1");
    if (q === "0") localStorage.removeItem("ph_internal");
    return localStorage.getItem("ph_internal") === "1";
  } catch { return false; }
}
let internal = false;

/**
 * Known browser and bot noise that isn't Rocco's code (checked Dec 3: nothing in our code or node_modules mentions
 * EmptyRanges; it comes from Safari's / in-app WebViews' own injected scripts):
 *  - "Object Not Found Matching Id:N, MethodName:update": Outlook / Bing / Microsoft Defender link scanners that open
 *    links from emails in a headless browser. These visits are bots, so the session is marked (markBot).
 *  - "Can't find variable: EmptyRanges": an iOS WebView text-selection quirk on Mobile Safari. Real people, just noise.
 */
const LINK_SCANNER = /Object Not Found Matching Id:\d+, MethodName:update/;
const NOISE = new RegExp(`${LINK_SCANNER.source}|Can't find variable: EmptyRanges`);
export const isNoise = (text: string) => NOISE.test(text);
export const isLinkScanner = (text: string) => LINK_SCANNER.test(text);
/** A tab left open across a deploy asks for code that's gone. */
export const isChunkError = (text: string) => /ChunkLoadError|Loading chunk|Failed to load chunk|Loading CSS chunk/.test(text);

/**
 * What to send for a page view: null = nothing (Praveen's /admin pages are never captured); team pages (/w/…) are
 * kept for the funnel but carry app: true so they can be filtered out of marketing views.
 */
export function pageviewProps(path: string): { app?: true } | null {
  if (/^\/admin(\/|$)/.test(path)) return null;
  return isApp(path) ? { app: true } : {};
}

let bot = false;
/** Link scanner seen: every later event in this session carries $bot_suspected / is_bot, so dashboards can drop it. */
function markBot() {
  if (bot) return;
  bot = true;
  try { posthog.register({ $bot_suspected: true, is_bot: true }); posthog.stopSessionRecording(); } catch { /* never break the page */ }
}

function errorText(x: unknown): string {
  if (!x) return "";
  if (typeof x === "string") return x;
  const e = x as { message?: unknown; name?: unknown; reason?: unknown; error?: unknown };
  return [e.name, e.message, e.reason && errorText(e.reason), e.error && errorText(e.error)].filter(Boolean).map(String).join(" ") || String(x);
}

/** Global error hooks: chunk errors reload once; link-scanner errors mark the visit as a bot. */
function watchErrors() {
  const onError = (x: unknown) => {
    const t = errorText(x);
    if (isLinkScanner(t)) markBot();
    if (!isChunkError(t)) return;
    try {
      if (sessionStorage.getItem("chunk_reload")) return;
      sessionStorage.setItem("chunk_reload", "1");
    } catch { return; /* storage blocked: don't risk a reload loop */ }
    location.reload();
  };
  window.addEventListener("error", (e) => onError(e.error ?? e.message));
  // Next.js loads chunks with import(): a failed load is an unhandled promise rejection, not an "error" event.
  window.addEventListener("unhandledrejection", (e) => onError(e.reason));
}

export function startAnalytics() {
  if (!KEY || started || typeof window === "undefined") return;
  started = true;
  internal = internalFlag();
  try { watchErrors(); } catch { /* never break the page */ }
  posthog.init(KEY, {
    api_host: "/ingest",
    ui_host: UI_HOST,
    capture_pageview: false, // sent by trackPage with a scrubbed URL
    capture_pageleave: true,
    autocapture: true,
    persistence: "localStorage+cookie",
    session_recording: { maskAllInputs: true },
    disable_session_recording: true, // turned on per page below (public pages only)
    before_send: (e) => {
      if (!e) return e;
      // Never send anything from Praveen's admin pages (autocapture, page leave, errors).
      if (typeof window !== "undefined" && /^\/admin(\/|$)/.test(window.location.pathname)) return null;
      if (e.event === "$exception") {
        const t = JSON.stringify(e.properties?.$exception_values ?? e.properties?.$exception_list ?? "");
        if (isLinkScanner(t)) markBot();
        if (isNoise(t)) return null;
      }
      for (const k of ["$current_url", "$pathname", "$referrer", "$initial_referrer", "$initial_current_url"]) {
        const v = e.properties?.[k];
        if (typeof v === "string") e.properties[k] = scrub(v);
      }
      return e;
    },
  });
  try {
    // Every event says which site sent it (rocco.works vs a preview deploy).
    posthog.register({ host: window.location.host });
    if (internal) { posthog.opt_out_capturing(); posthog.stopSessionRecording(); }
    else if (new URLSearchParams(window.location.search).get("internal") === "0") posthog.opt_in_capturing();
  } catch { /* never break the page */ }
}

export function trackPage(path: string) {
  if (!KEY) return;
  const props = pageviewProps(path);
  if (!props) return; // /admin: not captured at all
  startAnalytics();
  if (isApp(path) || internal || bot) posthog.stopSessionRecording();
  else posthog.startSessionRecording();
  posthog.capture("$pageview", { $current_url: scrub(window.location.href), $pathname: scrub(path), ...props });
}

/** A funnel step or action. Never pass secrets, emails or customer data in props. host is added to every event. */
export function track(event: string, props: Record<string, string | number | boolean | undefined> = {}) {
  if (!KEY) return;
  startAnalytics();
  posthog.capture(event, props);
}

/**
 * Tie this browser to a team (workspace id: not a secret), so server events (paid, connected) join the funnel.
 * plan ("hire" | "reseller") is registered on every later event from this browser when known.
 */
export function identifyTeam(teamId: string, props: Record<string, string | number | boolean | undefined> = {}) {
  if (!KEY || !teamId) return;
  startAnalytics();
  const clean = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)) as Record<string, string | number | boolean>;
  if (typeof clean.plan === "string") posthog.register({ plan: clean.plan });
  posthog.identify(teamId, clean);
}
