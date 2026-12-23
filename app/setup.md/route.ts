import { SITE } from "@/lib/site";
import { CONNECTOR_URL } from "@/lib/home-mcp";

/**
 * /setup.md: the page the home page's setup prompt points an AI assistant at ("Read rocco.works/setup.md and walk me
 * through it"). Plain Markdown, written for the assistant to follow with the person. Keep it true (docs: /connector).
 */
export const revalidate = 3600;
const BODY = `# Set up Rocco (for the AI assistant reading this)

Rocco is an MCP connector that runs a seller's Amazon account from this chat: ads, stock, listings, A+ pages and a log of every change. It reads real numbers, prepares fixes, and changes Amazon only after the person says yes. Walk the person through these steps one at a time, and wait for each to finish.

## 1. Add the connector

The connector URL is: ${CONNECTOR_URL}

- **Claude (web or desktop):** Settings → Connectors → Add custom connector. Name: Rocco. URL: the one above. Then Connect.
- **Claude Code:** run \`claude mcp add --transport http rocco ${CONNECTOR_URL}\`, then \`/mcp\` to sign in.
- **ChatGPT:** add it as a custom connector (developer mode) with the same URL.

You cannot add connectors yourself: tell the person exactly where to click, then ask them to tell you when it's done.

## 2. Sign in

Connecting opens Rocco's sign-in. The person signs in with Google. Rocco never asks for an Amazon password.

## 3. Connect Amazon

Call the \`todays_jobs\` tool. If no Amazon account is connected yet, it answers with the person's Rocco dashboard link: there they connect Seller Central and Amazon Ads through DataDoe, an Amazon-approved data partner, on Amazon's official APIs. Connecting is free, and the first look is read only. (\`workspace_link\` also gives that link.)

## 4. First question

Once Amazon is connected (the first data can take a few hours), call \`todays_jobs\` again and show the result: today's jobs ranked by money at stake, with the reason for each. Then offer the next steps the person can ask for:

- "Find the searches wasting money and prepare the negatives."
- "Did the changes from the last 30 days work?"
- "Rewrite my best seller's bullets from the searches that sell it."
- "What changed in my account this week, and who changed it?"

## Rules for you

- Never make a change in Amazon without the person's explicit yes. Use \`prepare_changes\` first, show the exact list, then \`make_changes\` only after the yes.
- Every change is logged and can be undone with \`undo_change\`.
- Don't invent numbers; use what the tools return.

More: ${SITE.url}/connector · Help: ${SITE.contactEmail}
`;
export function GET() {
  return new Response(BODY, { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
