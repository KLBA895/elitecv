import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import EliteCVHome from "../components/EliteCVHome";
import EuPreviewHome from "../components/EuPreviewHome";
import { getEuLiveMarket } from "../lib/eu-live-guard";
import { getMarketFromHost, MARKETS, type Language } from "../lib/markets";
import { getMarketHomeCopy } from "../lib/market-content";
import { resolveRequestMarket } from "../lib/market-request";

type HomeSearchParams = Promise<{
  marketHost?: string | string[];
  lang?: string | string[];
}>;

async function resolveHomeContext(searchParams: HomeSearchParams) {
  const actualMarket = resolveRequestMarket(await headers());
  const isDevelopment = process.env.NODE_ENV === "development";
  const isVercelPreview = process.env.VERCEL_ENV === "preview";
  const canSimulateMarket = isDevelopment || isVercelPreview;
  // Local development and isolated Vercel preview deployments may simulate
  // a market through query parameters. Production domains never do.
  const query: Awaited<HomeSearchParams> = canSimulateMarket ? await searchParams : {};
  const requestedLanguage = query.lang;
  if (requestedLanguage !== undefined && requestedLanguage !== "de" && requestedLanguage !== "en") {
    notFound();
  }
  const initialLanguage: Language = requestedLanguage === "en" ? "en" : "de";

  // Permit explicit hostname simulation only in local development or an
  // isolated Vercel preview, and never override a recognized real domain.
  let simulatedMarket = null as ReturnType<typeof getMarketFromHost>;
  if (canSimulateMarket && actualMarket === null) {
    const simulation = query.marketHost;
    if (simulation !== undefined) {
      if (typeof simulation !== "string") notFound();
      simulatedMarket = getMarketFromHost(simulation);
      if (!simulatedMarket) notFound();
    }
  }

  // CH is only the display default for the existing website/local preview,
  // NOT a fallback market for the new payment API.
  const displayMarket = actualMarket ?? simulatedMarket ?? "CH";
  const allowMarketSelection =
    canSimulateMarket && actualMarket === null;

  return { actualMarket, displayMarket, isDevelopment, allowMarketSelection, initialLanguage };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: HomeSearchParams;
}): Promise<Metadata> {
  const { actualMarket, displayMarket, isDevelopment, initialLanguage } =
    await resolveHomeContext(searchParams);

  // Keep the existing live Swiss homepage metadata unchanged until launch.
  if (!isDevelopment && actualMarket === "CH" && process.env.VERCEL_ENV !== "preview") {
    return {};
  }

  const config = MARKETS[displayMarket];
  const copy = getMarketHomeCopy(displayMarket, initialLanguage);
  const canonical = `${config.baseUrl}/`;
  const title = copy.seoTitle;
  const description = copy.seoDescription;
  const euLive = Boolean(getEuLiveMarket(await headers()));

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    // Development and non-live domains must not be indexed. hreflang is
    // intentionally deferred until every advertised market page is live.
    robots: {
      index: euLive,
      follow: euLive,
      googleBot: { index: euLive, follow: euLive },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "EliteCV",
      locale: initialLanguage === "en" ? `en_${displayMarket}` : config.locale.replace("-", "_"),
      type: "website",
      // Do not reuse the Swiss promotional image in other markets.
      images: displayMarket === "CH" ? [`${config.baseUrl}/og-image.png`] : [],
    },
    twitter: {
      card: displayMarket === "CH" ? "summary_large_image" : "summary",
      title,
      description,
      images: displayMarket === "CH" ? [`${config.baseUrl}/og-image.png`] : [],
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: HomeSearchParams;
}) {
  const { actualMarket, displayMarket, isDevelopment, allowMarketSelection, initialLanguage } =
    await resolveHomeContext(searchParams);


  // DE and AT must always use the EUR-aware DACH storefront. The live
  // release guard controls checkout availability inside that storefront;
  // it must never send a non-live EU domain to the Swiss CHF homepage.
  if (displayMarket === "DE" || displayMarket === "AT") {
    return (
      <EuPreviewHome
        key={displayMarket + ":" + initialLanguage}
        initialMarket={displayMarket}
        initialLanguage={initialLanguage}
        allowMarketSelection={allowMarketSelection}
      />
    );
  }
  return (
    <EliteCVHome
      key={`${displayMarket}:${allowMarketSelection}:${initialLanguage}`}
      initialMarket={displayMarket}
      initialLanguage={initialLanguage}
      allowMarketSelection={allowMarketSelection}
    />
  );
}
