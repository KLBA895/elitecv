import Stripe from "stripe";
import { getMarketFromHost, MARKETS } from "@/lib/markets";
import { prepareStripeOrder } from "@/lib/order-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Local, in-memory throttling only. Never deploy this route as a public checkout.
const recentAttempts: number[] = [];
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 60_000;

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function getLocalOrigin(request: Request): string | null {
  const host = request.headers.get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host)) return null;
  try {
    const origin = new URL("http://" + host).origin;
    return request.headers.get("origin") === origin ? origin : null;
  } catch {
    return null;
  }
}

function takeAttempt(now: number): boolean {
  while (recentAttempts.length > 0 && now - recentAttempts[0] >= WINDOW_MS) recentAttempts.shift();
  if (recentAttempts.length >= MAX_ATTEMPTS) return false;
  recentAttempts.push(now);
  return true;
}

export async function POST(request: Request) {
  // Even a Vercel preview build must never create a session on this route.
  if (process.env.NODE_ENV !== "development") {
    return reply({ success: false, code: "not-found" }, 404);
  }

  const origin = getLocalOrigin(request);
  if (!origin || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return reply({ success: false, code: "local-only" }, 403);
  }

  const hostParams = new URL(request.url).searchParams.getAll("host");
  const market = hostParams.length === 1 ? getMarketFromHost(hostParams[0]) : null;
  if (!market) return reply({ success: false, code: "invalid-market" }, 400);

  // Deliberately separate from the live STRIPE_SECRET_KEY. No fallback.
  const key = process.env.ELITECV_STRIPE_TEST_SECRET_KEY?.trim();
  if (!key || !/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)) {
    return reply({ success: false, code: "not-configured" }, 503);
  }

  let prepared: ReturnType<typeof prepareStripeOrder>;
  try {
    const raw = await request.text();
    if (raw.length > 16_384) return reply({ success: false, code: "invalid-selection" }, 413);
    const selection: unknown = JSON.parse(raw);
    prepared = prepareStripeOrder(market, selection);
    // A conservative local sandbox bound, not a new production pricing rule.
    if (prepared.quote.referenceCount > 100 || prepared.quote.totalCents > 1_000_000) {
      return reply({ success: false, code: "test-limit" }, 400);
    }
  } catch {
    return reply({ success: false, code: "invalid-selection" }, 400);
  }

  if (!takeAttempt(Date.now())) return reply({ success: false, code: "rate-limit" }, 429);

  const { quote, lineItems } = prepared;
  const returnQuery = new URLSearchParams({
    marketHost: "www." + MARKETS[market].domain,
    lang: quote.interfaceLanguage,
  });

  const commonReturn = origin + "/stripe-test?" + returnQuery.toString();
  try {
    const stripe = new Stripe(key);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: lineItems,
      locale: quote.interfaceLanguage,
      // Check the exact catalog price and currency, without automatic conversions or taxes.
      adaptive_pricing: { enabled: false },
      automatic_tax: { enabled: false },
      allow_promotion_codes: false,
      customer_email: "test@example.com",
      success_url: commonReturn + "&state=returned",
      cancel_url: commonReturn + "&state=cancelled",
      metadata: {
        elitecv_mode: "dach-preview",
        catalog_version: quote.catalogVersion,
        market,
        plan: quote.plan,
        currency: quote.currency,
        total_cents: String(quote.totalCents),
      },
    });

    // Refuse an unexpected session before exposing its URL.
    const checkoutUrl = session.url ? new URL(session.url) : null;
    if (
      session.livemode !== false ||
      !session.id.startsWith("cs_test_") ||
      session.currency !== quote.currency.toLowerCase() ||
      session.amount_total !== quote.totalCents ||
      session.metadata?.elitecv_mode !== "dach-preview" ||
      !checkoutUrl ||
      checkoutUrl.protocol !== "https:" ||
      checkoutUrl.hostname !== "checkout.stripe.com" ||
      checkoutUrl.port ||
      checkoutUrl.username ||
      checkoutUrl.password
    ) {
      return reply({ success: false, code: "unexpected-session" }, 502);
    }

    return reply({
      success: true,
      mode: "sandbox-only",
      checkoutUrl: checkoutUrl.href,
      market,
      currency: quote.currency,
      totalCents: quote.totalCents,
    });
  } catch {
    // Do not send Stripe errors, credentials or session internals to the browser.
    return reply({ success: false, code: "stripe-unavailable" }, 502);
  }
}
