import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteRocco } from "@/components/dash/DeleteRocco";
import { closeBlocker } from "@/lib/account";
import { accessOf } from "@/lib/access";
import { acctLabel } from "@/lib/health";
import { agencyAddUrl, hireUrl } from "@/lib/paywall";
import { slotState } from "@/lib/accounts";
import { AGENCY, tierOf } from "@/lib/tier";
import { AgencyName } from "@/components/dash/AgencyName";
import { getStore } from "@/lib/store";
import { actor, displayName, peopleOf, roleOf } from "@/lib/team";
import { loadWorkspace } from "@/lib/workspace";
import { ControlsCard } from "@/components/dash/ControlsCard";
import { AgencyCard } from "@/components/dash/AgencyCard";
import { emailOn } from "@/lib/email";
import { ModeQuestion } from "@/components/dash/ModeQuestion";
import { modeOf } from "@/lib/modes";
import { ruleActivity, rulesOf } from "@/lib/controls";
import { allows, personRole } from "@/lib/roles";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account · Rocco", robots: { index: false, follow: false } };

const day = (d?: string) => (d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

/** Who's signed in, plan and billing, team and accounts, help, sign out, delete. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const me = await actor();
  const role = me ? roleOf(ws, me.email) : null;
  const access = accessOf(ws);
  const people = peopleOf(ws);
  const accounts = ws.amazon?.accounts ?? [];
  const cancelled = /cancel/i.test(ws.subStatus ?? "");
  const agency = tierOf(ws) === "agency";
  const slots = slotState(ws);
  const rules = rulesOf(ws);
  const activity = ruleActivity(await store.listActions(ws.id), rules);
  const canEdit = allows(me ? personRole(ws, me.email) ?? "link" : "link", "approve", !!ws.signInRequired);
  const addLinks = agency ? [5, 10, 25].map((n) => ({ n, url: agencyAddUrl(ws, n) })).filter((l): l is { n: number; url: string } => !!l.url) : [];
  return (
    <section className="ps-page acc">
      <h1>Account</h1>

      <div className="acc-card">
        <h2>You</h2>
        {me ? <p>Signed in as <b>{me.email}</b>{role ? <> · {role === "owner" ? "Owner" : "Teammate"}</> : " · not on this team"}</p>
          : <p>Not signed in. <a href="/api/auth/google?intent=signin" rel="nofollow">Sign in with Google</a> to approve changes under your name.</p>}
        <form action="/api/auth/signout" method="post"><button className="btn ghost small">Sign out</button></form>
      </div>

      <div className="acc-card">
        <h2>Plan &amp; billing</h2>
        {access === "audit" ? <p>Free first look (read-only): nothing changes in Amazon. <a href={hireUrl(ws)}>Start Rocco</a> and approve your first change.</p> : access === "none" ? <p>No active plan. <a href={hireUrl(ws)}>Hire Rocco</a></p> : (
          <>
            <p>{agency && <><b>{AGENCY.name}</b> · {ws.seats ?? AGENCY.minSeats} Amazon accounts · </>}<b>{ws.plan === "monthly" ? "Monthly" : ws.plan === "annual" ? "Yearly" : "Active"}</b>{access === "trial" ? " · trial" : ""}{ws.comp ? " · complimentary" : ""}</p>
            {ws.paidUntil && <p className="fine">{cancelled ? "Cancelled: works until" : "Paid through"} {day(ws.paidUntil)}{ws.hiredAt ? ` · hired ${day(ws.hiredAt)}` : ""}</p>}
          </>
        )}
        <p className="fine">Receipts and invoices: in your Dodo Payments email. To cancel, use the link in that email or write to <a href="mailto:human@rocco.works">human@rocco.works</a> from the email you paid with. <Link href="/help/cancel">How cancelling works</Link></p>
      </div>

      <div className="acc-card">
        <h2>Team &amp; Amazon accounts</h2>
        <p>{people.length} {people.length === 1 ? "person" : "people"}: {people.map((p) => displayName(ws, p.email)).join(", ") || "just you"}</p>
        <p>{accounts.length ? accounts.map((a) => acctLabel(a)).join(" · ") : "No Amazon account connected yet."}</p>
        {agency && (
          <>
            {/* Rocco Agency: accounts used vs seats paid for; more seats = a checkout for more accounts (lib/paywall.ts agencyAddUrl). */}
            <p><b>{slots.used} of {slots.limit} accounts used</b>{slots.held ? ` (${slots.held} freeing up)` : ""}.</p>
            {access !== "none" && access !== "audit" && (
              <p className="fine">{slots.canAdd ? "Need more?" : "All in use."} {addLinks.length ? addLinks.map((l, i) => <span key={l.n}>{i ? " · " : ""}<a href={l.url}>Add {l.n} accounts</a></span>) : <>Email <a href="mailto:human@rocco.works">human@rocco.works</a> to add more.</>}{addLinks.length ? " (a second agency subscription, same billing, priced at your new total's tier)." : ""}</p>
            )}
            {role === "owner" && <AgencyName token={token} name={ws.agencyName ?? ""} />}
          </>
        )}
        <Link className="btn ghost small" href={`/w/${token}#settings`}>Team, accounts, goals &amp; messages →</Link>
      </div>

      <div className="acc-card"><ModeQuestion compact token={token} current={modeOf(ws)} accounts={accounts.map((a) => ({ id: a.id, name: a.name, mode: a.mode }))} /></div>

      {access !== "none" && access !== "audit" && (agency || ws.accountMode === "agency") && canEdit && <AgencyCard token={token} owner={role === "owner"} emailOn={emailOn()} brand={{ name: ws.whiteLabel?.name ?? ws.agencyName, logoUrl: ws.whiteLabel?.logoUrl, color: ws.whiteLabel?.color }} accounts={accounts.map((a) => ({ id: a.id, name: a.name, schedule: ws.clientReports?.[a.id] ?? null, portal: !!ws.portals?.[a.id] }))} />}

      {access !== "none" && access !== "audit" && <ControlsCard token={token} accounts={accounts.map((a) => ({ id: a.id, name: a.name, pausedAt: a.pausedAt, pausedBy: a.pausedBy }))} rules={rules} activity={activity} canEdit={canEdit} />}

      <div className="acc-card">
        <h2>Help</h2>
        <p><Link href="/help">Help centre</Link> · <a href="mailto:human@rocco.works">Email a human</a> (usually answered the same day) · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link></p>
      </div>

      {role === "owner" && (
        <div className="acc-card acc-danger">
          <h2>Delete my Rocco</h2>
          <p className="fine">Closes this Rocco for you and your whole team.</p>
          <DeleteRocco token={token} blocked={closeBlocker(ws)} />
        </div>
      )}
    </section>
  );
}
