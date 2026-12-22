import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { demoAllowed, seedDemo } from "@/lib/demo-seed";

/** Local filming only (scripts/demo.sh): makes the made-up Oakline Kitchen workspace and opens its dashboard. */
export async function GET(req: Request) {
  const store = getStore();
  if (!demoAllowed(store)) return NextResponse.json({ error: "Not available." }, { status: 404 });
  const { token, loaded } = await seedDemo(store);
  if (new URL(req.url).searchParams.get("json")) return NextResponse.json({ token, url: `/w/${token}`, loaded });
  return NextResponse.redirect(new URL(`/w/${token}`, req.url), 303);
}
