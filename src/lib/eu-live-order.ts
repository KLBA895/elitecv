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

/** The caller must first verify the original Stripe signature against the live webhook secret.
 * This function performs business validation before any order or mail side effect.
 * The Swiss and legacy payment routes deliberately do not use this EU-only function.
 */
type EuPaymentArgs = {
  p_order_id: string; p_session_id: string; p_event_id: string;
  p_event_type: "checkout.session.completed" | "checkout.session.async_payment_succeeded";
  p_amount_cents: number; p_currency: "EUR"; p_market: "DE" | "AT";
  p_catalog_version: typeof EU_CATALOG_VERSION; p_order_number: number; p_occurred_at: string;
};
type VerifiedEventShape = {
  id: string; type: string; livemode: boolean; created: number;
  data: {object: unknown};
};

export function euPaidEventArgs(event: VerifiedEventShape): EuPaymentArgs {
  const invalid = () => { throw new Error("EU payment metadata mismatch"); };
  if (event.livemode !== true || !/^evt_[A-Za-z0-9]+$/.test(event.id) ||
      (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") ||
      !Number.isSafeInteger(event.created) || event.created <= 0 || event.created > 8640000000000) return invalid();
  const value = event.data?.object;
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  const session = value as Record<string,unknown>;
  const meta = session.metadata;
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return invalid();
  const m = meta as Record<string,unknown>;
  const {market, order_id: orderId, order_number: orderNumber, total_cents: total} = m;
  if (session.object !== "checkout.session" || session.livemode !== true ||
      typeof session.id !== "string" || !/^cs_live_[A-Za-z0-9]+$/.test(session.id) ||
      session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid" ||
      session.currency !== "eur" || m.elitecv_mode !== "dach-production" ||
      m.catalog_version !== EU_CATALOG_VERSION || m.currency !== "EUR" ||
      (market !== "DE" && market !== "AT") ||
      typeof orderId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId) ||
      session.client_reference_id !== orderId ||
      typeof orderNumber !== "string" || !/^[1-9][0-9]*$/.test(orderNumber) ||
      !Number.isSafeInteger(Number(orderNumber)) ||
      typeof total !== "string" || !/^[1-9][0-9]*$/.test(total) ||
      !Number.isSafeInteger(Number(total)) || Number(total) > 100000000 ||
      session.amount_total !== Number(total)) return invalid();
  return {
    p_order_id:orderId,p_session_id:session.id,p_event_id:event.id,p_event_type:event.type,
    p_amount_cents:Number(total),p_currency:"EUR",p_market:market,p_catalog_version:EU_CATALOG_VERSION,
    p_order_number:Number(orderNumber),p_occurred_at:new Date(event.created*1000).toISOString(),
  };
}

export async function processEuPaidEvent(event: VerifiedEventShape, dependencies: {
  confirm: (args: EuPaymentArgs) => Promise<boolean>;
  fulfill: (orderId: string) => Promise<unknown>;
}) {
  const args = euPaidEventArgs(event);
  if (!await dependencies.confirm(args)) throw new Error("EU payment confirmation failed");
  // A replay must still run fulfillment so a previous temporary mail failure can recover.
  await dependencies.fulfill(args.p_order_id);
}
