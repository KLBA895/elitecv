import { getMarketFromHost } from "@/lib/markets";
import { resolveRequestMarket } from "@/lib/market-request";
import { prepareStripeOrder, quoteOrderSelection } from "@/lib/order-request";

export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  // Diagnostic endpoint only. Never create a live order or Stripe session here.
  if (process.env.NODE_ENV !== "development") {
    return reply({ success: false, error: "Not found" }, 404);
  }

  const actualMarket = resolveRequestMarket(request.headers);
  const simulatedHost = new URL(request.url).searchParams.get("host");
  const market = actualMarket ?? getMarketFromHost(simulatedHost);

  if (!market) {
    return reply({ success: false, error: "Der Markt konnte nicht erkannt werden." }, 400);
  }

  try {
    // Only package selections and preferences, not names, emails or documents.
    const selection: unknown = await request.json();
    const quote = quoteOrderSelection(market, selection);
    const stripeLineItems = quote.paymentChannel === "stripe"
      ? prepareStripeOrder(market, selection).lineItems
      : null;

    return reply({
      success: true,
      mode: "calculation-only",
      marketSource: actualMarket ? "actual-request" : "simulation-only",
      quote,
      stripeLineItems,
    });
  } catch (error) {
    return reply({
      success: false,
      error: error instanceof Error ? error.message : "Ungültige Bestellauswahl.",
    }, 400);
  }
}
