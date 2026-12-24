import { NextResponse } from "next/server";
import { PREVIEW_COOKIE, localFormOrigin } from "@/lib/admin-auth/preview-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const origin = localFormOrigin(request.headers);
  if (!origin) return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  const response = NextResponse.redirect(new URL("/admin/preview-login", origin), 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.cookies.set(PREVIEW_COOKIE, "", {
    httpOnly: true, sameSite: "strict", secure: false, path: "/admin", maxAge: 0, expires: new Date(0),
  });
  return response;
}
