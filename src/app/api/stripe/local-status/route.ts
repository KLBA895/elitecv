import Stripe from "stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function GET(request: Request) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.ELITECV_LOCAL_ORDER_TEST !== "true" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321"
  ) {
    return reply({ success: false }, 404);
  }

  const key = process.env.ELITECV_STRIPE_TEST_SECRET_KEY;

  if (!key || !/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)) {
    return reply({ success: false, code: "not-configured" }, 503);
  }

  const sessionId = new URL(request.url).searchParams.get("session_id");

  if (!sessionId || !/^cs_test_[A-Za-z0-9]+$/.test(sessionId)) {
    return reply({ success: false, code: "invalid-session" }, 400);
  }

  try {
    const stripe = new Stripe(key);
    const account = await stripe.accounts.retrieve(null);

    if (account.id !== "acct_1TuchDBzFYrmoaZ8") {
      throw new Error("Wrong sandbox account");
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (
      session.livemode !== false ||
      session.id !== sessionId ||
      session.mode !== "payment" ||
      session.metadata?.elitecv_mode !== "local-order-test" ||
      !session.id.startsWith("cs_test_")
    ) {
      return reply({ success: false, code: "invalid-session" }, 403);
    }

    const orderId = session.metadata?.order_id;

    if (
      !orderId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId) ||
      session.client_reference_id !== orderId
    ) {
      return reply({ success: false, code: "invalid-order-reference" }, 403);
    }

    const { supabaseAdmin } = await import("@/lib/supabase/admin");

    const { data: order, error } = await supabaseAdmin
      .from("service_orders")
      .select("order_number, currency, total_cents, payment_status, order_status, stripe_session_id")
      .eq("id", orderId)
      .single();

    if (error || !order || order.stripe_session_id !== session.id) {
      return reply({ success: false, code: "order-not-found" }, 404);
    }

    if (
      session.amount_total !== order.total_cents ||
      session.currency !== order.currency.toLowerCase()
    ) {
      return reply({ success: false, code: "amount-mismatch" }, 409);
    }

    if (
      !["pending", "paid"].includes(order.payment_status) ||
      !["draft", "confirmed"].includes(order.order_status)
    ) {
      return reply({ success: false, code: "invalid-order-state" }, 409);
    }

    const paid = session.payment_status === "paid" &&
      session.status === "complete";

    const confirmed = order.payment_status === "paid" &&
      order.order_status === "confirmed";

    return reply({
      success: true,
      orderNumber: order.order_number,
      currency: order.currency,
      totalCents: order.total_cents,
      paymentStatus: order.payment_status,
      orderStatus: order.order_status,
      stripePaymentVerified: paid,
      confirmed,
      displayStatus: confirmed && paid
        ? "confirmed"
        : paid
          ? "processing"
          : "pending"
    });

  } catch {
    console.error("[EliteCV local status] Verification failed");

    return reply({
      success: false,
      code: "verification-failed"
    }, 502);
  }
}
