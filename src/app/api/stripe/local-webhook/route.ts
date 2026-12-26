import Stripe from "stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function POST(request: Request) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.ELITECV_LOCAL_ORDER_TEST !== "true" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !==
      "http://127.0.0.1:54321"
  ) {
    return reply({ success: false }, 404);
  }

  const key = process.env.ELITECV_STRIPE_TEST_SECRET_KEY;
  const secret = process.env.ELITECV_LOCAL_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");

  if (!key || !/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)) {
    return reply({
      success: false,
      code: "stripe-key-missing-or-invalid"
    }, 503);
  }

  if (!secret || !secret.startsWith("whsec_")) {
    return reply({
      success: false,
      code: "webhook-secret-missing-or-invalid"
    }, 503);
  }

  if (!signature) {
    return reply({ success: false }, 400);
  }

  const stripe = new Stripe(key);
  let event: Stripe.Event;

  try {
    const raw = await request.text();

    event = stripe.webhooks.constructEvent(
      raw,
      signature,
      secret
    );
  } catch {
    return reply({
      success: false,
      code: "invalid-signature"
    }, 400);
  }

  if (event.livemode !== false) {
    return reply({
      success: false,
      code: "live-event-rejected"
    }, 403);
  }

  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return reply({ received: true, ignored: true });
  }

  const payload = event.data.object;

  if (payload.metadata?.elitecv_mode !== "local-order-test") {
    return reply({ received: true, ignored: true });
  }

  try {
    const account = await stripe.accounts.retrieve(null);

    if (account.id !== "acct_1TuchDBzFYrmoaZ8") {
      throw new Error("Wrong sandbox account");
    }

    const session = await stripe.checkout.sessions.retrieve(
      payload.id
    );

    if (
      session.livemode !== false ||
      !session.id.startsWith("cs_test_") ||
      session.mode !== "payment" ||
      session.metadata?.elitecv_mode !== "local-order-test"
    ) {
      throw new Error("Invalid checkout session");
    }

    if (session.payment_status !== "paid") {
      return reply({
        received: true,
        pending: true
      });
    }

    const orderId = session.metadata?.order_id;

    if (
      session.status !== "complete" ||
      !orderId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId) ||
      session.client_reference_id !== orderId ||
      !Number.isSafeInteger(session.amount_total) ||
      !session.amount_total ||
      session.amount_total <= 0 ||
      !session.currency ||
      !["chf", "eur"].includes(session.currency)
    ) {
      throw new Error("Invalid payment details");
    }

    const { supabaseAdmin } =
      await import("@/lib/supabase/admin");

    const { data, error } = await supabaseAdmin.rpc(
      "confirm_stripe_payment",
      {
        p_order_id: orderId,
        p_session_id: session.id,
        p_event_id: event.id,
        p_event_type: event.type,
        p_amount_cents: session.amount_total,
        p_currency: session.currency.toUpperCase(),
        p_occurred_at: new Date(
          event.created * 1000
        ).toISOString()
      }
    );

    const rpcResult =
      data && typeof data === "object" && !Array.isArray(data)
        ? data as Record<string, unknown>
        : null;

    if (
      error ||
      !rpcResult ||
      rpcResult.success !== true ||
      rpcResult.paymentStatus !== "paid" ||
      typeof rpcResult.reused !== "boolean"
    ) {
      throw new Error("Payment confirmation failed");
    }

    console.info("[EliteCV local webhook]", {
      orderId,
      reused: rpcResult.reused
    });

    return reply({
      received: true,
      confirmed: true,
      reused: rpcResult.reused
    });

  } catch {
    console.error("[EliteCV local webhook] Processing failed");

    return reply({
      success: false,
      code: "processing-failed"
    }, 500);
  }
}
