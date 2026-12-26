import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
    },
  });
}

export async function GET() {
  return reply(
    { success: false, code: "method-not-allowed" },
    405
  );
}

export async function POST(request: NextRequest) {
  try {
    // This endpoint is intended for trusted server-to-server calls.
    const configuredSecret =
      process.env.ELITECV_INTERNAL_API_SECRET;

    const suppliedSecret =
      request.headers.get("x-elitecv-internal-secret");

    if (
      !configuredSecret ||
      configuredSecret.length < 32 ||
      !suppliedSecret ||
      suppliedSecret.length !== configuredSecret.length
    ) {
      return reply({ success: false }, 401);
    }

    const { timingSafeEqual } = await import("node:crypto");

    const validSecret = timingSafeEqual(
      Buffer.from(configuredSecret),
      Buffer.from(suppliedSecret)
    );

    if (!validSecret) {
      return reply({ success: false }, 401);
    }

    const contentType =
      request.headers.get("content-type") ?? "";

    if (!contentType.toLowerCase().startsWith("application/json")) {
      return reply({ success: false }, 415);
    }

    const raw = await request.text();

    if (raw.length > 2048) {
      return reply({ success: false }, 413);
    }

    const body: unknown = JSON.parse(raw);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false }, 400);
    }

    const input = body as Record<string, unknown>;

    if (
      Object.keys(input).some(
        key => key !== "orderNumber"
      ) ||
      typeof input.orderNumber !== "number" ||
      !Number.isSafeInteger(input.orderNumber) ||
      input.orderNumber < 1
    ) {
      return reply({ success: false }, 400);
    }

    const { supabaseAdmin } =
      await import("@/lib/supabase/admin");

    const { data, error } = await supabaseAdmin
      .from("service_orders")
      .select(
        "order_number, currency, total_cents, payment_status, order_status, payment_channel"
      )
      .eq("order_number", input.orderNumber)
      .maybeSingle();

    if (error) {
      console.error(
        "[EliteCV internal payment status]",
        error.code
      );

      return reply({ success: false }, 503);
    }

    if (!data) {
      return reply({ success: false }, 404);
    }

    return reply({
      success: true,
      orderNumber: data.order_number,
      currency: data.currency,
      totalCents: data.total_cents,
      paymentStatus: data.payment_status,
      orderStatus: data.order_status,
      paymentChannel: data.payment_channel,
    });

  } catch {
    return reply({ success: false }, 400);
  }
}
