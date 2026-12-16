import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { addComment, isReviewKey } from "@/lib/review";

/**
 * POST /api/review { ws, key, name, target, text }: a teammate's comment on a shared review page (lib/review.ts).
 * The key in the link is the only access; comments are capped per review. Nothing here touches Amazon.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { ws?: string; key?: string; name?: string; target?: string; text?: string };
  const id = String(b.ws ?? ""), key = String(b.key ?? "");
  const store = getStore();
  if (!store || !/^[A-Za-z0-9-]{8,64}$/.test(id) || !isReviewKey(key)) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  const ws = await store.getWorkspaceById(id);
  const r = ws?.reviews?.find((x) => x.key === key);
  if (!ws || !r) return NextResponse.json({ ok: false, error: "This review link isn't live any more." }, { status: 404 });
  const c = addComment(r, b);
  if (typeof c === "string") return NextResponse.json({ ok: false, error: c }, { status: 400 });
  await store.saveWorkspace(ws);
  return NextResponse.json({ ok: true, comment: c, comments: r.comments });
}
