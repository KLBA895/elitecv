import { chPreviewDb, chPreviewOrigin, chPreviewStripe } from "@/lib/ch-preview";
import { prepareStripeOrder } from "@/lib/order-request";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = chPreviewOrigin(request.headers);
  if (!origin) return reply({ success: false, code: "preview-only" }, 404);
  if (request.headers.get("origin") !== origin)
    return reply({ success: false, code: "invalid-origin" }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return reply({ success: false, code: "json-required" }, 415);

  let stage = "configuration";
  try {
    const stripe = chPreviewStripe();
    const db = chPreviewDb();
    stage = "selection";
    const raw = await request.text();
    if (raw.length > 16384) return reply({ success: false, code: "request-too-large" }, 413);
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)
      || Object.keys(body).some(key => !["selection", "idempotencyKey"].includes(key))
      || typeof body.idempotencyKey !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.idempotencyKey))
      return reply({ success: false, code: "invalid-request" }, 400);

    const { quote, lineItems } = prepareStripeOrder("CH", body.selection);
    if (quote.market !== "CH" || quote.currency !== "CHF" || quote.paymentChannel !== "stripe"
      || !Number.isSafeInteger(quote.totalCents) || quote.totalCents <= 0 || quote.totalCents > 100000000)
      return reply({ success: false, code: "invalid-quote" }, 400);

    stage = "test-order";
    const { data: order, error: orderError } = await db.rpc("create_ch_preview_order", {
      p_idempotency_key: body.idempotencyKey, p_quote: quote,
    });
    if (orderError) {
      console.error("[CH preview order RPC]", orderError.code);
      throw new Error("Database order creation failed");
    }
    if (!order || typeof order.orderId !== "string" || !Number.isSafeInteger(order.orderNumber)
      || order.totalCents !== quote.totalCents || order.paymentStatus !== "pending")
      return reply({ success: false, code: "order-not-pending" }, 409);

    stage = "stripe-session";
    const session = order.stripeSessionId
      ? await stripe.checkout.sessions.retrieve(order.stripeSessionId)
      : await stripe.checkout.sessions.create({
          mode: "payment",
          payment_method_types: ["card"],
          line_items: lineItems,
          locale: quote.interfaceLanguage,
          customer_email: `checkout-${body.idempotencyKey}@elitecv.invalid`,
          client_reference_id: order.orderId,
          success_url: `${origin}/ch-test-result?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/?checkout=cancelled`,
          allow_promotion_codes: false,
          metadata: {
            elitecv_mode: "ch-preview",
            order_id: order.orderId,
            order_number: String(order.orderNumber),
            catalog_version: quote.catalogVersion,
            market: "CH", currency: "CHF", total_cents: String(quote.totalCents),
          },
        }, { idempotencyKey: `elitecv-ch-preview-${order.orderId}` });

    if (session.livemode !== false || !session.id.startsWith("cs_test_")
      || session.client_reference_id !== order.orderId || session.metadata?.elitecv_mode !== "ch-preview"
      || session.metadata?.order_id !== order.orderId || session.currency !== "chf"
      || session.amount_total !== quote.totalCents || session.status !== "open" || !session.url)
      return reply({ success: false, code: "invalid-test-session" }, 409);
    const checkoutUrl = new URL(session.url);
    if (checkoutUrl.origin !== "https://checkout.stripe.com" || checkoutUrl.username || checkoutUrl.password)
      throw new Error("Invalid checkout URL");

    stage = "bind-session";
    const { data: bound, error: bindError } = await db.rpc("bind_ch_preview_session", {
      p_order_id: order.orderId, p_session_id: session.id,
    });
    if (bindError || bound?.success !== true) {
      console.error("[CH preview binding RPC]", bindError?.code);
      throw new Error("Session binding failed");
    }

    return reply({
      success: true, mode: "sandbox-only", orderNumber: order.orderNumber,
      currency: "CHF", totalCents: quote.totalCents, checkoutUrl: session.url,
    });
  } catch {
    console.error("[CH preview checkout failed]", stage);
    return reply({ success: false, code: stage }, stage === "selection" ? 400 : 503);
  }
}
