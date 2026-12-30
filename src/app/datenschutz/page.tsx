import { headers } from "next/headers";
import MarketLegalPage from "@/components/MarketLegalPage";
import { resolveRequestMarket } from "@/lib/market-request";

export default async function LegalRoute() {
  const market = resolveRequestMarket(await headers());
  if (market === "DE" || market === "AT") {
    return <MarketLegalPage market={market} page="datenschutz" />;
  }
  return <SwissLegalPage />;
}

import SwissLegalPage from "@/components/legal/SwissDatenschutzPage";
