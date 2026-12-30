import { headers } from "next/headers";
import MarketLegalPage from "@/components/MarketLegalPage";
import { resolveRequestMarket } from "@/lib/market-request";
import SwissLegalPage from "@/components/legal/SwissDatenschutzPage";

type Props = { searchParams: Promise<{ market?: string | string[] }> };

export default async function LegalRoute({ searchParams }: Props) {
  const requestHeaders = await headers();
  let market = resolveRequestMarket(requestHeaders);
  if (!market && process.env.VERCEL_ENV === "preview" && (requestHeaders.get("host") ?? "").endsWith(".vercel.app")) {
    const query = await searchParams;
    if (query.market === "DE" || query.market === "AT") market = query.market;
  }
  if (market === "DE" || market === "AT") {
    return <MarketLegalPage market={market} page="datenschutz" />;
  }
  return <SwissLegalPage />;
}
