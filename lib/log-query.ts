import { cleanFilter, GROUPS, SORTS, type LogFilter, type LogGroup, type LogSort } from "./rules/log-view";

/**
 * Rocco Logs URL parameters, shared by the log page, the downloads (log.csv / log.json / log.md) and the client report.
 * Names don't clash with the older "Rocco's changes" filters on the same page (status, kind, sort, q).
 */
export const LOG_PARAMS = ["account", "market", "area", "src", "tool", "who", "result", "from", "to", "night", "big", "lq", "lsort", "group"] as const;
export type LogParams = Partial<Record<(typeof LOG_PARAMS)[number], string>>;

export function logQuery(sp: Record<string, string | string[] | undefined>): { filter: LogFilter; sort: LogSort; group: LogGroup; params: LogParams } {
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v) ?? ""; };
  const params: LogParams = {};
  for (const k of LOG_PARAMS) { const v = one(k).slice(0, 80); if (v) params[k] = v; }
  const filter = cleanFilter({ ...params, source: params.src, q: params.lq });
  const sort = SORTS.find((s) => s.k === params.lsort)?.k ?? "new";
  const group = GROUPS.find((g) => g.k === params.group)?.k ?? "none";
  return { filter, sort, group, params };
}

/** Same parameters as a query string (empty values dropped), with overrides. */
export function logSearch(params: LogParams, over: LogParams = {}): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...over })) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `?${s}` : "";
}

/** Since when to load: the filter's start date, else a year back (the free look shows the last year). */
export const logSince = (f: LogFilter, now = Date.now()) => (f.from ? `${f.from}T00:00:00.000Z` : new Date(now - 366 * 86_400_000).toISOString());
