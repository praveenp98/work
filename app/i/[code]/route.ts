import { getStore } from "@/lib/store";
import { readLink } from "@/lib/agency/links";
import { brandOf, safeColor, safeLogo } from "@/lib/agency/report";
import { createInvite, datadoeOn } from "@/lib/datadoe";
import { hasAccess } from "@/lib/access";
import { slotState } from "@/lib/accounts";
import { spend } from "@/lib/security";
import { trackerTag } from "@/lib/tracker";

/**
 * Client invite: /i/<signed code>. An agency sends it to a client; the client connects their Amazon straight into the
 * agency's Rocco (through DataDoe, read and write, every change still approved by the agency). The page carries the
 * agency's brand only. /i/done is where the client lands afterwards. Links last 14 days; a new link revokes old ones.
 */
export const dynamic = "force-dynamic";

const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const page = (title: string, body: string, color: string, logo?: string, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${h(title)}</title>${trackerTag()}
<style>body{font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;margin:0;background:#f7f7f5;color:#1b1b1b}header{background:${color};color:#fff;padding:18px 22px;display:flex;gap:12px;align-items:center}header img{height:36px;background:#fff;border-radius:6px;padding:4px}main{max-width:560px;margin:30px auto;padding:0 20px}button{background:${color};color:#fff;border:0;border-radius:10px;padding:12px 18px;font:inherit;cursor:pointer}.f{color:#666;font-size:14px}</style></head>
<body><header>${logo ? `<img src="${h(logo)}" alt="">` : ""}<b>${h(title)}</b></header><main>${body}</main></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });

async function load(code: string) {
  const store = getStore();
  if (code === "done" || !store) return null;
  const d = readLink("invite", code);
  if (!d) return null;
  const ws = await store.getWorkspaceById(d.ws);
  if (!ws || ws.clientInvite?.v !== d.v) return null;
  return { store, ws };
}

const gone = () => page("Link expired", `<p>This link has expired or was replaced. Ask your account manager for a new one.</p>`, "#444", undefined, 404);

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (code === "done") {
    const q = new URL(req.url).searchParams;
    const ws = q.get("w") ? await getStore()?.getWorkspaceById(q.get("w")!) : null;
    const b = ws ? brandOf(ws) : { agency: "Your account team", color: "#444", logoUrl: undefined };
    const ok = q.get("state") === "connected";
    return page(b.agency, ok ? `<h1>Connected. Thank you.</h1><p>${h(b.agency)} can now see your Amazon account. Nothing changes in it without their approval, and every change is logged.</p><p class="f">You can close this page.</p>` : `<h1>That didn't connect</h1><p>Amazon said: ${h((q.get("state") ?? "").replace(/_/g, " ").slice(0, 80))}. Open the link from your account manager again to retry.</p>`, safeColor(b.color), safeLogo(b.logoUrl));
  }
  const x = await load(code);
  if (!x) return gone();
  const b = brandOf(x.ws);
  return page(b.agency, `<h1>Connect your Amazon account to ${h(b.agency)}</h1>
<p>You'll sign in to Amazon (Seller Central, then Amazon Ads) and approve access for ${h(b.agency)}'s account tools. Your password is never shared.</p>
<ul><li>Nothing changes in your account without ${h(b.agency)}'s approval, and every change is logged with who approved it.</li><li>You can disconnect at any time.</li><li>Your data isn't used to train AI models.</li></ul>
<form method="post"><button>Connect Amazon</button></form>`, safeColor(b.color), safeLogo(b.logoUrl));
}

export async function POST(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const x = await load(code);
  if (!x) return gone();
  const { store, ws } = x;
  const b = brandOf(ws);
  const fail = (msg: string) => page(b.agency, `<p>${h(msg)}</p>`, safeColor(b.color), safeLogo(b.logoUrl), 400);
  if (!hasAccess(ws) || !datadoeOn()) return fail(`${b.agency} can't add accounts right now. Please let them know.`);
  if (!slotState(ws).canAdd) return fail(`${b.agency} has no free account slots right now. Please let them know.`);
  if (!(await spend(store, ws, "invite"))) return fail("Too many tries. Please wait an hour and try again.");
  try {
    const inv = await createInvite(ws.id, { name: b.agency });
    ws.amazon = { ...(ws.amazon ?? {}), accounts: ws.amazon?.accounts ?? [], invite: { id: inv.id, url: inv.invitationUrl, expiresAt: inv.expiresAt, client: true } };
    await store.saveWorkspace(ws);
    return new Response(null, { status: 303, headers: { location: inv.invitationUrl } });
  } catch {
    return fail("Amazon's connection service didn't answer. Try again in a minute.");
  }
}
