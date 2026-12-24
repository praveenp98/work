import { NextResponse } from "next/server";
import { clientIp, fromOurSite, looksLikeBot } from "@/lib/human";
import { allowShared } from "@/lib/limits";
import { SITE } from "@/lib/site";
import { unlockPath } from "@/lib/tactics";
import { postId } from "@/lib/tactics-md";

/** "Paste the link you came from": a link to one of our posts opens that post's tactic. Nothing is fetched or stored. */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const h = req.headers;
  if (!fromOurSite(h, SITE.domain) || looksLikeBot(h)) return NextResponse.json({ ok: false, error: "Please use the box on the page." }, { status: 403 });
  if (!(await allowShared(`tactic:${clientIp(h)}`, 20, 10 * 60_000))) return NextResponse.json({ ok: false, error: "Too many tries. Give it a few minutes." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { link?: unknown } | null;
  const link = typeof body?.link === "string" ? body.link : "";
  if (!postId(link)) return NextResponse.json({ ok: false, error: "That isn't a link to a post. Open the post, tap share, copy the link and paste it here." }, { status: 400 });
  const path = unlockPath(link);
  return path ? NextResponse.json({ ok: true, path }) : NextResponse.json({ ok: false, error: "I don't know that post. It has to be one of Rocco's own posts about a tactic." }, { status: 404 });
}
