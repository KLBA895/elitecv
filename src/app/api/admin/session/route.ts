import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/admin-auth/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAdminContext();

  if (!admin) {
    return NextResponse.json(
      { success: false },
      {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  return NextResponse.json(
    {
      success: true,
      role: admin.role,
      email: admin.email,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
