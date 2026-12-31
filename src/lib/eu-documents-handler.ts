import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { hashOrderAccessToken } from "@/lib/customer-access/order-token";
import { getEuLiveOriginMarket, type EuMarket } from "@/lib/eu-live-guard";
import { MAX_FILE_SIZE, TYPES, type EuUploadIntent, parseManifest, validBytes, euUploadTokenShape, validEuUploadAccess, validateEuUploadIntents, inspectEuStoredObject, EU_DOCUMENT_BUCKET } from "@/lib/eu-upload-validation";

const BUCKET = EU_DOCUMENT_BUCKET;
type Intent = EuUploadIntent;

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: {
    "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer",
  } });
}

async function authorizedOrder(db: SupabaseClient, token: unknown, market: EuMarket) {
  if (!euUploadTokenShape(token)) return null;
  const {data: access, error} = await db.from("order_access_tokens")
    .select("order_id,expires_at,revoked_at").eq("token_hash",hashOrderAccessToken(token)).maybeSingle();
  if (error || !access) return null;
  const {data: order, error: orderError} = await db.from("service_orders").select("id,market,catalog_version,payment_status,order_status")
    .eq("id",access.order_id).maybeSingle();
  return !orderError && validEuUploadAccess(access,order,market,Date.now()) ? String(access.order_id) : null;
}

async function intentsFor(db: SupabaseClient, orderId: string): Promise<Intent[]> {
  const {data,error} = await db.from("eu_live_upload_intents").select(
    "order_id,slot,original_name,expected_size,document_type,extension,storage_path,confirmed_at"
  ).eq("order_id",orderId).order("slot");
  if (error) throw new Error("Upload metadata unavailable");
  return (data ?? []) as Intent[];
}

export async function handleEuDocuments(request: Request, getDb: () => SupabaseClient, storageBaseUrl: string) {
  const market = getEuLiveOriginMarket(request.headers);
  if (!market) return reply({success:false},403);
  try {
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({success:false},415);
    const raw = await request.text();
    if (raw.length > 12000) return reply({success:false},413);
    const input = JSON.parse(raw);
    if (!input || typeof input !== "object" || Array.isArray(input)) return reply({success:false},400);
    if (Object.keys(input).some(k => !["action","token","files"].includes(k)) ||
        (input.action !== "prepare" && input.action !== "complete") ||
        (input.action === "complete" && "files" in input)) return reply({success:false},400);
    const db = getDb();
    const orderId = await authorizedOrder(db,input.token,market);
    if (!orderId) return reply({success:false,error:"Invalid upload access"},403);
    const storage = db.storage.from(BUCKET);
    if (input.action === "prepare") {
      const manifest = parseManifest(input.files);
      const {data:details,error:detailsError} = await db.from("eu_live_order_details")
        .select("expected_file_count").eq("order_id",orderId).maybeSingle();
      if (detailsError || details?.expected_file_count !== manifest.length) return reply({success:false},400);
      const {error: insertError} = await db.from("eu_live_upload_intents").upsert(
        manifest.map(f => ({
          order_id: orderId, slot:f.slot, original_name:f.name, expected_size:f.size, document_type:f.kind,
          extension:f.extension, storage_path:`${orderId}/eu-${randomUUID()}.${f.extension}`,
        })), {onConflict:"order_id,slot",ignoreDuplicates:true}
      );
      if (insertError) throw new Error("Upload reservation failed");
      const rows = await intentsFor(db,orderId);
      validateEuUploadIntents(orderId,manifest.length,rows);
      if (rows.some((r,i) => r.slot !== i ||
          r.original_name !== manifest[i].name || r.expected_size !== manifest[i].size ||
          r.document_type !== manifest[i].kind || r.extension !== manifest[i].extension)) {
        return reply({success:false,error:"Upload selection changed; start a new order"},409);
      }
      const files = [];
      for (const r of rows) {
        const state = await inspectEuStoredObject(storage,r.storage_path,r.expected_size);
        if (r.confirmed_at) {
          if (state !== "valid") throw new Error("Confirmed file unavailable");
          files.push({slot:r.slot,uploaded:true,mime:TYPES[r.extension]});
          continue;
        }
        // Inspect metadata before transferring bytes; recheck the blob after download.
        if (state === "valid") {
          const existing = await storage.download(r.storage_path);
          if (existing.error || !existing.data) throw new Error("Upload read unavailable");
          if (existing.data.size === r.expected_size &&
              validBytes(new Uint8Array(await existing.data.arrayBuffer()),r.extension)) {
            files.push({slot:r.slot,uploaded:true,mime:TYPES[r.extension]});
            continue;
          }
        }
        if (state !== "missing") {
          const removed = await storage.remove([r.storage_path]);
          if (removed.error) throw new Error("Invalid upload could not be reset");
        }
        const {data,error} = await storage.createSignedUploadUrl(r.storage_path,{upsert:false});
        if (error || !data?.signedUrl) throw new Error("Upload URL unavailable");
        const signed = new URL(data.signedUrl);
        const storageOrigin = new URL(storageBaseUrl).origin;
        if (signed.protocol !== "https:" || signed.origin !== storageOrigin || signed.username || signed.password) throw new Error("Invalid storage URL");
        files.push({slot:r.slot,uploaded:false,url:signed.href,mime:TYPES[r.extension]});
      }
      return reply({success:true,files});
    }
    if (input.action === "complete") {
      const {data:details,error:detailsError} = await db.from("eu_live_order_details")
        .select("expected_file_count").eq("order_id",orderId).maybeSingle();
      if (detailsError || !details) return reply({success:false},400);
      const rows = await intentsFor(db,orderId);
      validateEuUploadIntents(orderId,details.expected_file_count,rows);
      for (const r of rows) {
        const state = await inspectEuStoredObject(storage,r.storage_path,r.expected_size);
        if (r.confirmed_at) {
          if (state !== "valid") throw new Error("Confirmed file unavailable");
          continue;
        }
        if (state !== "valid") {
          if (state === "invalid") {
            const removed = await storage.remove([r.storage_path]);
            if (removed.error) throw new Error("Invalid upload could not be reset");
          }
          return reply({success:false,error:"File content could not be verified"},400);
        }
        const {data:blob,error} = await storage.download(r.storage_path);
        if (error || !blob) throw new Error("Upload read unavailable");
        if (blob.size !== r.expected_size || blob.size > MAX_FILE_SIZE ||
            !validBytes(new Uint8Array(await blob.arrayBuffer()),r.extension)) {
          const removed = await storage.remove([r.storage_path]);
          if (removed.error) throw new Error("Invalid upload could not be reset");
          return reply({success:false,error:"File content could not be verified"},400);
        }
        const {error:metadataError} = await db.from("order_documents").upsert({
          order_id:orderId,document_type:r.document_type,storage_path:r.storage_path,status:"draft",
        },{onConflict:"storage_path",ignoreDuplicates:true});
        if (metadataError) throw new Error("Document metadata unavailable");
        const {error:confirmError} = await db.from("eu_live_upload_intents")
          .update({confirmed_at:new Date().toISOString()}).eq("order_id",orderId).eq("slot",r.slot);
        if (confirmError) throw new Error("Document confirmation failed");
      }
      return reply({success:true,uploadedCount:rows.length});
    }
    return reply({success:false},400);
  } catch {
    return reply({success:false,error:"Document upload could not be completed"},400);
  }
}
