import { NextRequest, NextResponse } from "next/server";
import { hashOrderAccessToken } from "@/lib/customer-access/order-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function GET() {
  return reply({ success: false, code: "method-not-allowed" }, 405);
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    if (!contentType.toLowerCase().startsWith("application/json")) {
      return reply({ success: false }, 415);
    }

    const raw = await request.text();

    if (raw.length > 4096) {
      return reply({ success: false }, 413);
    }

    let body: unknown;

    try {
      body = JSON.parse(raw);
    } catch {
      return reply({ success: false }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false }, 400);
    }

    const input = body as Record<string, unknown>;

    if (
      Object.keys(input).some(
        key => !["orderNumber", "token"].includes(key)
      )
    ) {
      return reply({ success: false }, 400);
    }

    const { orderNumber, token } = input;

    if (
      typeof orderNumber !== "number" ||
      !Number.isSafeInteger(orderNumber) ||
      orderNumber < 1 ||
      typeof token !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(token)
    ) {
      return reply({ success: false }, 400);
    }

    const tokenHash = hashOrderAccessToken(token);

    const { supabaseAdmin } = await import("@/lib/supabase/admin");

    const { data: access, error: accessError } =
      await supabaseAdmin
        .from("order_access_tokens")
        .select("order_id, expires_at, revoked_at")
        .eq("token_hash", tokenHash)
        .maybeSingle();

    if (accessError) {
      console.error("[EliteCV access lookup]", accessError.code);
      return reply({ success: false }, 503);
    }

    if (
      !access ||
      access.revoked_at ||
      new Date(access.expires_at).getTime() <= Date.now()
    ) {
      return reply({ success: false, code: "access-denied" }, 403);
    }

    const { data: order, error: orderError } =
      await supabaseAdmin
        .from("service_orders")
        .select(
          "order_number, currency, total_cents, payment_status, order_status"
        )
        .eq("id", access.order_id)
        .eq("order_number", orderNumber)
        .maybeSingle();

    if (orderError) {
      console.error("[EliteCV order lookup]", orderError.code);
      return reply({ success: false }, 503);
    }

    if (!order) {
      return reply({ success: false, code: "access-denied" }, 403);
    }

    return reply({
      success: true,
      orderNumber: order.order_number,
      currency: order.currency,
      totalCents: order.total_cents,
      paymentStatus: order.payment_status,
      orderStatus: order.order_status,
    });

  } catch {
    console.error("[EliteCV customer status] Request failed");
    return reply({ success: false }, 500);
  }
}
