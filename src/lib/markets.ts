export type Market = "CH" | "DE" | "AT";
export type Language = "de" | "en";
export type Currency = "CHF" | "EUR";

export interface MarketConfig {
  locale: string;
  currency: Currency;
  country: string;
  domain: string;
  baseUrl: string;
}

export const MARKETS: Record<Market, MarketConfig> = {
  CH: {
    locale: "de-CH",
    currency: "CHF",
    country: "Switzerland",
    domain: "elitecv.ch",
    baseUrl: "https://www.elitecv.ch",
  },

  DE: {
    locale: "de-DE",
    currency: "EUR",
    country: "Germany",
    domain: "elitecv.de",
    baseUrl: "https://www.elitecv.de",
  },

  AT: {
    locale: "de-AT",
    currency: "EUR",
    country: "Austria",
    domain: "elitecv.at",
    baseUrl: "https://www.elitecv.at",
  },
};

export function getMarketFromHost(
  host: string | null | undefined
): Market | null {
  const hostname = (host ?? "")
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");

  switch (hostname) {
    case "elitecv.ch":
    case "www.elitecv.ch":
      return "CH";

    case "elitecv.de":
    case "www.elitecv.de":
      return "DE";

    case "elitecv.at":
    case "www.elitecv.at":
      return "AT";

    default:
      return null;
  }
}