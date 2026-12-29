import { euPreviewOrigin } from "@/lib/eu-preview-guard";
import { getEuLiveMarket } from "@/lib/eu-live-guard";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const mode = getEuLiveMarket(request.headers) ? "live" : euPreviewOrigin(request.headers) ? "test" : "catalog";
  return Response.json({mode},{headers:{"Cache-Control":"no-store"}});
}
