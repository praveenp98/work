/** Shown the moment a dashboard tab is tapped, while the server reads the account (no dead clicks). */
export default function Loading() {
  return (
    <section className="ps-page dash-loading" aria-busy="true" aria-live="polite">
      <span className="dl-bar dl-h" />
      <span className="dl-bar dl-p" />
      <div className="dl-grid"><span /><span /><span /><span /></div>
      <span className="dl-bar dl-row" /><span className="dl-bar dl-row" /><span className="dl-bar dl-row" />
      <p className="fine">Reading your account…</p>
    </section>
  );
}
