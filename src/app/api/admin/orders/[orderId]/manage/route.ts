import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_STATUSES = [
  "new",
  "in_progress",
  "waiting",
  "completed",
];

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
    },
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const authorization = await requireAdminApi([
    "owner",
    "admin",
    "operator",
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

    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return reply({
        success: false,
        error: "Invalid request body",
      }, 400);
    }

    const input = body as Record<string, unknown>;

    const allowedFields = [
      "processingStatus",
      "internalNotes",
      "assignedTo",
    ];

    const keys = Object.keys(input);

    if (
      keys.length === 0 ||
      keys.some(key => !allowedFields.includes(key))
    ) {
      return reply({
        success: false,
        error: "Invalid fields",
      }, 400);
    }

    const hasStatus = Object.hasOwn(input, "processingStatus");
    const hasNotes = Object.hasOwn(input, "internalNotes");
    const hasAssignment = Object.hasOwn(input, "assignedTo");

    if (
      hasStatus &&
      (
        typeof input.processingStatus !== "string" ||
        !ALLOWED_STATUSES.includes(input.processingStatus)
      )
    ) {
      return reply({
        success: false,
        error: "Invalid processing status",
      }, 400);
    }

    if (
      hasNotes &&
      (
        typeof input.internalNotes !== "string" ||
        input.internalNotes.length > 10000
      )
    ) {
      return reply({
        success: false,
        error: "Invalid internal notes",
      }, 400);
    }

    if (
      hasAssignment &&
      input.assignedTo !== null &&
      (
        typeof input.assignedTo !== "string" ||
        !UUID_PATTERN.test(input.assignedTo)
      )
    ) {
      return reply({
        success: false,
        error: "Invalid assignment",
      }, 400);
    }

    const { data, error } = await supabaseAdmin.rpc(
      "admin_update_service_order",
      {
        p_order_id: orderId,
        p_actor_id: authorization.admin.userId,

        p_update_processing_status: hasStatus,
        p_processing_status: hasStatus
          ? input.processingStatus as string
          : null,

        p_update_internal_notes: hasNotes,
        p_internal_notes: hasNotes
          ? input.internalNotes as string
          : null,

        p_update_assigned_to: hasAssignment,
        p_assigned_to: hasAssignment
          ? input.assignedTo as string | null
          : null,
      }
    );

    if (error) {
      console.error("[EliteCV admin update]", {
        code: error.code,
        message: error.message,
      });

      return reply({
        success: false,
        error: "Order update failed",
      }, 400);
    }

    return reply({
      success: true,
      data,
    });

  } catch {
    return reply({
      success: false,
      error: "Unexpected request failure",
    }, 500);
  }
}