import type { Market } from "./markets";

// Alle Beträge in Rappen bzw. Eurocent.
const CH_PRICES = {
  basic: 7900,
  generatorProfessional: 9900,
  generatorExecutive: 14900,
  professional: 17900,
  premium: 24900,
  elite: 39900,
  linkedin: 11900,
  linkedinCheck: 5900,
  interviewPreparation: 11900,
  interviewSimulation: 9900,
  interviewSimulationAnalysis: 19900,
  interviewBundle: 26900,
  coverLetterSingle: 6900,
  coverLetterBilingual: 8900,
  translation: 5900,
  referenceAnalysis: 3900,
  express: 5900,
  generatorEnglish: 2900,
};

export type PriceKey = keyof typeof CH_PRICES;
type MarketPrices = Record<PriceKey, number>;

export const PRICES: Record<Market, MarketPrices> = {
  CH: { ...CH_PRICES },

  DE: {
    basic: 5900,
    generatorProfessional: 3900,
    generatorExecutive: 6900,
    professional: 14900,
    premium: 21900,
    elite: 34900,
    linkedin: 9900,
    linkedinCheck: 4900,
    interviewPreparation: 9900,
    interviewSimulation: 8900,
    interviewSimulationAnalysis: 17900,
    interviewBundle: 23900,
    coverLetterSingle: 5900,
    coverLetterBilingual: 7900,
    translation: 4900,
    referenceAnalysis: 3500,
    express: 4900,
    generatorEnglish: 1900,
  },

  AT: {
    basic: 5900,
    generatorProfessional: 3900,
    generatorExecutive: 6900,
    professional: 14900,
    premium: 21900,
    elite: 34900,
    linkedin: 9900,
    linkedinCheck: 4900,
    interviewPreparation: 9900,
    interviewSimulation: 8900,
    interviewSimulationAnalysis: 17900,
    interviewBundle: 23900,
    coverLetterSingle: 5900,
    coverLetterBilingual: 7900,
    translation: 4900,
    referenceAnalysis: 3500,
    express: 4900,
    generatorEnglish: 1900,
  },
};

export function getPriceCents(
  market: Market,
  key: PriceKey
): number {
  return PRICES[market][key];
}

// Geplante Angebote. Noch nicht im Checkout verfügbar.
export const FUTURE_PRICES: Record<
  Market,
  { aiInterview: number; aiInterviewReport: number }
> = {
  CH: { aiInterview: 5900, aiInterviewReport: 9900 },
  DE: { aiInterview: 5900, aiInterviewReport: 9900 },
  AT: { aiInterview: 5900, aiInterviewReport: 9900 },
};
