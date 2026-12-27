import { NextRequest, NextResponse } from "next/server";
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
  const config = resolveRequestMarketConfig(request.headers);

  if (!config) {
    return reply({ success: false, error: "Unbekannter Markt." }, 400);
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

  const key = process.env.STRIPE_SECRET_KEY?.trim();

  if (!key || !/^(sk|rk)_live_[A-Za-z0-9_]+$/.test(key)) {
    return reply({ success: false, error: "Live-Zahlung nicht konfiguriert." }, 503);
  }

  let body: Record<string, unknown>;

  try {
    const raw = await request.text();
    if (raw.length > 16384) {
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
    key => !["customer", "selection", "idempotencyKey"].includes(key)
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

    if (quote.totalCents <= 0 || quote.totalCents > 100000000) {
      return reply({ success: false, error: "Ungültiger Betrag." }, 400);
    }

    const order = await createServiceOrder(
      config.market,
      body.customer,
      body.selection,
      body.idempotencyKey
    );

    const customer = body.customer as {
      firstName: string;
      lastName: string;
      email: string;
    };

    const session = await stripe.checkout.sessions.create(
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
          elitecv_mode: "dach-production",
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
      session.livemode !== true ||
      !session.id.startsWith("cs_live_") ||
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
        await stripe.checkout.sessions.expire(session.id);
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