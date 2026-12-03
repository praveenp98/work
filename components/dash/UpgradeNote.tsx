/** On a Rocco Reseller team's dashboard, in place of a Hire Rocco feature: a small note and the upgrade link. */
export function UpgradeNote({ what, url }: { what: string; url: string }) {
  return (
    <p className="up-note">
      <span aria-hidden>✨</span> <b>{what}</b>: included in Hire Rocco. <a href={url}>Upgrade →</a>
    </p>
  );
}
