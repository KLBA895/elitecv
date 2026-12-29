import { MARKETS, type Market, type Language } from "./markets";
import { getPriceCents, type PriceKey } from "./pricing";
import {
  PLAN_KEYS,
  ADDON_KEYS,
  getAvailableAddons,
  type PlanKey,
  type AddonKey,
} from "./products";

export type PaymentChannel = "stripe" | "directTwint";

export interface OrderPricingInput {
  market: Market;
  plan: PlanKey;
  documentLanguage?: Language;
  addons?: readonly AddonKey[];
  coverLetterLanguage?: Language;
  referenceCount?: number;
  paymentChannel?: PaymentChannel;
}

export interface OrderLine {
  key: PriceKey;
  quantity: number;
  unitAmountCents: number;
  totalCents: number;
}

export function calculateOrderPrice(input: OrderPricingInput) {
  const {
    market,
    plan,
    documentLanguage = "de",
    coverLetterLanguage,
    paymentChannel = "stripe",
  } = input;

  if (!Object.prototype.hasOwnProperty.call(MARKETS, market)) {
    throw new Error("Ungültiger Markt.");
  }

  if (!PLAN_KEYS.includes(plan)) {
    throw new Error("Ungültiges Paket.");
  }

  if (documentLanguage !== "de" && documentLanguage !== "en") {
    throw new Error("Ungültige Dokumentsprache.");
  }

  if (paymentChannel !== "stripe" && paymentChannel !== "directTwint") {
    throw new Error("Ungültige Zahlungsart.");
  }

  if (paymentChannel === "directTwint" && market !== "CH") {
    throw new Error("Direktes TWINT ist nur für die Schweiz verfügbar.");
  }

  const requestedAddons = [...new Set(input.addons ?? [])];
  const chPremium = market === "CH" && plan === "premium";
  if (chPremium && !requestedAddons.includes("coverLetterSingle") && !requestedAddons.includes("coverLetterBilingual")) {
    requestedAddons.push("coverLetterSingle");
  }
  const effectiveCoverLetterLanguage = chPremium ? coverLetterLanguage ?? documentLanguage : coverLetterLanguage;

  if (requestedAddons.some((addon) => !ADDON_KEYS.includes(addon))) {
    throw new Error("Ungültige Zusatzleistung.");
  }

  const availableAddons = getAvailableAddons(plan, market);
  const addons = requestedAddons.filter(
    (addon) => availableAddons.includes(addon)
  );

  const hasSingleLetter = addons.includes("coverLetterSingle");
  const hasBilingualLetter = addons.includes("coverLetterBilingual");

  if (hasSingleLetter && hasBilingualLetter) {
    throw new Error("Bitte nur eine Motivationsschreiben-Option auswählen.");
  }

  if (
    hasSingleLetter &&
    effectiveCoverLetterLanguage !== "de" &&
    effectiveCoverLetterLanguage !== "en"
  ) {
    throw new Error("Bitte die Sprache des Motivationsschreibens auswählen.");
  }

  const coverLetterLanguages: Language[] = hasBilingualLetter
    ? ["de", "en"]
    : hasSingleLetter && effectiveCoverLetterLanguage
      ? [effectiveCoverLetterLanguage]
      : [];

  const referenceCount = addons.includes("referenceAnalysis")
    ? input.referenceCount ?? 1
    : 0;

  if (
    addons.includes("referenceAnalysis") &&
    (!Number.isSafeInteger(referenceCount) || referenceCount < 1)
  ) {
    throw new Error("Ungültige Anzahl Arbeitszeugnisse.");
  }

  const lines: OrderLine[] = [];

  function addLine(key: PriceKey, quantity = 1) {
    const unitAmountCents = getPriceCents(market, key);
    const totalCents = unitAmountCents * quantity;

    if (
      !Number.isSafeInteger(unitAmountCents) ||
      unitAmountCents < 0 ||
      !Number.isSafeInteger(totalCents)
    ) {
      throw new Error("Ungültiger Preis.");
    }

    lines.push({ key, quantity, unitAmountCents, totalCents });
  }

  addLine(plan);

  const isGenerator =
    plan === "generatorProfessional" ||
    plan === "generatorExecutive";

  if (isGenerator && documentLanguage === "en") {
    addLine("generatorEnglish");
  }

  for (const addon of addons) {
    if (chPremium && addon === "coverLetterSingle") continue;
    if (chPremium && addon === "coverLetterBilingual") {
      lines.push({key:addon,quantity:1,unitAmountCents:5900,totalCents:5900});
      continue;
    }
    addLine(addon, addon === "referenceAnalysis" ? referenceCount : 1);
  }

  const subtotalCents = lines.reduce(
    (sum, line) => sum + line.totalCents,
    0
  );

  if (!Number.isSafeInteger(subtotalCents)) {
    throw new Error("Ungültiger Gesamtbetrag.");
  }

  // CHF 9 discount for the Swiss manual TWINT premium bundle.
  const discountCents: number =
    market === "CH" &&
    paymentChannel === "directTwint" &&
    plan === "premium" &&
    hasBilingualLetter
      ? 900
      : 0;

  return {
    market,
    currency: MARKETS[market].currency,
    plan,
    documentLanguage,
    paymentChannel,
    addons,
    coverLetterLanguages,
    referenceCount,
    lines,
    subtotalCents,
    discountCents,
    totalCents: subtotalCents - discountCents,
  };
}

export function formatMarketPrice(
  market: Market,
  amountCents: number
): string {
  const config = MARKETS[market];

  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.currency,
    currencyDisplay: "code",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amountCents / 100);
}
