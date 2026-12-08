import { NextResponse } from "next/server";
import { hasAccess } from "@/lib/access";
import { allow } from "@/lib/human";
import { cleanRead, coverage, deleteInvoiceFile, INVOICE_MAX_BYTES, INVOICE_MAX_KEPT, INVOICE_TYPES, invoiceProblems, matchItems, newInvoice, readInvoice, saveInvoiceFile, type Invoice } from "@/lib/invoices";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { approvedBy } from "@/lib/team";
import { can } from "@/lib/tier";
import { trackServer } from "@/lib/track-server";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Invoice vault (lib/invoices.ts). Read-only for Amazon: nothing here touches the seller's Amazon account.
 *  multipart { t, account, file }            save privately → Claude reads it → lines matched to the seller's ASINs
 *  { op: "list" }                            invoices + per-ASIN coverage for this account
 *  { op: "match", id, line, asin|null }      the seller matches (or unmatches) one line by hand
 *  { op: "delete", id }                      removes the record and the file
 */
export const maxDuration = 120;

type Body = { t?: string; account?: string; op?: string; id?: string; line?: number; asin?: string | null };

const view = (list: Invoice[], now = new Date()) => list.map((i) => ({ ...i, problems: invoiceProblems(i, now) }));

export async function POST(req: Request) {
  const multipart = (req.headers.get("content-type") ?? "").startsWith("multipart/");
  const form = multipart ? await req.formData().catch(() => null) : null;
  const b: Body = form ? { t: String(form.get("t") ?? ""), account: String(form.get("account") ?? ""), op: "upload" } : ((await req.json().catch(() => ({}))) as Body);
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws) || !can(ws, "invoices")) return NextResponse.json({ ok: false, error: "The invoice vault comes with every Rocco plan." }, { status: 402 });
  const account = ws.amazon?.accounts?.find((a) => a.id === b.account) ?? ws.amazon?.accounts?.[0];
  if (!account) return NextResponse.json({ ok: false, error: "Connect an Amazon account first." }, { status: 400 });
  if (!allow(`invoices:${ws.id}`, 120, 10 * 60_000)) return NextResponse.json({ ok: false, error: "That's a lot of requests. Give it a minute." }, { status: 429 });
  const amz = ws.amazon!; // an account exists, so amazon does
  const all = (amz.invoices ??= []);
  const mine = () => (amz.invoices ?? []).filter((i) => i.account === account.id);
  const products = amz.products?.[account.id]?.items ?? [];
  const reply = () => NextResponse.json({ ok: true, invoices: view(mine()).reverse(), coverage: coverage(mine(), products) });

  if (b.op === "upload") {
    const f = form?.get("file");
    if (!(f instanceof File)) return NextResponse.json({ ok: false, error: "Choose a file." }, { status: 400 });
    const type = f.type === "image/jpg" ? "image/jpeg" : f.type;
    if (!(INVOICE_TYPES as readonly string[]).includes(type)) return NextResponse.json({ ok: false, error: `${f.name}: use a PDF, JPG or PNG.` }, { status: 400 });
    if (f.size > INVOICE_MAX_BYTES) return NextResponse.json({ ok: false, error: `${f.name} is over 10 MB.` }, { status: 400 });
    if (mine().length >= INVOICE_MAX_KEPT) return NextResponse.json({ ok: false, error: `You have ${INVOICE_MAX_KEPT} invoices stored. Delete old ones to add more.` }, { status: 400 });
    if (!(await spend(store, ws, "invoiceReads", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.invoiceReads }, { status: 429 });
    const bytes = await f.arrayBuffer();
    const path = await saveInvoiceFile(ws.id, bytes, type);
    if (!path) return NextResponse.json({ ok: false, error: "I couldn't save that file. Try again in a minute." }, { status: 503 });
    const by = (await approvedBy(ws)).replace(" · approved by ", "") || "the owner";
    const inv = newInvoice({ account: account.id, by, file: { path, type, name: f.name.replace(/[^\w .()-]/g, "").slice(0, 120) || "invoice", size: f.size } });
    const read = await readInvoice(bytes, type);
    if (!read) inv.error = "I couldn't read this file right now. Delete it and upload it again.";
    else {
      const { problem, ...facts } = cleanRead(read);
      Object.assign(inv, facts, { items: matchItems(facts.items, products) });
      if (problem) inv.error = problem; else inv.status = "read";
    }
    // `spend` re-reads the workspace; keep its limit stamps and add the invoice to the fresh copy.
    const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
    const famz = fresh.amazon ?? amz;
    (famz.invoices ??= []).push(inv);
    fresh.amazon = famz;
    await store.saveWorkspace(fresh);
    amz.invoices = famz.invoices;
    trackServer(ws.id, "invoice_uploaded", { status: inv.status, lines: inv.items.length, matched: inv.items.filter((i) => i.asin).length });
    return reply();
  }

  if (b.op === "list") return reply();

  const inv = mine().find((i) => i.id === b.id);
  if (!inv) return NextResponse.json({ ok: false, error: "That invoice isn't here any more." }, { status: 404 });

  if (b.op === "match") {
    const line = inv.items[Number(b.line)];
    const asin = b.asin ? String(b.asin).toUpperCase().replace(/[^A-Z0-9]/g, "") : null;
    if (!line) return NextResponse.json({ ok: false, error: "That line isn't on the invoice." }, { status: 400 });
    if (asin && !/^[A-Z0-9]{10}$/.test(asin)) return NextResponse.json({ ok: false, error: "An ASIN is 10 letters and numbers." }, { status: 400 });
    line.asin = asin;
    line.matchedBy = "you";
    await store.saveWorkspace(ws);
    return reply();
  }

  if (b.op === "delete") {
    await deleteInvoiceFile(inv.file.path);
    amz.invoices = all.filter((i) => i.id !== inv.id);
    await store.saveWorkspace(ws);
    return reply();
  }

  return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 });
}
