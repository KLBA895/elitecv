import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

function validFilter(value: string): boolean {
  return /^[a-z_]{1,40}$/.test(value);
}

export async function GET(request: NextRequest) {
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
    const params = request.nextUrl.searchParams;

    const rawPage = Number(params.get("page") ?? "1");
    const rawLimit = Number(params.get("limit") ?? "25");

    const page = Number.isSafeInteger(rawPage)
      ? Math.max(1, Math.min(10000, rawPage))
      : 1;

    const limit = Number.isSafeInteger(rawLimit)
      ? Math.max(1, Math.min(100, rawLimit))
      : 25;

    const search = (params.get("search") ?? "")
      .trim()
      .slice(0, 254);

    const status = (params.get("status") ?? "").trim();
    const paymentStatus = (
      params.get("paymentStatus") ?? ""
    ).trim();

    const market = (params.get("market") ?? "").trim();

    if (
      (status && !validFilter(status)) ||
      (paymentStatus && !validFilter(paymentStatus))
    ) {
      return reply({
        success: false,
        error: "Invalid filter",
      }, 400);
    }

    if (market && !["CH", "DE", "AT"].includes(market)) {
      return reply({
        success: false,
        error: "Invalid market",
      }, 400);
    }

    let query = supabaseAdmin
      .from("service_orders")
      .select(`
        id,
        order_number,
        customer_id,
        market,
        currency,
        plan_key,
        catalog_version,
        payment_channel,
        subtotal_cents,
        discount_cents,
        total_cents,
        payment_status,
        order_status,
        processing_status,
        assigned_to,
        processing_updated_at,
        created_at,
        updated_at,
        customers!service_orders_customer_id_fkey (
          first_name,
          last_name,
          email
        )
      `, { count: "exact" });

    if (status) {
      query = query.eq("processing_status", status);
    }

    if (paymentStatus) {
      query = query.eq("payment_status", paymentStatus);
    }

    if (market) {
      query = query.eq("market", market);
    }

    if (search) {
      if (/^[0-9]+$/.test(search)) {
        const orderNumber = Number(search);

        if (!Number.isSafeInteger(orderNumber)) {
          return reply({
            success: false,
            error: "Invalid order number",
          }, 400);
        }

        query = query.eq("order_number", orderNumber);

      } else if (
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(search)
      ) {
        query = query.eq("id", search);

      } else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(search)) {
        const { data: customers, error: customerError } =
          await supabaseAdmin
            .from("customers")
            .select("id")
            .eq("email", search.toLowerCase())
            .limit(100);

        if (customerError) {
          return reply({
            success: false,
            error: "Customer search unavailable",
          }, 500);
        }

        const customerIds = (customers ?? []).map(
          customer => customer.id
        );

        if (customerIds.length === 0) {
          return reply({
            success: true,
            data: [],
            pagination: {
              page,
              limit,
              total: 0,
              pages: 0,
            },
          });
        }

        query = query.in("customer_id", customerIds);

      } else {
        return reply({
          success: false,
          error: "Search by order number, order ID or exact email address.",
        }, 400);
      }
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      console.error("[EliteCV admin orders]", {
        code: error.code,
        message: error.message,
      });

      return reply({
        success: false,
        error: "Unable to load orders",
      }, 500);
    }

    return reply({
      success: true,
      data: data ?? [],
      pagination: {
        page,
        limit,
        total: count ?? 0,
        pages: Math.ceil((count ?? 0) / limit),
      },
    });

  } catch {
    console.error("[EliteCV admin orders] Request failed");

    return reply({
      success: false,
      error: "Unexpected request failure",
    }, 500);
  }
}
