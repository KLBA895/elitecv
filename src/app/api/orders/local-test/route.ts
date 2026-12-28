import { createServiceOrder } from "@/lib/order-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const url = new URL(request.url);

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.ELITECV_LOCAL_ORDER_TEST !== "true" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    request.headers.get("origin") !== url.origin ||
    !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")
  ) {
    return reply({ success: false, code: "local-only" }, 404);
  }

  const token = process.env.ELITECV_LOCAL_TEST_TOKEN;
  if (!token) return reply({ success: false }, 503);

  try {
    const body = await request.json();

    if (body.market !== "CH") {
      return reply({ success: false, code: "invalid-market" }, 400);
    }

    if (
      !body.selection ||
      typeof body.idempotencyKey !== "string"
    ) {
      return reply({ success: false, code: "invalid-request" }, 400);
    }

    // Ausschliesslich fiktive Testkundendaten in der lokalen Datenbank.
    const order = await createServiceOrder(
      "CH",
      {
        firstName: "EliteCV",
        lastName: "Sandbox Test",
        email: `checkout-${body.idempotencyKey}@elitecv.invalid`,
      },
      body.selection,
      body.idempotencyKey
    );

    const checkoutResponse = await fetch(
      new URL("/api/stripe/local-checkout", url.origin),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-elitecv-test-token": token,
        },
        cache: "no-store",
        body: JSON.stringify({ orderId: order.orderId }),
      }
    );

    const checkout = await checkoutResponse.json();

    if (
      !checkoutResponse.ok ||
      checkout.success !== true ||
      checkout.mode !== "sandbox-only" ||
      checkout.orderId !== order.orderId ||
      typeof checkout.checkoutUrl !== "string" ||
      checkout.currency !== "CHF" ||
      checkout.totalCents !== order.totalCents
    ) {
      return reply({
        success: false,
        code: checkout.code || "checkout-failed",
      }, 502);
    }

    const checkoutUrl = new URL(checkout.checkoutUrl);
    if (
      checkoutUrl.origin !== "https://checkout.stripe.com" ||
      !checkoutUrl.pathname.startsWith("/")
    ) {
      return reply({ success: false }, 502);
    }

    return reply({
      success: true,
      mode: "sandbox-only",
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      currency: checkout.currency,
      totalCents: checkout.totalCents,
      checkoutUrl: checkoutUrl.href,
    });
  } catch (error) {
    console.error(
      "[EliteCV local test order]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return reply({ success: false, code: "order-creation-failed" }, 400);
  }
}