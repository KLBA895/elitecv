import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { EuMarket } from "./eu-live-guard";
import type { EuDetails } from "./eu-order-details";
import { validateConfirmedEuDocuments, verifyEuStoredFiles, EU_DOCUMENT_BUCKET, type EuUploadIntent } from "./eu-upload-validation";
export { normalizeEuOrderDetails } from "./eu-order-details";

export function euLiveDb(): SupabaseClient {
  return supabaseAdmin as unknown as SupabaseClient;
}

async function storedEuDetails(orderId: string, details: EuDetails) {
  const db = euLiveDb();
  const {data: row,error} = await db.from("eu_live_order_details")
    .select("details,expected_file_count").eq("order_id",orderId).maybeSingle();
  if (error || !row || row.expected_file_count !== details.uploadCount ||
      JSON.stringify(Object.entries(row.details as Record<string,string>).sort()) !==
      JSON.stringify(Object.entries(details.fields).sort())) {
    throw new Error("EU order details mismatch");
  }
}

export async function persistEuOrderDetails(orderId: string, details: EuDetails, market: EuMarket) {
  const db = euLiveDb();
  const {data: order, error: orderError} = await db.from("service_orders")
    .select("market,catalog_version,payment_status,order_status").eq("id", orderId).maybeSingle();
  if (orderError || !order || order.market !== market || order.catalog_version !== "eu-2027-v2" ||
      order.payment_status !== "pending" || order.order_status !== "draft") {
    throw new Error("Invalid EU draft order");
  }
  const {error} = await db.from("eu_live_order_details").upsert({
    order_id: orderId, details:details.fields, expected_file_count:details.uploadCount,
    terms_accepted_at: new Date().toISOString(),
  }, {onConflict:"order_id",ignoreDuplicates:true});
  if (error) throw new Error("Order details could not be stored");
  await storedEuDetails(orderId,details);
}

export async function verifyEuOrderDocuments(orderId: string, details: EuDetails, market: EuMarket) {
  await storedEuDetails(orderId, details);
  const db = euLiveDb();
  const {data: order,error:orderError} = await db.from("service_orders")
    .select("market,catalog_version,payment_status,order_status,plan_key").eq("id",orderId).maybeSingle();
  if (orderError || order?.market !== market || order.catalog_version !== "eu-2027-v2" || order.payment_status !== "pending" ||
      order.order_status !== "draft") throw new Error("EU draft unavailable");
  const {data:rows,error} = await db.from("eu_live_upload_intents")
    .select("order_id,slot,original_name,expected_size,extension,confirmed_at,document_type,storage_path").eq("order_id",orderId).order("slot");
  const {data:docs,error:docsError} = await db.from("order_documents")
    .select("document_type,storage_path,status,deleted_at").eq("order_id",orderId);
  if (error || !rows || docsError || !docs) throw new Error("EU documents not verified");
  validateConfirmedEuDocuments(orderId,details.uploadCount,details.fields.jobSource,
    String(order.plan_key).startsWith("interview"),rows,docs);
  await verifyEuStoredFiles(db.storage.from(EU_DOCUMENT_BUCKET),orderId,rows as EuUploadIntent[]);
}
