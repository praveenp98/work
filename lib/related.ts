/**
 * Related answers (Dec 9, indexing fix). The old picker took the first 3 answers for the same buyer, so the same few
 * pages were linked everywhere and 30+ answers had one internal link (the hub): Google left them "Discovered, not
 * indexed". Here every answer links to its neighbours in a fixed order (buyer, then slug), so each answer is linked from
 * at least 4 others, plus up to 2 more on the same topic.
 */
export interface Linkable { slug: string; buyer: string; topic: string }

export function relatedAnswers<T extends Linkable>(a: T, all: T[], max = 6): T[] {
  const list = [...all].sort((x, y) => x.buyer.localeCompare(y.buyer) || x.slug.localeCompare(y.slug));
  const i = list.findIndex((x) => x.slug === a.slug);
  if (i < 0 || list.length < 2) return [];
  const n = list.length;
  const out: T[] = [];
  const add = (x: T | undefined) => { if (x && x.slug !== a.slug && !out.some((o) => o.slug === x.slug) && out.length < max) out.push(x); };
  for (const d of [1, -1, 2, -2]) add(list[(i + d + n) % n]);
  for (const x of list) if (x.topic === a.topic && x.buyer === a.buyer) add(x);
  for (const x of list) if (x.topic === a.topic) add(x);
  return out;
}
