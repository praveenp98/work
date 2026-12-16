import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { isReviewKey } from "@/lib/review";
import { ReviewBoard } from "@/components/review/ReviewBoard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Listing review · Rocco", robots: { index: false, follow: false } };

/** A shared product review (lib/review.ts): copy + images + comments. The key in the link is the only access. */
export default async function Page({ params }: { params: Promise<{ ws: string; key: string }> }) {
  const { ws: id, key } = await params;
  const store = getStore();
  const ws = store && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) && isReviewKey(key) ? await store.getWorkspaceById(id).catch(() => null) : null;
  const r = ws?.reviews?.find((x) => x.key === key);
  if (!ws || !r) notFound();
  const byId = new Map((ws.amazon?.creatives ?? []).map((c) => [c.id, c]));
  const images = r.items.map((i) => byId.get(i)).filter((c): c is NonNullable<typeof c> => !!c && c.images.length > 0).map((c) => ({
    id: c.id, kind: c.kind, slot: String(c.concept.slot), title: c.concept.title, why: c.concept.why, url: c.images[0], aspect: c.concept.aspect,
    headline: c.concept.headline, body: c.concept.body,
  }));
  return <ReviewBoard ws={ws.id} reviewKey={r.key} name={r.name} updatedAt={r.updatedAt} copy={r.copy} images={images} initialComments={r.comments} />;
}
