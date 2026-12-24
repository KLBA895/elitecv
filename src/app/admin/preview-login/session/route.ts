import { NextResponse } from "next/server";
import {
  PREVIEW_COOKIE, SESSION_SECONDS, getPreviewConfig, localFormOrigin, previewLoginUrl,
  passwordMatches, issuePreviewSession, createPreviewLoginLimiter, readPreviewLoginForm,
} from "@/lib/admin-auth/preview-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const takeAttempt = createPreviewLoginLimiter();

function redirectTo(origin: string, path: string) {
  const response = NextResponse.redirect(new URL(path, origin), 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const origin = localFormOrigin(request.headers);
  if (!origin) return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  const config = getPreviewConfig();
  if (!config) return redirectTo(origin, previewLoginUrl(null, "setup"));
  if (!takeAttempt()) return redirectTo(origin, previewLoginUrl(null, "limited"));
  const input = await readPreviewLoginForm(request);
  if (!input || !passwordMatches(input.password, config)) return redirectTo(origin, previewLoginUrl(input?.next, "invalid"));
  const response = redirectTo(origin, input.next);
  // Loopback over ordinary HTTP only. In production a real auth provider and HTTPS are required.
  response.cookies.set(PREVIEW_COOKIE, issuePreviewSession(config), {
    httpOnly: true, sameSite: "strict", secure: false, path: "/admin", maxAge: SESSION_SECONDS,
  });
  return response;
}
