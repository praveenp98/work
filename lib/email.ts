/**
 * Transactional email through Resend's REST API (plain fetch, no SDK). Off unless RESEND_API_KEY and EMAIL_FROM are
 * set. Used only for mail a team asked for (an agency's weekly client report); never for leads or marketing
 * (CLAUDE.md: ask Praveen before any email to leads).
 */
export const emailOn = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export interface Mail { to: string[]; subject: string; html: string; fromName?: string; replyTo?: string; attachments?: { filename: string; content: Buffer }[] }

export async function sendEmail(m: Mail): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!emailOn()) return { ok: false, error: "email off" };
  const from = process.env.EMAIL_FROM!;
  // The sender's display name is the agency's (white-label); the address stays the verified sending domain.
  const addr = from.match(/<([^>]+)>/)?.[1] ?? from;
  const name = (m.fromName ?? "").replace(/["<>\r\n]/g, "").slice(0, 60);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: name ? `${name} <${addr}>` : from,
      to: m.to.slice(0, 10),
      subject: m.subject.slice(0, 200),
      html: m.html,
      ...(m.replyTo ? { reply_to: m.replyTo } : {}),
      ...(m.attachments?.length ? { attachments: m.attachments.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })) } : {}),
    }),
  }).catch((e) => ({ ok: false, status: 0, json: async () => ({ message: String(e) }) }) as unknown as Response);
  const b = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  return res.ok ? { ok: true, id: b.id } : { ok: false, error: b.message ?? `HTTP ${res.status}` };
}
