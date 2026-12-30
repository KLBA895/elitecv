import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { EuMarket } from "./eu-live-guard";

export function euLiveDb(): SupabaseClient {
  return supabaseAdmin as unknown as SupabaseClient;
}

const detailLimits = {
  applicationType: 30, jobSource: 30, company: 200, targetRole: 200,
  companyWebsite: 2000, jobText: 20000, jobLink: 2000,
  linkedinUrl: 2000, interviewDate: 30, message: 8000,
} as const;

type EuDetails = {fields: Record<string,string>; uploadCount: number};
type EuQuote = {plan: string; coverLetterLanguages: readonly string[]};

export function normalizeEuOrderDetails(value: unknown, uploadCount: unknown, quote: EuQuote): EuDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid order details");
  }
  const input = value as Record<string, unknown>;
  if (input.acceptedTerms !== true || input.earlyServiceStart !== true || input.acknowledgeRightLoss !== true || Object.keys(input).some(
    k => !["acceptedTerms","earlyServiceStart","acknowledgeRightLoss"].includes(k) && !Object.prototype.hasOwnProperty.call(detailLimits, k)
  )) throw new Error("Invalid order details");
  // The timestamp is persisted separately as terms_accepted_at by the server.
  const details: Record<string, string> = { earlyServiceStart: "yes", acknowledgeRightLoss: "yes", legalConsentVersion: "eu-2026-12-30-v1" };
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
    .select("confirmed_at,document_type").eq("order_id",orderId);
  if (error || !rows || rows.length !== details.uploadCount ||
      rows.some(row => !row.confirmed_at) ||
      (details.fields.jobSource === "upload" && !rows.some(row => row.document_type === "job_advertisement")) ||
      (String(order.plan_key).startsWith("interview") && !rows.some(row => row.document_type === "customer_upload"))) {
    throw new Error("EU documents not verified");
  }
}
