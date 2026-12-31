import { euLiveDb } from "@/lib/eu-live";
import { handleEuDocuments } from "@/lib/eu-documents-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleEuDocuments(request, euLiveDb, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
}
