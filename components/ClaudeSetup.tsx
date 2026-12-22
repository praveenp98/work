import { CONNECTOR_SHARED, CONNECTOR_SIGNED_IN, SKILL_FILE } from "@/lib/claude-prompts";

/** The 3 setup steps shared by every "run it in Claude" free check page. */
export function ClaudeSetup() {
  return (
    <ol className="cp-setup">
      <li><b>Turn on Rocco in Claude:</b> Settings → Connectors → Add custom connector → paste <code>{CONNECTOR_SIGNED_IN}</code> → Connect → sign in with Google.</li>
      <li><b>Connect your Amazon account</b> with the link Claude gives you the first time you ask. It&apos;s free and read-only: Rocco can&apos;t change anything until you pick a plan and approve a change.</li>
      <li><b>Optional, add the skill:</b> download <a href={SKILL_FILE} download>rocco-amazon-check.zip</a> and upload it in Claude under Settings → Skills, so Claude runs these checks the same way every time.</li>
      <li className="fine">Rather not sign in? Add <code>{CONNECTOR_SHARED}</code> instead. It has no memory and can&apos;t change anything, and it checks data your other Amazon connector pulls (the last prompt below).</li>
    </ol>
  );
}
