import { getMarketFromHost, MARKETS, type Market } from "./markets";

/**
 * Resolve the market from the actual incoming request's Host header.
 * Accept only the six known EliteCV hostnames. Never default an unknown
 * production host to CH for pricing or payments.
 */
export function resolveRequestMarket(
  headers: Pick<Headers, "get">
): Market | null {
  return getMarketFromHost(headers.get("host"));
}

/**
 * Canonical market configuration for server-side prices, redirects and SEO.
 * Call with the incoming request's headers, not a market from browser input.
 */
export function resolveRequestMarketConfig(headers: Pick<Headers, "get">) {
  const market = resolveRequestMarket(headers);
  return market === null ? null : { market, ...MARKETS[market] };
}
