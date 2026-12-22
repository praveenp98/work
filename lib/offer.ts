/**
 * One schema.org Offer with its billing period (fix plan P2-13: a yearly per-account price without a period reads as
 * monthly to a parser). `per` = "P1Y" yearly, "P1M" monthly, undefined = one-time.
 */
export function offer(name: string, cents: number, url: string, per?: "P1Y" | "P1M", unit?: string) {
  const price = (cents / 100).toFixed(2);
  return {
    "@type": "Offer", name, price, priceCurrency: "USD", url,
    ...(per ? { priceSpecification: { "@type": "UnitPriceSpecification", price, priceCurrency: "USD", billingDuration: per, ...(unit ? { unitText: unit } : {}) } } : {}),
  };
}
