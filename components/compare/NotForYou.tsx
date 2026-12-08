import { PRICE } from "@/lib/pricing";

/**
 * "Who Rocco isn't worth it for yet": the honest flip side on every compare page. Every Amazon account is welcome to the free
 * look (Dec 8): the honest test is whether the money found beats the price.
 */
export function NotForYou() {
  return (
    <section className="pr-sec">
      <h2>Who Rocco isn&apos;t worth it for yet</h2>
      <ul className="cmp-not">
        <li><b>Accounts where the money found doesn&apos;t beat the price.</b> Connect free and Rocco shows the dollar value of every fix before you pay. If it doesn&apos;t add up to more than {PRICE.perMonthAnnual} a month on the yearly plan, don&apos;t buy.</li>
        <li><b>Sellers who want a person to run the account.</b> Rocco is software only: no account manager, no calls, no done-for-you service. If you want a human agency, hire one.</li>
        <li><b>Sellers outside Amazon.</b> Rocco works on Amazon only (ads and Seller Central). It doesn&apos;t run Walmart, Shopify, TikTok Shop or other channels.</li>
        <li><b>Brand-new accounts with no sales or ad data yet.</b> Rocco works from your account&apos;s own numbers, so there is little for it to act on until you have a few weeks of data.</li>
      </ul>
    </section>
  );
}
