import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestMarket } from "./lib/market-request";

/**
 * Rollout guard, not an authentication or payment authorization mechanism.
 * Do not activate DE/AT until checkout, legal pages and country content are ready.
 */
export function proxy(request: NextRequest) {
  const market = resolveRequestMarket(request.headers);
  const isDevelopment = process.env.NODE_ENV === "development";
  // Only the new local preview routes are covered; existing live admin paths stay unchanged.
  const previewAdminPath = [
    "/admin/preview", "/admin/preview-login", "/admin/preview-logout",
    "/admin/dach-preview", "/admin/interview-preview", "/admin/talent-preview",
  ].some((path) => request.nextUrl.pathname === path || request.nextUrl.pathname.startsWith(path + "/"));
  if (previewAdminPath && !isDevelopment) {
    return new NextResponse("Not found", { status: 404, headers: {
      "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow",
    } });
  }


  // Protect all routes, not just the homepage, on unreleased market domains.
  // Local development (including explicit market simulations) remains available.
  if (!isDevelopment && (market === "DE" || market === "AT")) {
    return new NextResponse("Diese Länderversion ist noch nicht freigeschaltet.", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const response = NextResponse.next();
  if (previewAdminPath) response.headers.set("Cache-Control", "no-store");

  // Keep legacy CH production behavior intact. On non-live hosts and local
  // previews, prevent indexing of all pages and files via the response header.
  if (isDevelopment || market !== "CH" || process.env.VERCEL_ENV === "preview") {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}
