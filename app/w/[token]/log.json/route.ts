import { logDownload } from "@/lib/log-download";

/** The merged change log as JSON (same filters as /w/<token>/log). */
export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return logDownload(req, (await params).token, "json");
}
