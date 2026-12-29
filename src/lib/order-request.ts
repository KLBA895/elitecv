import type { Language, Market } from "./markets";
import { MARKET_TERMS } from "./market-content";
import { PLAN_KEYS, ADDON_KEYS, getProductForMarket, type PlanKey, type AddonKey } from "./products";
import { calculateOrderPrice, type PaymentChannel } from "./order-pricing";

/** Identifies the new offer model; persist with future orders and price snapshots. */
export const ORDER_CATALOG_VERSION = "dach-2027-v1";
export function getOrderCatalogVersion(market: Market) {
  return market === "CH" ? "ch-2027-v2" : ORDER_CATALOG_VERSION;
}

const ALLOWED_FIELDS = new Set([
  "plan",
  "interfaceLanguage",
  "documentLanguage",
  "addons",
  "coverLetterLanguage",
  "referenceCount",
  "paymentChannel",
]);

export interface OrderSelection {
  plan: PlanKey;
  interfaceLanguage: Language;
  documentLanguage: Language;
  addons: AddonKey[];
  coverLetterLanguage?: Language;
  referenceCount?: number;
  paymentChannel: PaymentChannel;
}

function isLanguage(value: unknown): value is Language {
  return value === "de" || value === "en";
}

function isPlan(value: unknown): value is PlanKey {
  return typeof value === "string" && (PLAN_KEYS as readonly string[]).includes(value);
}

function isAddon(value: unknown): value is AddonKey {
  return typeof value === "string" && (ADDON_KEYS as readonly string[]).includes(value);
}

/**
 * Validate untrusted browser input. Only selection fields are accepted.
 * Market, currency, amounts and discounts must be determined on the server.
 */
export function parseOrderSelection(value: unknown): OrderSelection {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Ungültige Bestellauswahl.");
  }
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !ALLOWED_FIELDS.has(key))) {
    throw new Error("Nicht erlaubte Bestellfelder.");
  }
  if (!isPlan(input.plan)) throw new Error("Ungültiges Paket.");
  if (!isLanguage(input.interfaceLanguage) || !isLanguage(input.documentLanguage)) {
    throw new Error("Ungültige Sprache.");
  }
  if (!Array.isArray(input.addons) || !input.addons.every(isAddon)) {
    throw new Error("Ungültige Zusatzleistungen.");
  }
  if (input.paymentChannel !== "stripe" && input.paymentChannel !== "directTwint") {
    throw new Error("Ungültige Zahlungsart.");
  }

  const addons = [...new Set(input.addons as AddonKey[])];

  if (addons.includes("coverLetterSingle") && addons.includes("coverLetterBilingual")) {
    throw new Error("Nur eine Motivationsschreiben-Option auswählen.");
  }
  if (input.coverLetterLanguage !== undefined && !isLanguage(input.coverLetterLanguage)) {
    throw new Error("Ungültige Sprache des Motivationsschreibens.");
  }
  if (addons.includes("coverLetterSingle") && !isLanguage(input.coverLetterLanguage)) {
    throw new Error("Bitte die Sprache des Motivationsschreibens auswählen.");
  }

  const referenceCount = input.referenceCount;
  if (addons.includes("referenceAnalysis") &&
      (typeof referenceCount !== "number" || !Number.isSafeInteger(referenceCount) || referenceCount < 1)) {
    throw new Error("Ungültige Anzahl Arbeitszeugnisse.");
  }

  return {
    plan: input.plan,
    interfaceLanguage: input.interfaceLanguage,
    documentLanguage: input.documentLanguage,
    addons,
    coverLetterLanguage: addons.includes("coverLetterSingle") && isLanguage(input.coverLetterLanguage)
      ? input.coverLetterLanguage : undefined,
    referenceCount: addons.includes("referenceAnalysis") ? referenceCount as number : undefined,
    paymentChannel: input.paymentChannel,
  };
}

/** Use only a market determined from the actual request on the server. */
export function quoteOrderSelection(market: Market, body: unknown) {
  const selection = parseOrderSelection(body);
  const quote = calculateOrderPrice({ ...selection, market });
  return {
    ...quote,
    interfaceLanguage: selection.interfaceLanguage,
    catalogVersion: getOrderCatalogVersion(market),
  };
}

/**
 * Prepare Stripe Checkout line items from the server calculation.
 * This function does NOT create a Stripe session, charge a card or write a database.
 * Direct manual TWINT must use a separate order/payment path.
 */
export function prepareStripeOrder(market: Market, body: unknown) {
  const quote = quoteOrderSelection(market, body);
  if (quote.paymentChannel !== "stripe" || quote.discountCents !== 0) {
    throw new Error("Direkte TWINT-Zahlungen sind im Stripe-Checkout nicht zulässig.");
  }

  const lineItems = quote.lines.map((line) => ({
    quantity: line.quantity,
    price_data: {
      currency: quote.currency.toLowerCase(),
      unit_amount: line.unitAmountCents,
      product_data: {
        name: line.key === "referenceAnalysis"
          ? MARKET_TERMS[market][quote.interfaceLanguage].referenceAnalysisName
          : getProductForMarket(market,line.key).name[quote.interfaceLanguage],
      },
    },
  }));

  return { quote, lineItems };
}
