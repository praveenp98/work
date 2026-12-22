import { securityTxt } from "@/lib/vdp";

/** RFC 9116 security.txt: who to tell about a security issue, and the policy (/vdp). */
export const revalidate = 86400;
export function GET() {
  return new Response(securityTxt(), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } });
}
