import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { APLUS_PAGE_CSS, aplusPageHtml } from "@/lib/aplus-page";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "A+ page preview · Rocco", robots: { index: false, follow: false } };

/** The A+ page made in Claude (lib/mcp/aplusTools.ts), as shoppers will see it. The key in the link is the only access. */
export default async function Page({ params }: { params: Promise<{ ws: string; key: string }> }) {
  const { ws: id, key } = await params;
  const store = getStore();
  const ws = store && /^[A-Za-z0-9-]{8,64}$/.test(id) ? await store.getWorkspaceById(id) : null;
  const d = ws?.mcpAplus;
  if (!ws || !d || !/^[0-9a-f]{24}$/.test(key) || d.key !== key) notFound();
  const pic = (slot: string) => { const r = ws.amazon?.creatives?.find((c) => c.id === d.made[slot]); return r && r.status !== "failed" ? r.images[0] : undefined; };
  return (
    <section style={{ maxWidth: 1010, margin: "0 auto", padding: "24px 16px 60px" }}>
      <style>{APLUS_PAGE_CSS}</style>
      <p className="fine" style={{ margin: "0 0 18px" }}><b>{d.title ?? d.sku}</b>{d.asin ? ` · ${d.asin}` : ""} · the A+ page as shoppers see it under the listing. Not on Amazon until you approve it in Claude.</p>
      <div dangerouslySetInnerHTML={{ __html: aplusPageHtml(d.concepts, pic) }} />
    </section>
  );
}
