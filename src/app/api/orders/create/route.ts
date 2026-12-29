import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { getMarketFromHost } from "@/lib/markets";
import { resolveRequestMarketConfig } from "@/lib/market-request";
import { createServiceOrder } from "@/lib/order-service";
import { prepareStripeOrder } from "@/lib/order-request";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  // ELITECV_PREVIEW_LIVE_GUARD: the preview has a separate, sandbox-only API.
  if (process.env.VERCEL_ENV === "preview") {
    return reply({ success: false, error: "Not found" }, 404);
  }
  const config = resolveRequestMarketConfig(request.headers);

  if (!config) {
    return reply({ success: false, error: "Unbekannter Markt." }, 400);
  }

  // ELITECV_CH_PRODUCTION_GUARD_V1
  if (config.market === "CH" && (
      process.env.VERCEL_ENV !== "production" ||
      process.env.ELITECV_CH_CHECKOUT_MODE !== "live"
    )) {
    return reply({ success: false, error: "CH checkout is not released." }, 503);
  }

  const origin = request.headers.get("origin");
  let originMarket = null;

  try {
    const parsedOrigin = new URL(origin || "");
    if (parsedOrigin.protocol !== "https:") {
      return reply({ success: false, error: "Ungültiger Ursprung." }, 403);
    }
    originMarket = getMarketFromHost(parsedOrigin.host);
  } catch {
    return reply({ success: false, error: "Ungültiger Ursprung." }, 403);
  }

  if (originMarket !== config.market) {
    return reply({ success: false, error: "Markt stimmt nicht überein." }, 403);
  }

  if (!request.headers.get("content-type")?.toLowerCase()
    .startsWith("application/json")) {
    return reply({ success: false, error: "JSON erforderlich." }, 415);
  }

  const chTestMode =
    config.market === "CH" &&
    process.env.ELITECV_CH_CHECKOUT_MODE === "test";

  if (chTestMode) {
    return reply({ success: false, error: "CH-Testmodus nur in Preview." }, 404);
  }
  const key = chTestMode
    ? process.env.STRIPE_SECRET_KEY_TEST?.trim()
    : process.env.STRIPE_SECRET_KEY?.trim();

  const validKey = chTestMode
    ? Boolean(key && /^sk_test_[A-Za-z0-9_]+$/.test(key))
    : Boolean(key && /^(sk|rk)_live_[A-Za-z0-9_]+$/.test(key));

  if (!key || !validKey) {
    return reply({
      success: false,
      error: "Stripe-Konfiguration für diesen Checkout-Modus ungültig."
    }, 503);
  }

  const checkoutStripe = chTestMode ? new Stripe(key) : stripe;

  let body: Record<string, unknown>;

  try {
    const raw = await request.text();
    if (raw.length > (config.market === "CH" ? 65536 : 16384)) {
      return reply({ success: false, error: "Anfrage zu gross." }, 413);
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return reply({ success: false, error: "Ungültige Bestelldaten." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ success: false, error: "Ungültige Bestelldaten." }, 400);
  }

  if (Object.keys(body).some(
    key => !(config.market === "CH" ? ["customer","selection","idempotencyKey","details","uploadCount","stage"] : ["customer","selection","idempotencyKey"]).includes(key)
  )) {
    return reply({ success: false, error: "Nicht erlaubte Felder." }, 400);
  }

  if (
    typeof body.idempotencyKey !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(body.idempotencyKey)
  ) {
    return reply({ success: false, error: "Ungültiger Bestellschlüssel." }, 400);
  }

  try {
    const prepared = prepareStripeOrder(config.market, body.selection);
    const { quote, lineItems } = prepared;
    const ch = config.market === "CH" ? await import("@/lib/ch-live") : null;
    if (ch && (quote.plan === "generatorExecutive" || !["prepare","checkout"].includes(String(body.stage)))) {
      return reply({success:false,error:"CH order unavailable."},409);
    }
    const chDetails = ch ? ch.normalizeChOrderDetails(body.details, body.uploadCount, quote) : null;

    if (quote.totalCents <= 0 || quote.totalCents > 100000000) {
      return reply({ success: false, error: "Ungültiger Betrag." }, 400);
    }

    const order = await createServiceOrder(
      config.market,
      body.customer,
      body.selection,
      body.idempotencyKey
    );

    if (ch && chDetails) {
      if (body.stage === "prepare") {
        await ch.persistChOrderDetails(order.orderId,chDetails);
        return reply({success:true,orderNumber:order.orderNumber,accessToken:order.accessToken,currency:quote.currency,totalCents:quote.totalCents});
      }
      await ch.verifyChOrderDocuments(order.orderId,chDetails);
    }
    const customer = body.customer as {
      firstName: string;
      lastName: string;
      email: string;
    };

    const session = await checkoutStripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: lineItems,
        locale: quote.interfaceLanguage,
        customer_email: customer.email,
        client_reference_id: order.orderId,
        success_url: `${config.baseUrl}/zahlung-erfolgreich?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${config.baseUrl}/bestellung?cancelled=1`,
        allow_promotion_codes: false,
        metadata: {
          elitecv_mode: chTestMode ? "ch-test" : "dach-production",
          order_id: order.orderId,
          order_number: String(order.orderNumber),
          catalog_version: quote.catalogVersion,
          market: config.market,
          currency: quote.currency,
          total_cents: String(quote.totalCents),
          plan: quote.plan,
          interface_language: quote.interfaceLanguage,
          document_language: quote.documentLanguage,
          customer_name: `${customer.firstName} ${customer.lastName}`,
        },
      },
      { idempotencyKey: `elitecv-checkout-${order.orderId}` }
    );

    if (
      session.livemode !== (!chTestMode) ||
      !session.id.startsWith(chTestMode ? "cs_test_" : "cs_live_") ||
      session.currency !== quote.currency.toLowerCase() ||
      session.amount_total !== quote.totalCents ||
      !session.url ||
      session.metadata?.order_id !== order.orderId
    ) {
      throw new Error("Stripe-Session stimmt nicht mit der Bestellung überein.");
    }

    const { error } = await supabaseAdmin
      .from("service_orders")
      .update({ stripe_session_id: session.id })
      .eq("id", order.orderId)
      .eq("payment_status", "pending")
      .eq("order_status", "draft");

    if (error) {
      try {
        await checkoutStripe.checkout.sessions.expire(session.id);
      } catch {
        console.error("[EliteCV] Checkout session expiry failed.");
      }
      throw new Error("Bestellung konnte nicht aktualisiert werden.");
    }

    return reply({
      success: true,
      orderNumber: order.orderNumber,
      checkoutUrl: session.url,
      accessToken: order.accessToken,
      currency: quote.currency,
      totalCents: quote.totalCents,
    });
  } catch (error) {
    console.error(
      "[EliteCV DACH checkout]",
      error instanceof Error ? error.message : "Unknown error"
    );

    return reply({
      success: false,
      error: "Die Bestellung konnte nicht abgeschlossen werden.",
    }, 400);
  }
}
