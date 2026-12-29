import type { Market } from "./markets";
import { MARKET_TERMS } from "./market-content";
import { quoteOrderSelection as previewQuote } from "./eu-preview-order";
import { getProductForMarket } from "./eu-preview-products";
export const EU_CATALOG_VERSION = "eu-2027-v2";
export function quoteOrderSelection(market: Market, selection: unknown) {
  return {...previewQuote(market,selection),catalogVersion:EU_CATALOG_VERSION};
}
export function prepareStripeOrder(market: Market, selection: unknown) {
  const quote = quoteOrderSelection(market,selection);
  if (quote.currency !== "EUR" || quote.paymentChannel !== "stripe" || quote.discountCents !== 0 ||
      quote.totalCents <= 0 || quote.totalCents > 100000000) throw new Error("Invalid EU quote");
  const lineItems = quote.lines.map(line=>({quantity:line.quantity,price_data:{
    currency:"eur",unit_amount:line.unitAmountCents,product_data:{name:line.key==="referenceAnalysis"
      ? MARKET_TERMS[market][quote.interfaceLanguage].referenceAnalysisName
      : getProductForMarket(market,line.key).name[quote.interfaceLanguage]},
  }}));
  return {quote,lineItems};
}
