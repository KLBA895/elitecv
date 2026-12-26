import "server-only";

import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminRole =
  | "owner"
  | "admin"
  | "operator"
  | "viewer";

export interface AdminContext {
  userId: string;
  email: string;
  role: AdminRole;
}

const VALID_ROLES: AdminRole[] = [
  "owner",
  "admin",
  "operator",
  "viewer",
];

export async function getAdminContext(): Promise<AdminContext | null> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: membership, error } = await supabase
    .from("admin_members")
    .select("role, active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    error ||
    !membership ||
    membership.active !== true ||
    !VALID_ROLES.includes(membership.role as AdminRole)
  ) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    role: membership.role as AdminRole,
  };
}

export async function requireAdminApi(
  allowedRoles: AdminRole[] = VALID_ROLES
) {
  try {
    const admin = await getAdminContext();

    if (!admin) {
      return {
        success: false as const,
        response: NextResponse.json(
          { success: false, error: "Unauthorized" },
          { status: 401 }
        ),
      };
    }

    if (!allowedRoles.includes(admin.role)) {
      return {
        success: false as const,
        response: NextResponse.json(
          { success: false, error: "Forbidden" },
          { status: 403 }
        ),
      };
    }

    return { success: true as const, admin };
  } catch {
    return {
      success: false as const,
      response: NextResponse.json(
        { success: false, error: "Authentication unavailable" },
        { status: 503 }
      ),
    };
  }
}
