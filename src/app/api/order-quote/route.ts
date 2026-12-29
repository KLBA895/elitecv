import { getMarketFromHost } from "@/lib/markets";
import { resolveRequestMarket } from "@/lib/market-request";
import { prepareStripeOrder, quoteOrderSelection } from "@/lib/order-request";
import { chPreviewOrigin } from "@/lib/ch-preview";

export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  // Price-only endpoint: never create a live order or Stripe session.
  const previewOrigin = chPreviewOrigin(request.headers);
  const development = process.env.NODE_ENV === "development";
  if (!development && !previewOrigin && !(
    process.env.VERCEL_ENV === "production" &&
    process.env.ELITECV_CH_CHECKOUT_MODE === "live" &&
    resolveRequestMarket(request.headers) === "CH"
  )) return reply({ success: false, error: "Not found" }, 404);
  if (previewOrigin && request.headers.get("origin") !== previewOrigin)
    return reply({ success: false, error: "Invalid origin" }, 403);

  const actualMarket = resolveRequestMarket(request.headers);
  // ELITECV_CH_PRODUCTION_QUOTE_V1: no simulated market in production.
  if (!development && !previewOrigin) {
    try {
      const origin = new URL(request.headers.get("origin") ?? "");
      if (origin.protocol !== "https:" || actualMarket !== "CH" ||
          getMarketFromHost(origin.host) !== "CH") {
        return reply({ success: false, error: "Invalid origin" }, 403);
      }
    } catch {
      return reply({ success: false, error: "Invalid origin" }, 403);
    }
  }
  const simulatedHost = new URL(request.url).searchParams.get("host");
  const market = previewOrigin ? "CH" : actualMarket ?? getMarketFromHost(simulatedHost);

  if (!market) return reply({ success: false, error: "Der Markt konnte nicht erkannt werden." }, 400);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return reply({ success: false, error: "JSON erforderlich." }, 415);

  try {
    const raw = await request.text();
    if (raw.length > 16384) return reply({ success: false, error: "Anfrage zu gross." }, 413);
    const selection: unknown = JSON.parse(raw);
    const quote = quoteOrderSelection(market, selection);
    const stripeLineItems = quote.paymentChannel === "stripe"
      ? prepareStripeOrder(market, selection).lineItems : null;
    return reply({
      success: true, mode: "calculation-only",
      marketSource: previewOrigin ? "preview-only" : actualMarket ? "actual-request" : "simulation-only",
      quote, stripeLineItems,
    });
  } catch {
    return reply({ success: false, error: "Ungültige Bestellauswahl." }, 400);
  }
}
