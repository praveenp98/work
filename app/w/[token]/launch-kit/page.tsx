import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../../launch-kit.css";
import { DownloadAll } from "@/components/DownloadAll";
import { BeforeYouShip, NinetyDays, PlanGlance, WhereYouAre } from "@/components/launch/KitPlan";
import { KitForm, type StudioOption } from "@/components/launch/KitForm";
import { DeleteKit, LinkKit } from "@/components/launch/KitActions";
import { PrintButton } from "@/components/launch/PrintButton";
import { isLinkSku } from "@/lib/amazon-page";
import { beforeYouShip, kitProgress, kitText, launchBids, matchKit, ninetyDayPlan, type LaunchKit } from "@/lib/launch-kit";
import { reviewItems, reviewPath } from "@/lib/review";
import { fmtDate, MARKETS } from "@/lib/season";
import { getStore } from "@/lib/store";
import { hasAccess } from "@/lib/access";
import { launchKitUrl } from "@/lib/payments";
import { KIT_PRICE } from "@/lib/pricing";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Launch kit · Rocco", robots: { index: false, follow: false } };

/**
 * Launch kit for a product not on Amazon yet (lib/launch-kit.ts): the copy and images from the image studio,
 * "Your first 90 days", "Before you ship", Download all, the review link and a print view. Once Amazon is connected
 * and the product shows up, the seller confirms the match and puts the kit live from the Products page (with Undo).
 */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ kit?: string; new?: string; edit?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const kits = ws.launchKits ?? [];
  const creatives = ws.amazon?.creatives ?? [];
  const reviews = ws.reviews ?? [];
  // Image studio products made from photos or a pasted link (preview skus): what a kit can point at.
  const studio: StudioOption[] = [...new Set(creatives.filter((c) => isLinkSku(c.sku)).map((c) => c.sku))].map((sku) => {
    const r = reviews.find((x) => x.sku === sku);
    return { sku, name: r?.name || r?.copy.title?.slice(0, 60) || sku.replace(/^link-/, "Product "), ...(r ? { copy: r.copy } : {}) };
  });
  const kit = sp.new ? undefined : kits.find((k) => k.id === sp.kit) ?? kits[0];
  const editing = !kit || sp.edit === "1";
  // No plan: the images and copy for one product are the launch kit (one time, lib/billing.ts adds the credit).
  const paid = hasAccess(ws);
  const credits = (ws.makeovers?.paid?.length ?? 0) - (ws.makeovers?.used?.length ?? 0);
  const buyKit = !paid ? launchKitUrl(ws.id, `${SITE.url}/w/${token}/images?link=1`) : null;
  return (
    <section className="ps-page lk-page">
      <h1>Launch kit</h1>
      <p className="hello-lede">For a product that isn&apos;t on Amazon yet: the listing, the images, your first 90 days and the checklist before you ship. When it goes live, Rocco puts the kit on it after your yes.</p>
      {!paid && (
        <p className="lk-buy lk-noprint">
          {credits > 0 ? <Link className="btn" href={`/w/${token}/images?link=1`}>Make the listing and images</Link>
            : buyKit ? <a className="btn" href={buyKit}>Get the full kit, {KIT_PRICE} once</a>
            : <span className="fine">The full kit (copy, images, A+) opens soon. The plan and checklist below are free now.</span>}
          {" "}<span className="fine">The 90-day plan and checklist are free. Putting it on Amazon in one tap needs a plan.</span>
        </p>
      )}
      {kits.length > 0 && (
        <nav className="rd-tabs lk-noprint" aria-label="Your kits">
          {kits.map((k) => <Link key={k.id} href={`/w/${token}/launch-kit?kit=${k.id}`} className={k.id === kit?.id && !sp.new ? "on" : ""}>{k.name}</Link>)}
          <Link href={`/w/${token}/launch-kit?new=1`} className={sp.new ? "on" : ""}>New kit</Link>
        </nav>
      )}
      {editing ? <KitForm token={token} kit={kit} studio={studio} /> : <KitView token={token} kit={kit} ws={ws} studio={studio} />}
    </section>
  );
}

function KitView({ token, kit, ws, studio }: { token: string; kit: LaunchKit; ws: NonNullable<Awaited<ReturnType<typeof loadWorkspaceForPage>>>; studio: StudioOption[] }) {
  const creatives = ws.amazon?.creatives ?? [];
  const s = studio.find((x) => x.sku === kit.studioSku);
  const copy = kit.copy?.title || kit.copy?.bullets?.length ? kit.copy : s?.copy;
  const ids = kit.studioSku ? reviewItems(creatives, creatives.find((c) => c.sku === kit.studioSku)?.account ?? "", kit.studioSku) : [];
  const shots = ids.map((id) => creatives.find((c) => c.id === id)!).filter(Boolean);
  const files = shots.flatMap((c) => c.images.map((url, i) => ({ url, name: `${kit.name}-${c.kind === "aplus" ? "aplus" : "image"}-${c.concept.slot}-${i + 1}` })));
  const review = kit.studioSku ? (ws.reviews ?? []).find((r) => r.sku === kit.studioSku) : undefined;
  const market = MARKETS.find((m) => m.code === kit.market);
  const plan = ninetyDayPlan(kit);
  const progress = kitProgress(plan, kit.launchDate ?? kit.at.slice(0, 10));
  const checks = beforeYouShip({ category: kit.category, market: kit.market, hasGtin: kit.hasGtin, hasBrandRegistry: kit.hasBrandRegistry, claims: kitText({ copy }) });
  const accounts = ws.amazon?.accounts ?? [];
  const live = kit.live ? accounts.find((a) => a.id === kit.live!.account) : undefined;
  const liveItem = live ? ws.amazon?.products?.[live.id]?.items.find((p) => p.sku === kit.live!.sku) : undefined;
  const candidates = !kit.live ? accounts.map((a) => ({ a, p: matchKit(kit, ws.amazon?.products?.[a.id]?.items ?? []) })).filter((x) => x.p) : [];
  return (
    <article className="lk-kit">
      <header className="lk-head">
        <div>
          <h2>{kit.name}</h2>
          <p className="muted">{market ? `${market.flag} ${market.name}` : kit.market}{kit.launchDate ? `, launching ${fmtDate(kit.launchDate)}` : ""}{kit.price ? `, $${kit.price.toFixed(2)}` : ""}{kit.what ? `. ${kit.what}` : ""}</p>
        </div>
        <div className="lk-tools lk-noprint">
          <Link className="btn ghost small" href={`/w/${token}/launch-kit?kit=${kit.id}&edit=1`}>Edit</Link>
          <PrintButton />
          <DeleteKit token={token} id={kit.id} />
        </div>
      </header>

      <section className="lk-live lk-noprint" aria-label="Put it live">
        {kit.live && liveItem ? (
          <>
            <p><b>This kit belongs to {liveItem.title || liveItem.sku}.</b> Put the title, bullets and search terms on it from the Products page, one tap each, with Undo; then the images and A+ page from the image studio, and the launch campaigns.</p>
            <div className="lk-tools">
              <Link className="btn small" href={`/w/${token}/products?account=${kit.live.account}&kit=${kit.id}`}>Put your kit live</Link>
              <Link className="btn ghost small" href={`/w/${token}/images?account=${kit.live.account}&sku=${encodeURIComponent(kit.live.sku)}`}>Images and A+</Link>
              <LinkKit token={token} id={kit.id} label="Not this product" unlink />
            </div>
          </>
        ) : candidates.length ? (
          candidates.map(({ a, p }) => (
            <p key={a.id}><b>Is this your product on Amazon?</b> {p!.title || p!.sku} ({p!.sku}). <LinkKit token={token} id={kit.id} account={a.id} sku={p!.sku} label="Yes, this is it" /></p>
          ))
        ) : accounts.length ? (
          <p className="fine">When this product shows up in your connected account, Rocco matches it here so you can put the kit live.</p>
        ) : (
          <p className="fine">When your product is on Amazon, <Link href={`/w/${token}`}>connect your account</Link> and Rocco puts the kit on it after your yes.</p>
        )}
      </section>

      <section className="lk-sec">
        <h3>Your listing</h3>
        {copy?.title || copy?.bullets?.length ? (
          <div className="lk-copy">
            {copy.title && <p className="lk-title">{copy.title}</p>}
            {!!copy.bullets?.length && <ul>{copy.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
            {copy.searchTerms && <p className="fine">Search terms: {copy.searchTerms}</p>}
          </div>
        ) : (
          <p className="fine">No copy yet. In the image studio, leave the link empty and tap &ldquo;Write it for me&rdquo;, then pick that product in this kit.</p>
        )}
        {shots.length > 0 && (
          <div className="lk-shots">
            {shots.map((c) => c.images.slice(0, 1).map((u) => <img key={c.id} src={u} alt={c.concept.title} loading="lazy" />))}
          </div>
        )}
        <div className="lk-tools lk-noprint">
          <Link className="btn small" href={`/w/${token}/images?link=1`}>{shots.length ? "Make more images" : "Make the listing and images"}</Link>
          {files.length > 0 && <DownloadAll files={files} zipName={`${kit.name}-launch-kit`} label="Download all images" className="btn ghost small" />}
          {review ? <a className="btn ghost small" href={reviewPath(ws.id, review.key)} target="_blank" rel="noreferrer">Open the review link</a>
            : kit.studioSku ? <span className="fine">Make a review link in the image studio (Share with your team) to send this to a partner or manufacturer.</span> : null}
        </div>
      </section>

      <section className="lk-sec">
        <h3>Your first 90 days</h3>
        <WhereYouAre progress={progress} />
        <PlanGlance bids={launchBids(kit)} steps={plan} />
        <NinetyDays steps={plan} today={progress.before ? undefined : progress.day} done={kit.done} tick={{ token, kit: kit.id }} />
      </section>

      <section className="lk-sec">
        <h3>Before you ship</h3>
        <BeforeYouShip checks={checks} />
      </section>
    </article>
  );
}
