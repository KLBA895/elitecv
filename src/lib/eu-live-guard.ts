import { resolveRequestMarket } from "./market-request";
import { getMarketFromHost } from "./markets";
export type EuMarket = "DE" | "AT";
export function getEuLiveMarket(headers: Headers): EuMarket | null {
  if (process.env.VERCEL_ENV !== "production" ||
      process.env.ELITECV_EU_CHECKOUT_MODE !== "live" ||
      process.env.ELITECV_EU_LEGAL_READY !== "yes" ||
      !/^(sk|rk)_live_[A-Za-z0-9_]+$/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? "")) return null;
  const market = resolveRequestMarket(headers);
  return market === "DE" || market === "AT" ? market : null;
}
export function getEuLiveOriginMarket(headers: Headers): EuMarket | null {
  const market = getEuLiveMarket(headers);
  if (!market) return null;
  try {
    const origin = new URL(headers.get("origin") ?? "");
    return origin.protocol === "https:" && getMarketFromHost(origin.host) === market ? market : null;
  } catch { return null; }
}
