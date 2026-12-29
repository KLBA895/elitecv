import type { Market } from "./markets";
import { parseOrderSelection } from "./order-request";
import { calculateOrderPrice } from "./eu-preview-pricing";
export type { OrderSelection } from "./order-request";
export function getOrderCatalogVersion(_market: Market) { return "eu-preview-2027-v2"; }
export function quoteOrderSelection(market: Market, body: unknown) {
  const selection = parseOrderSelection(body);
  return {...calculateOrderPrice({...selection,market}),interfaceLanguage:selection.interfaceLanguage,catalogVersion:getOrderCatalogVersion(market)};
}
