import { calculateOrderPrice as swissRules, type OrderPricingInput } from "./order-pricing";
import { getPriceCents } from "./pricing";
import { EU_PREMIUM_SECOND_LETTER_CENTS } from "./eu-preview-products";
export { formatMarketPrice, type PaymentChannel, type OrderPricingInput } from "./order-pricing";

// Reuse the tested Swiss service-option rules, but never Swiss price values.
export function calculateOrderPrice(input: OrderPricingInput) {
  const market = input.market;
  if (market !== "DE" && market !== "AT") throw new Error("EU-Markt erforderlich.");
  if ((input.paymentChannel ?? "stripe") !== "stripe") throw new Error("Nur Stripe verfügbar.");
  if (input.plan === "generatorExecutive") throw new Error("Noch nicht verfügbar.");
  const rules = swissRules({...input, market:"CH",paymentChannel:"stripe"});
  const lines = rules.lines.map(line => {
    const unitAmountCents = input.plan === "premium" && line.key === "coverLetterBilingual"
      ? EU_PREMIUM_SECOND_LETTER_CENTS : getPriceCents(market,line.key);
    const totalCents = unitAmountCents * line.quantity;
    if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new Error("Ungültiger Preis.");
    return {...line,unitAmountCents,totalCents};
  });
  const subtotalCents = lines.reduce((sum,line)=>sum+line.totalCents,0);
  if (!Number.isSafeInteger(subtotalCents)) throw new Error("Ungültiger Gesamtbetrag.");
  return {...rules,market,currency:"EUR" as const,lines,subtotalCents,discountCents:0,totalCents:subtotalCents};
}
