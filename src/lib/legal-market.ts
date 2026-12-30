import { headers } from "next/headers";
import { resolveRequestMarket } from "@/lib/market-request";
import type { Market } from "@/lib/markets";
import { euPreviewOrigin } from "@/lib/eu-preview-guard";

export async function resolveLegalMarket(
  searchParams: Promise<{ market?: string | string[] }>
): Promise<Market | null> {
  const requestHeaders = await headers();
  let market = resolveRequestMarket(requestHeaders);
  if (!market && euPreviewOrigin(requestHeaders)) {
    const query = await searchParams;
    if (query.market === "DE" || query.market === "AT") market = query.market;
  }
  return market;
}
