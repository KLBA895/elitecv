import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { hashOrderAccessToken } from "@/lib/customer-access/order-token";
import { euLiveDb } from "@/lib/eu-live";
import { getEuLiveOriginMarket, type EuMarket } from "@/lib/eu-live-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "elitecv-order-documents";
const MAX_FILES = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_SIZE = 30 * 1024 * 1024;
const TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
} as const;
type Extension = keyof typeof TYPES;
type Manifest = { slot: number; name: string; size: number; kind: "customer_upload" | "job_advertisement"; extension: Extension };
type Intent = {
  order_id: string; slot: number; original_name: string; expected_size: number;
  document_type: Manifest["kind"]; extension: Extension; storage_path: string; confirmed_at: string | null;
};

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: {
    "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer",
  } });
}

function parseManifest(value: unknown): Manifest[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_FILES) throw new Error("Invalid files");
  const result = value.map((v, slot): Manifest => {
    if (!v || typeof v !== "object" || Object.keys(v).some(k => !["name","size","kind"].includes(k)) ||
        typeof v.name !== "string" || v.name.length < 1 || v.name.length > 255 ||
        /[\\/\u0000-\u001f]/.test(v.name) ||
        !Number.isSafeInteger(v.size) || v.size < 1 || v.size > MAX_FILE_SIZE ||
        !["customer_upload","job_advertisement"].includes(v.kind)) throw new Error("Invalid file");
    const extension = v.name.split(".").pop()?.toLowerCase() ?? "";
    if (!Object.prototype.hasOwnProperty.call(TYPES, extension)) throw new Error("Invalid file type");
    if (extension === "txt" && v.kind !== "job_advertisement") throw new Error("Invalid file type");
    return {slot, name: v.name, size: v.size, kind: v.kind, extension: extension as Extension};
  });
  if (result.reduce((sum, item) => sum + item.size, 0) > MAX_TOTAL_SIZE) throw new Error("Upload too large");
  if (result.filter(v => v.kind === "job_advertisement").length > 1) throw new Error("Invalid job advertisement");
  return result;
}

function validBytes(bytes: Uint8Array, extension: Extension): boolean {
  if (extension === "pdf") return new TextDecoder().decode(bytes.slice(0,5)) === "%PDF-";
  if (extension === "docx") return bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (extension === "doc") return bytes.length >= 8 && bytes[0] === 0xd0 &&
    bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  try {
    return !bytes.includes(0) && Boolean(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  } catch { return false; }
}

async function authorizedOrder(token: unknown, market: EuMarket) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const db = euLiveDb();
  const {data: access, error} = await db.from("order_access_tokens")
    .select("order_id,expires_at,revoked_at").eq("token_hash",hashOrderAccessToken(token)).maybeSingle();
  if (error || !access || access.revoked_at || new Date(access.expires_at).getTime() <= Date.now()) return null;
  const {data: order, error: orderError} = await db.from("service_orders").select("id,market,catalog_version,payment_status,order_status")
    .eq("id",access.order_id).maybeSingle();
  return !orderError && order?.market === market && order.catalog_version === "eu-2027-v2" && order.payment_status === "pending" &&
    order.order_status === "draft" ? String(order.id) : null;
}

async function intentsFor(orderId: string): Promise<Intent[]> {
  const {data,error} = await euLiveDb().from("eu_live_upload_intents").select(
    "order_id,slot,original_name,expected_size,document_type,extension,storage_path,confirmed_at"
  ).eq("order_id",orderId).order("slot");
  if (error) throw new Error("Upload metadata unavailable");
  return (data ?? []) as Intent[];
}

export async function POST(request: NextRequest) {
  const market = getEuLiveOriginMarket(request.headers);
  if (!market) return reply({success:false},403);
  try {
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({success:false},415);
    const raw = await request.text();
    if (raw.length > 12000) return reply({success:false},413);
    const input = JSON.parse(raw);
    if (!input || typeof input !== "object" || Array.isArray(input)) return reply({success:false},400);
    const orderId = await authorizedOrder(input.token,market);
    if (!orderId) return reply({success:false,error:"Invalid upload access"},403);
    const db = euLiveDb();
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
      const rows = await intentsFor(orderId);
      if (rows.length !== manifest.length || rows.some((r,i) => r.slot !== i ||
          r.original_name !== manifest[i].name || r.expected_size !== manifest[i].size ||
          r.document_type !== manifest[i].kind || r.extension !== manifest[i].extension)) {
        return reply({success:false,error:"Upload selection changed; start a new order"},409);
      }
      const files = [];
      for (const r of rows) {
        if (r.confirmed_at) {
          files.push({slot:r.slot,uploaded:true,mime:TYPES[r.extension]});
          continue;
        }
        // Check for an already uploaded object when a browser retries.
        const existing = await storage.download(r.storage_path);
        if (existing.data) {
          if (existing.data.size === r.expected_size &&
              validBytes(new Uint8Array(await existing.data.arrayBuffer()),r.extension)) {
            files.push({slot:r.slot,uploaded:true,mime:TYPES[r.extension]});
            continue;
          }
          const removed = await storage.remove([r.storage_path]);
          if (removed.error) throw new Error("Invalid upload could not be reset");
        }
        const {data,error} = await storage.createSignedUploadUrl(r.storage_path,{upsert:false});
        if (error || !data?.signedUrl) throw new Error("Upload URL unavailable");
        const signed = new URL(data.signedUrl);
        const storageOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
        if (signed.protocol !== "https:" || signed.origin !== storageOrigin) throw new Error("Invalid storage URL");
        files.push({slot:r.slot,uploaded:false,url:signed.href,mime:TYPES[r.extension]});
      }
      return reply({success:true,files});
    }
    if (input.action === "complete") {
      const rows = await intentsFor(orderId);
      if (!rows.length || rows.length > MAX_FILES ||
          rows.reduce((sum,r) => sum+r.expected_size,0) > MAX_TOTAL_SIZE) return reply({success:false},400);
      for (const r of rows) {
        if (r.confirmed_at) continue;
        const {data:blob,error} = await storage.download(r.storage_path);
        if (error || !blob || blob.size !== r.expected_size || blob.size > MAX_FILE_SIZE ||
            !validBytes(new Uint8Array(await blob.arrayBuffer()),r.extension)) {
          if (blob) await storage.remove([r.storage_path]);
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
