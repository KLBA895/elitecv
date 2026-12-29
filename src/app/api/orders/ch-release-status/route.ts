import { chPreviewOrigin } from "@/lib/ch-preview";
import { isChLiveRequest } from "@/lib/ch-live";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const mode = isChLiveRequest(request.headers) ? "live"
    : chPreviewOrigin(request.headers) || process.env.NODE_ENV === "development"
    ? "test" : "catalog";
  return Response.json({ mode }, {
    headers: { "Cache-Control": "no-store, private" },
  });
}
