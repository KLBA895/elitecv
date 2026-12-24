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

  const token = process.env.ELITECV_LOCAL_TEST_TOKEN;

  if (
    !token ||
    request.headers.get("x-elitecv-test-token") !== token
  ) {
    return reply({ success: false }, 403);
  }

  const key = process.env.ELITECV_STRIPE_TEST_SECRET_KEY;

  if (!key || !/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)) {
    return reply({ success: false, code: "not-configured" }, 503);
  }

  try {
    const body = await request.json();
    const orderId = body.orderId;

    if (
      typeof orderId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)
    ) {
      return reply({ success: false, code: "invalid-order" }, 400);
    }

    const { supabaseAdmin } = await import("@/lib/supabase/admin");

    const { data: order, error } = await supabaseAdmin
      .from("service_orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (error || !order) {
      return reply({ success: false, code: "order-not-found" }, 404);
    }

    if (
      order.payment_channel !== "stripe" ||
      order.payment_status !== "pending" ||
      order.order_status !== "draft" ||
      order.discount_cents !== 0 ||
      !Number.isSafeInteger(order.total_cents) ||
      order.total_cents <= 0 ||
      order.total_cents > 1000000 ||
      !["CHF", "EUR"].includes(order.currency)
    ) {
      return reply({ success: false, code: "invalid-order-state" }, 409);
    }

    const { data: customer, error: customerError } =
      await supabaseAdmin
        .from("customers")
        .select("email")
        .eq("id", order.customer_id)
        .single();

    if (
      customerError ||
      !customer?.email?.endsWith("@elitecv.invalid")
    ) {
      return reply({ success: false, code: "test-customer-only" }, 403);
    }

    const { data: items, error: itemError } = await supabaseAdmin
      .from("order_items")
      .select("product_key, quantity, unit_amount_cents")
      .eq("order_id", orderId)
      .order("product_key");

    if (itemError || !items?.length) {
      throw new Error("Missing order items");
    }

    const total = items.reduce(
      (sum, item) =>
        sum + item.quantity * item.unit_amount_cents,
      0
    );

    if (total !== order.total_cents) {
      throw new Error("Order amount mismatch");
    }

    const stripe = new Stripe(key);
    const account = await stripe.accounts.retrieve(null);

    if (account.id !== "acct_1TuchDBzFYrmoaZ8") {
      throw new Error("Wrong sandbox account");
    }

    const session = order.stripe_session_id
      ? await stripe.checkout.sessions.retrieve(
          order.stripe_session_id
        )
      : await stripe.checkout.sessions.create({
          mode: "payment",
          payment_method_types:
            order.market === "CH" && order.currency === "CHF"
              ? ["card", "twint"]
              : ["card"],
          adaptive_pricing: { enabled: false },
          automatic_tax: { enabled: false },
          allow_promotion_codes: false,
          client_reference_id: orderId,
          line_items: items.map(item => ({
            quantity: item.quantity,
            price_data: {
              currency: order.currency.toLowerCase(),
              unit_amount: item.unit_amount_cents,
              product_data: {
                name: "EliteCV - " + item.product_key
              }
            }
          })),
          success_url:
            `http://127.0.0.1:3000/stripe-test?state=returned&marketHost=www.elitecv.${order.market.toLowerCase()}&lang=${order.interface_language}&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url:
            `http://127.0.0.1:3000/stripe-test?state=cancelled&marketHost=www.elitecv.${order.market.toLowerCase()}&lang=${order.interface_language}`,
          metadata: {
            elitecv_mode: "local-order-test",
            order_id: orderId,
            order_number: String(order.order_number),
            market: order.market
          }
        }, {
          idempotencyKey: "elitecv-local-order-" + orderId
        });

    if (
      session.livemode !== false ||
      !session.id.startsWith("cs_test_") ||
      session.client_reference_id !== orderId ||
      session.metadata?.order_id !== orderId ||
      session.metadata?.elitecv_mode !== "local-order-test" ||
      session.amount_total !== order.total_cents ||
      session.currency !== order.currency.toLowerCase() ||
      session.status !== "open" ||
      session.payment_status !== "unpaid" ||
      !session.url
    ) {
      throw new Error("Unexpected checkout session");
    }

    const url = new URL(session.url);

    if (
      url.origin !== "https://checkout.stripe.com" ||
      url.username ||
      url.password
    ) {
      throw new Error("Invalid checkout URL");
    }

    if (!order.stripe_session_id) {
      const { error: saveError } = await supabaseAdmin
        .from("service_orders")
        .update({
          stripe_session_id: session.id,
          updated_at: new Date().toISOString()
        })
        .eq("id", orderId)
        .is("stripe_session_id", null)
        .eq("payment_status", "pending")
        .eq("order_status", "draft");

      if (saveError) {
        throw new Error("Session persistence failed");
      }
    }

    const { data: saved, error: savedError } =
      await supabaseAdmin
        .from("service_orders")
        .select("stripe_session_id, payment_status, order_status")
        .eq("id", orderId)
        .single();

    if (
      savedError ||
      saved?.stripe_session_id !== session.id ||
      saved.payment_status !== "pending" ||
      saved.order_status !== "draft"
    ) {
      throw new Error("Session verification failed");
    }

    return reply({
      success: true,
      mode: "sandbox-only",
      orderId,
      orderNumber: order.order_number,
      currency: order.currency,
      totalCents: order.total_cents,
      checkoutUrl: url.href,
      sessionId: session.id
    });

  } catch {
    return reply({
      success: false,
      code: "checkout-failed"
    }, 502);
  }
}
