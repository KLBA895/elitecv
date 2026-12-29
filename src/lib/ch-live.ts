import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { resolveRequestMarket } from "@/lib/market-request";
import { getMarketFromHost } from "@/lib/markets";

export function chLiveDb(): SupabaseClient {
  return supabaseAdmin as unknown as SupabaseClient;
}

export function isChLiveRequest(headers: Headers): boolean {
  return process.env.VERCEL_ENV === "production" &&
    process.env.ELITECV_CH_CHECKOUT_MODE === "live" &&
    resolveRequestMarket(headers) === "CH";
}

export function isChLiveOrigin(headers: Headers): boolean {
  if (!isChLiveRequest(headers)) return false;
  try {
    const origin = new URL(headers.get("origin") ?? "");
    return origin.protocol === "https:" && getMarketFromHost(origin.host) === "CH";
  } catch { return false; }
}

const detailLimits = {
  applicationType: 30, jobSource: 30, company: 200, targetRole: 200,
  companyWebsite: 2000, jobText: 20000, jobLink: 2000,
  linkedinUrl: 2000, interviewDate: 30, message: 8000,
} as const;

type ChDetails = {fields: Record<string,string>; uploadCount: number};
type ChQuote = {plan: string; coverLetterLanguages: readonly string[]};

export function normalizeChOrderDetails(value: unknown, uploadCount: unknown, quote: ChQuote): ChDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid order details");
  }
  const input = value as Record<string, unknown>;
  if (input.acceptedTerms !== true || Object.keys(input).some(
    k => k !== "acceptedTerms" && !Object.prototype.hasOwnProperty.call(detailLimits, k)
  )) throw new Error("Invalid order details");
  const details: Record<string, string> = {};
  for (const [field, max] of Object.entries(detailLimits)) {
    const v = input[field];
    if (v === undefined) continue;
    if (typeof v !== "string" || v.length > max) throw new Error("Invalid order details");
    if (v.trim()) details[field] = v.trim();
  }
  if (typeof uploadCount !== "number" || !Number.isSafeInteger(uploadCount) ||
      uploadCount < 0 || uploadCount > 10) throw new Error("Invalid file count");
  const interview = ["interviewPreparation","interviewSimulation","interviewSimulationAnalysis","interviewBundle"].includes(quote.plan);
  if (interview || quote.coverLetterLanguages.length > 0) {
    if (!details.company || !details.targetRole ||
        !["initiative","specific"].includes(details.applicationType ?? "")) throw new Error("Application details required");
    if (interview && (details.applicationType !== "specific" || uploadCount < 1)) throw new Error("Interview documents required");
    if (details.applicationType === "specific") {
      if (!["text","link","upload"].includes(details.jobSource ?? "") ||
          (details.jobSource === "text" && !details.jobText) ||
          (details.jobSource === "link" && !details.jobLink) ||
          (details.jobSource === "upload" && uploadCount < (interview ? 2 : 1))) throw new Error("Job advertisement required");
    }
  }
  for (const field of ["companyWebsite","jobLink","linkedinUrl"]) {
    if (!details[field]) continue;
    const url = new URL(details[field]);
    if (!["https:","http:"].includes(url.protocol) || url.username || url.password) throw new Error("Invalid URL");
  }
  return {fields:details,uploadCount};
}

async function storedChDetails(orderId: string, details: ChDetails) {
  const db = chLiveDb();
  const {data: row,error} = await db.from("ch_live_order_details")
    .select("details,expected_file_count").eq("order_id",orderId).maybeSingle();
  if (error || !row || row.expected_file_count !== details.uploadCount ||
      JSON.stringify(Object.entries(row.details as Record<string,string>).sort()) !==
      JSON.stringify(Object.entries(details.fields).sort())) {
    throw new Error("CH order details mismatch");
  }
}

export async function persistChOrderDetails(orderId: string, details: ChDetails) {
  const db = chLiveDb();
  const {data: order, error: orderError} = await db.from("service_orders")
    .select("market,payment_status,order_status").eq("id", orderId).maybeSingle();
  if (orderError || !order || order.market !== "CH" ||
      order.payment_status !== "pending" || order.order_status !== "draft") {
    throw new Error("Invalid CH draft order");
  }
  const {error} = await db.from("ch_live_order_details").upsert({
    order_id: orderId, details:details.fields, expected_file_count:details.uploadCount,
    terms_accepted_at: new Date().toISOString(),
  }, {onConflict:"order_id",ignoreDuplicates:true});
  if (error) throw new Error("Order details could not be stored");
  await storedChDetails(orderId,details);
}

export async function verifyChOrderDocuments(orderId: string, details: ChDetails) {
  await storedChDetails(orderId, details);
  const db = chLiveDb();
  const {data: order,error:orderError} = await db.from("service_orders")
    .select("market,payment_status,order_status,plan_key").eq("id",orderId).maybeSingle();
  if (orderError || order?.market !== "CH" || order.payment_status !== "pending" ||
      order.order_status !== "draft") throw new Error("CH draft unavailable");
  const {data:rows,error} = await db.from("ch_live_upload_intents")
    .select("confirmed_at,document_type").eq("order_id",orderId);
  if (error || !rows || rows.length !== details.uploadCount ||
      rows.some(row => !row.confirmed_at) ||
      (details.fields.jobSource === "upload" && !rows.some(row => row.document_type === "job_advertisement")) ||
      (String(order.plan_key).startsWith("interview") && !rows.some(row => row.document_type === "customer_upload"))) {
    throw new Error("CH documents not verified");
  }
}
