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

  try {
    const body = await request.json();

    if (!["CH", "DE", "AT"].includes(body.market)) {
      return reply({ success: false }, 400);
    }

    const order = await createServiceOrder(
      body.market,
      body.customer,
      body.selection,
      body.idempotencyKey
    );

    return reply({
      success: true,
      mode: "local-test",
      order,
    });
  } catch (error) {
    return reply({
      success: false,
      error: error instanceof Error
        ? error.message
        : "Test failed.",
    }, 400);
  }
}