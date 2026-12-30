import type { SupabaseClient } from "@supabase/supabase-js";
import type { SendMailOptions } from "nodemailer";
import { EU_CONTRACT_COPY_VERSION } from "@/lib/eu-contract-snapshot";
import { EU_IMMEDIATE_CONSENT_VERSION } from "@/lib/eu-order-details";
import { PRODUCTS, PLAN_KEYS, getProductForMarket } from "@/lib/eu-preview-products";
import { MARKETS } from "@/lib/markets";
import { MARKET_TERMS } from "@/lib/market-content";
import { formatMarketPrice } from "@/lib/order-pricing";

type Audience = "customer" | "internal";
export type FulfillmentDependencies = {
  db: SupabaseClient;
  sendMail: (options: SendMailOptions) => Promise<unknown>;
  generateAccessCode: () => string;
  hashAccessCode: (code: string) => string;
  now: () => number;
  contactTo?: string;
  smtpFromDE?: string;
  smtpFromAT?: string;
};

function label(market: "DE" | "AT", key: string, lang: "de" | "en"): string {
  if (key === "referenceAnalysis") return MARKET_TERMS[market][lang].referenceAnalysisName;
  return Object.prototype.hasOwnProperty.call(PRODUCTS,key)
    ? getProductForMarket(market,key as keyof typeof PRODUCTS).name[lang] : key;
}

async function sendOnce(db: SupabaseClient, orderId: string, audience: Audience, action: () => Promise<unknown>) {
  const claim = await db.rpc("claim_eu_live_mail",{p_order_id:orderId,p_audience:audience});
  if (claim.error) throw new Error("Mail claim failed");
  if (claim.data === "sent") return;
  if (claim.data !== "claimed") throw new Error("Mail delivery already in progress; retry");
  try {
    await action();
  } catch {
    await db.rpc("finish_eu_live_mail",{p_order_id:orderId,p_audience:audience,p_sent:false});
    throw new Error("EU confirmation email delivery failed");
  }
  const completed = await db.rpc("finish_eu_live_mail",{
    p_order_id:orderId,p_audience:audience,p_sent:true,
  });
  if (completed.error || completed.data !== true) throw new Error("Mail confirmation storage failed");
}

export async function fulfillEuOrderWithDependencies(orderId: string, dependencies: FulfillmentDependencies) {
  const {db, sendMail, generateAccessCode, hashAccessCode, now} = dependencies;
  const {data:order,error:orderError} = await db.from("service_orders").select(
    "id,order_number,market,catalog_version,currency,total_cents,plan_key,payment_status,interface_language,document_language,cover_letter_languages,customer_id,stripe_session_id"
  ).eq("id",orderId).maybeSingle();
  if (orderError || !order || (order.market !== "DE" && order.market !== "AT") || order.catalog_version !== "eu-2027-v2" || order.payment_status !== "paid" ||
      order.currency !== "EUR" || !String(order.stripe_session_id).startsWith("cs_live_")) {
    throw new Error("Paid EU order not verified");
  }
  const market: "DE" | "AT" = order.market;
  const baseUrl = MARKETS[market].baseUrl;
  const customerResult = await db.from("customers").select("first_name,last_name,email").eq("id",order.customer_id).maybeSingle();
  if (customerResult.error || typeof customerResult.data?.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerResult.data.email)) throw new Error("Order customer unavailable");
  const customer = customerResult.data;
  const lang = order.interface_language === "en" ? "en" : "de";
  // All permanent effects are blocked until the complete paid-order record is verified.
  const detailResult = await db.from("eu_live_order_details").select("details,terms_accepted_at,expected_file_count").eq("order_id",orderId).maybeSingle();
  if (detailResult.error || !detailResult.data || !detailResult.data.details ||
      typeof detailResult.data.details !== "object" || Array.isArray(detailResult.data.details)) throw new Error("Order details not available");
  const details = detailResult.data.details as Record<string,unknown>;
  const earlyConsent = details.earlyServiceStart === "yes" && details.acknowledgeRightLoss === "yes" &&
      details.legalConsentVersion === EU_IMMEDIATE_CONSENT_VERSION &&
      typeof detailResult.data.terms_accepted_at === "string" &&
      Number.isFinite(Date.parse(detailResult.data.terms_accepted_at)) && Date.parse(detailResult.data.terms_accepted_at) <= now();
  const contractSnapshot = details.contractSnapshot;
  if (typeof contractSnapshot !== "string" || contractSnapshot.length < 1000 ||
      !contractSnapshot.startsWith("EliteCV | " + market + " | " + EU_CONTRACT_COPY_VERSION + "\n")) {
    throw new Error("Accepted contract snapshot missing; manual review required");
  }
  if (!earlyConsent) throw new Error("Explicit early-service consent not verified; manual review required");
  const docs = await db.from("order_documents").select("id",{count:"exact",head:true}).eq("order_id",orderId);
  if (docs.error || !Number.isInteger(docs.count) || docs.count !== detailResult.data.expected_file_count) throw new Error("Document count mismatch");
  if (order.plan_key === "generatorExecutive" || !PLAN_KEYS.includes(order.plan_key)) throw new Error("Product not released");
  const items = await db.from("order_items").select("product_key,quantity,total_cents").eq("order_id",orderId);
  if (items.error || !items.data?.length || !Number.isSafeInteger(order.total_cents) || order.total_cents <= 0 ||
      items.data.some(item => !Object.prototype.hasOwnProperty.call(PRODUCTS,item.product_key) || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || !Number.isSafeInteger(item.total_cents) || item.total_cents < 0) ||
      items.data.reduce((sum,item)=>sum+item.total_cents,0)!==order.total_cents) throw new Error("Order items or total mismatch");
  const name = [customer.first_name,customer.last_name].filter(Boolean).join(" ");
  const orderLabel = label(market,order.plan_key,lang);
  const prices = items.data.map(item => `- ${label(market,item.product_key,lang)} × ${item.quantity}: ${formatMarketPrice(market,item.total_cents)}`).join("\n");
  const total = formatMarketPrice(market,order.total_cents);
  const recipient = dependencies.contactTo?.trim();
  if (!recipient) throw new Error("Internal mail recipient missing");
  const generator = order.plan_key === "generatorProfessional";
  const code = generator ? generateAccessCode() : null;
  const expiry = generator ? new Date(now() + 3*24*60*60*1000).toISOString() : null;
  const prepared = await db.rpc("prepare_eu_live_fulfillment",{
    p_order_id:orderId,p_access_code:code,p_code_hash:code ? hashAccessCode(code) : null,p_expires_at:expiry,
  });
  if (prepared.error || !prepared.data || typeof prepared.data !== "object") throw new Error("Order fulfillment failed");
  const accessCode = typeof prepared.data.accessCode === "string" ? prepared.data.accessCode : null;
  const expiresAt = typeof prepared.data.expiresAt === "string" ? prepared.data.expiresAt : null;
  if (generator && (!accessCode || !expiresAt)) throw new Error("Generator access not prepared");
  const dateLabel = expiresAt ? new Intl.DateTimeFormat(lang === "de" ? (market === "DE" ? "de-DE" : "de-AT") : "en-GB",{
    dateStyle:"long",timeStyle:"short",timeZone:market === "DE" ? "Europe/Berlin" : "Europe/Vienna",
  }).format(new Date(expiresAt)) : "";
  const generatorText = accessCode
    ? (lang === "de" ? `\nIhr persönlicher Zugangscode: ${accessCode}\nGültig bis: ${dateLabel}\n${baseUrl}/cv-generator\n`
      : `\nYour personal access code: ${accessCode}\nValid until: ${dateLabel}\n${baseUrl}/cv-generator\n`)
    : "";
  const languages = (order.cover_letter_languages ?? []).join(", ");

  const consentSummary = earlyConsent ? (lang === "de"
    ? "\nSie haben ausdrücklich den vorzeitigen Leistungsbeginn verlangt und bestätigt, dass das gesetzliche Recht bei vollständiger Erbringung unter den gesetzlichen Voraussetzungen erlischt.\nBestätigt am: " + detailResult.data.terms_accepted_at + " (UTC), Version: " + details.legalConsentVersion + "\n"
    : "\nYou expressly requested early performance and acknowledged that the statutory right expires upon full performance if the legal conditions are met.\nConfirmed: " + detailResult.data.terms_accepted_at + " (UTC), version: " + details.legalConsentVersion + "\n") : "";
  const withdrawalInfo = lang === "de"
    ? "\nVerbraucher können grundsätzlich innerhalb von 14 Tagen ab Vertragsabschluss ohne Begründung widerrufen bzw. zurücktreten. Senden Sie Ihre eindeutige Erklärung an info@elitecv.ch oder an Klaudio Batinić, EliteCV, Schulgutstrasse 1, 8953 Dietikon, Schweiz. Hinweise, Muster und Online-Funktion: " + baseUrl + "/widerrufsrecht\n"
    : "\nConsumers generally have 14 days from contract conclusion to withdraw without giving reasons. Send your clear declaration to info@elitecv.ch or Klaudio Batinić, EliteCV, Schulgutstrasse 1, 8953 Dietikon, Switzerland. Instructions, model and online function: " + baseUrl + "/widerrufsrecht\n";

  await sendOnce(db,orderId,"customer",() => sendMail({
    from: (market === "DE" ? dependencies.smtpFromDE : dependencies.smtpFromAT) || undefined,
    replyTo: "info@elitecv.ch",
    messageId: `<elitecv-eu-${orderId}-customer@elitecv.ch>`,
    to:customer.email,
    attachments: [{
      filename: `EliteCV-Vertrag-${market}-${order.order_number}.txt`,
      content: contractSnapshot + "\n\n" + (lang === "de" ? "Bestellung Nr. " : "Order no. ") + order.order_number +
        "\n" + name + "\n" + customer.email + consentSummary,
      contentType: "text/plain; charset=utf-8",
    }],
    subject:lang === "de" ? `EliteCV – Bestellung Nr. ${order.order_number} bestätigt`
      : `EliteCV – order no. ${order.order_number} confirmed`,
    text:lang === "de" ? `Guten Tag ${name}\n\nVielen Dank für Ihre Bestellung. Ihre Zahlung wurde bestätigt.\n\nBestellung Nr. ${order.order_number}\n${orderLabel}\n${prices}\n\nGesamtbetrag: ${total}\nDokumentsprache: ${order.document_language.toUpperCase()}${languages ? "\nMotivationsschreiben: "+languages.toUpperCase() : ""}\n${consentSummary}${withdrawalInfo}${generatorText}\nFreundliche Grüsse\nEliteCV\n${baseUrl}`
      : `Hello ${name}\n\nThank you for your order. Your payment has been confirmed.\n\nOrder no. ${order.order_number}\n${orderLabel}\n${prices}\n\nTotal: ${total}\nDocument language: ${order.document_language.toUpperCase()}${languages ? "\nCover letter: "+languages.toUpperCase() : ""}\n${consentSummary}${withdrawalInfo}${generatorText}\nKind regards\nEliteCV\n${baseUrl}`,
  }));



  const detailText = Object.entries(details).filter(([k,v]) => k !== "contractSnapshot" && typeof v === "string" && v).map(([k,v]) => `${k}: ${v}`).join("\n\n");
  await sendOnce(db,orderId,"internal",() => sendMail({
    to:recipient,replyTo:customer.email,
    messageId: `<elitecv-eu-${orderId}-internal@elitecv.ch>`,
    subject:`Neue bezahlte ${market}-Bestellung Nr. ${order.order_number}`,
    text:`Bestellung Nr. ${order.order_number}\nKunde: ${name}\nE-Mail: ${customer.email}\nMarkt: ${market}\n${orderLabel}\n${prices}\nGesamtbetrag: ${total}\nDokumentsprache: ${order.document_language.toUpperCase()}\nMotivationsschreiben: ${languages || "-"}\nDokumente im privaten Speicher: ${docs.count ?? 0}\n\nAuftragsangaben:\n${detailText || "-"}\n\nInterne Auftrags-ID: ${orderId}\nPrivate Dokumente unter dem Auftragsordner ${orderId} im Bucket elitecv-order-documents.\nStripe-Referenz: ${order.stripe_session_id}`,
  }));
}
