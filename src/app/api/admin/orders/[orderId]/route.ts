import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
    },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const authorization = await requireAdminApi([
    "owner",
    "admin",
    "operator",
    "viewer",
  ]);

  if (!authorization.success) {
    return authorization.response;
  }

  try {
    const { orderId } = await context.params;

    if (!UUID_PATTERN.test(orderId)) {
      return reply({
        success: false,
        error: "Invalid order ID",
      }, 400);
    }

    const { data: order, error: orderError } =
      await supabaseAdmin
        .from("service_orders")
        .select(`
          *,
          customers!service_orders_customer_id_fkey (
            id,
            first_name,
            last_name,
            email,
            market,
            preferred_language
          )
        `)
        .eq("id", orderId)
        .maybeSingle();

    if (orderError) {
      console.error("[EliteCV detail]", orderError.code);
      return reply({
        success: false,
        error: "Unable to load order",
      }, 500);
    }

    if (!order) {
      return reply({
        success: false,
        error: "Order not found",
      }, 404);
    }

    const [
      itemsResult,
      paymentsResult,
      documentsResult,
      auditResult,
    ] = await Promise.all([
      supabaseAdmin
        .from("order_items")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true }),

      supabaseAdmin
        .from("payment_events")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false }),

      supabaseAdmin
        .from("order_documents")
        .select(`
          id,
          document_type,
          document_language,
          version,
          status,
          retention_until,
          deleted_at,
          created_at
        `)
        .eq("order_id", orderId)
        .order("created_at", { ascending: false }),

      supabaseAdmin
        .from("order_management_audit")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false }),
    ]);

    for (const result of [
      itemsResult,
      paymentsResult,
      documentsResult,
      auditResult,
    ]) {
      if (result.error) {
        console.error(
          "[EliteCV related data]",
          result.error.code
        );

        return reply({
          success: false,
          error: "Order history unavailable",
        }, 500);
      }
    }

    return reply({
      success: true,
      data: {
        order,
        items: itemsResult.data ?? [],
        paymentEvents: paymentsResult.data ?? [],
        documents: documentsResult.data ?? [],
        audit: auditResult.data ?? [],
      },
    });

  } catch {
    console.error("[EliteCV detail] Request failed");

    return reply({
      success: false,
      error: "Unexpected request failure",
    }, 500);
  }
}