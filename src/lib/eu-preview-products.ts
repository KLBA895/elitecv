import type { Market } from "./markets";
import type { PriceKey } from "./pricing";
import {
  getProductForMarket as baseProduct,
  getIncludedAddons as baseIncluded,
  getAvailableAddons as baseAvailable,
  type PlanKey,
} from "./products";
export { PRODUCTS, PLAN_KEYS, ADDON_KEYS, type PlanKey, type AddonKey } from "./products";

// Provisional EU preview price; independent of the Swiss live catalogue.
export const EU_PREMIUM_SECOND_LETTER_CENTS = 4900;
export function getProductForMarket(market: Market, key: PriceKey) {
  const product = baseProduct("CH", key);
  if (key !== "premium" || market === "CH") return product;
  const amount = new Intl.NumberFormat("de-DE", {style:"currency",currency:"EUR",maximumFractionDigits:0}).format(EU_PREMIUM_SECOND_LETTER_CENTS / 100);
  return {...product, note:{
    de:`Zweite Sprachversion des Schreibens + ${amount}. LinkedIn-Check und CV-Übersetzung optional.`,
    en:`Second language version of the letter + EUR ${EU_PREMIUM_SECOND_LETTER_CENTS / 100}. LinkedIn check and CV translation optional.`,
  }};
}
export function getIncludedAddons(plan: PlanKey, _market?: Market) {
  return baseIncluded(plan, "CH");
}
export function getAvailableAddons(plan: PlanKey, _market?: Market) {
  return baseAvailable(plan, "CH");
}
