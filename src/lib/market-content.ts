import type { Market, Language } from "./markets";

/**
 * Market = country conventions and terminology.
 * Language = German or English.
 * These settings are shared by the homepage, product display and future SEO.
 */
interface MarketTerms {
  country: string;
  locationPhrase: string;
  jobMarket: string;
  jobMarketLabel: string;
  applicationStandard: string;
  cvLabel: string;
  referenceAnalysisName: string;
  referenceUnit: string;
  referencePlural: string;
}

export const MARKET_TERMS: Record<Market, Record<Language, MarketTerms>> = {
  CH: {
    de: {
      country: "Schweiz",
      locationPhrase: "in der Schweiz",
      jobMarket: "Schweizer Arbeitsmarkt",
      jobMarketLabel: "Schweizer Arbeitsmarkt",
      applicationStandard: "Schweizer Bewerbungsstandard",
      cvLabel: "CV",
      referenceAnalysisName: "Arbeitszeugnisanalyse",
      referenceUnit: "pro Arbeitszeugnis",
      referencePlural: "Arbeitszeugnisse",
    },
    en: {
      country: "Switzerland",
      locationPhrase: "in Switzerland",
      jobMarket: "Swiss job market",
      jobMarketLabel: "Swiss job market",
      applicationStandard: "Swiss application standards",
      cvLabel: "CV",
      referenceAnalysisName: "Employment Reference Analysis",
      referenceUnit: "per employment reference",
      referencePlural: "employment references",
    },
  },
  DE: {
    de: {
      country: "Deutschland",
      locationPhrase: "in Deutschland",
      jobMarket: "deutschen Arbeitsmarkt",
      jobMarketLabel: "Deutscher Arbeitsmarkt",
      applicationStandard: "deutschem Bewerbungsstandard",
      cvLabel: "Lebenslauf",
      referenceAnalysisName: "Arbeitszeugnisanalyse",
      referenceUnit: "pro Arbeitszeugnis",
      referencePlural: "Arbeitszeugnisse",
    },
    en: {
      country: "Germany",
      locationPhrase: "in Germany",
      jobMarket: "German job market",
      jobMarketLabel: "German job market",
      applicationStandard: "German application standards",
      cvLabel: "CV",
      referenceAnalysisName: "Employment Reference Analysis",
      referenceUnit: "per employment reference",
      referencePlural: "employment references",
    },
  },
  AT: {
    de: {
      country: "Österreich",
      locationPhrase: "in Österreich",
      jobMarket: "österreichischen Arbeitsmarkt",
      jobMarketLabel: "Österreichischer Arbeitsmarkt",
      applicationStandard: "österreichischem Bewerbungsstandard",
      cvLabel: "Lebenslauf",
      referenceAnalysisName: "Dienstzeugnisanalyse",
      referenceUnit: "pro Dienstzeugnis",
      referencePlural: "Dienstzeugnisse",
    },
    en: {
      country: "Austria",
      locationPhrase: "in Austria",
      jobMarket: "Austrian job market",
      jobMarketLabel: "Austrian job market",
      applicationStandard: "Austrian application standards",
      cvLabel: "CV",
      referenceAnalysisName: "Employment Reference Analysis",
      referenceUnit: "per employment reference",
      referencePlural: "employment references",
    },
  },
};

export function getMarketHomeCopy(market: Market, language: Language) {
  const terms = MARKET_TERMS[market][language];

  if (language === "de") {
    return {
      heroTag: `PROFESSIONELLE BEWERBUNGSUNTERLAGEN ${terms.country.toUpperCase()}`,
      heroTitle: `Professioneller Lebenslauf für Ihre Bewerbung ${terms.locationPhrase}.`,
      heroText: `Wir optimieren Ihren bestehenden ${terms.cvLabel} oder erstellen einen professionellen Lebenslauf für Sie – individuell, ATS-orientiert und auf Ihre Zielposition abgestimmt.`,
      visionText: `EliteCV unterstützt Fach- und Führungskräfte dabei, sich strategisch zu positionieren und bessere Karrierechancen ${terms.locationPhrase} zu ${market === "CH" ? "erschliessen" : "erschließen"}.`,
      finalText: `Wählen Sie das passende Paket und starten Sie Ihre professionelle Bewerbung für den ${terms.jobMarket}.`,
      industryFaq: `Ja. Sprache, Fokus, Keywords und Struktur werden auf Ihre Zielrolle, Branche und den ${terms.jobMarket} abgestimmt.`,
      generatorIntro: `Erstellen Sie ATS-optimierte Lebensläufe und professionelle Motivationsschreiben – schnell, hochwertig und nach ${terms.applicationStandard}.`,
      serviceOptimization: `Professionelle Optimierung nach ${terms.applicationStandard}.`,
      jobMarketLabel: terms.jobMarketLabel,
      seoTitle: `Lebenslauf erstellen & optimieren ${terms.country} | EliteCV`,
      seoDescription: `Professionelle Lebensläufe, CV-Generator, LinkedIn-Optimierung und individuelle Interviewvorbereitung für den ${terms.jobMarket}.`,
    };
  }

  return {
    heroTag: `PROFESSIONAL CV SERVICES ${terms.country.toUpperCase()}`,
    heroTitle: `A professional CV for your application ${terms.locationPhrase}.`,
    heroText: "We optimize your existing CV or create a professional CV for you – individually tailored, ATS-oriented and aligned with your target position.",
    visionText: `EliteCV empowers professionals and executives to position themselves strategically and unlock better career opportunities ${terms.locationPhrase}.`,
    finalText: `Choose the right package and start your professional application for the ${terms.jobMarket}.`,
    industryFaq: `Yes. Language, focus, keywords and structure are adapted to your target role, industry and the ${terms.jobMarket}.`,
    generatorIntro: `Create ATS-optimized CVs and professional cover letters – fast, high-quality and tailored to ${terms.applicationStandard}.`,
    serviceOptimization: `Professional optimization according to ${terms.applicationStandard}.`,
    jobMarketLabel: terms.jobMarketLabel,
    seoTitle: `Professional CV Services ${terms.country} | EliteCV`,
    seoDescription: `Professional CVs, a CV generator, LinkedIn optimization and individual interview preparation for the ${terms.jobMarket}.`,
  };
}
