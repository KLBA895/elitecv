import { getEuLiveOriginMarket } from "@/lib/eu-live-guard";
import { MARKETS } from "@/lib/markets";
import { stripe } from "@/lib/stripe";
import { euLiveDb,normalizeEuOrderDetails,persistEuOrderDetails,verifyEuOrderDocuments } from "@/lib/eu-live";
import { createEuContractSnapshot } from "@/lib/eu-contract-snapshot";
import { prepareStripeOrder } from "@/lib/eu-live-order";
import { createServiceOrder } from "@/lib/eu-order-service";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function reply(data:unknown,status=200) { return Response.json(data,{status,headers:{"Cache-Control":"no-store, private","Referrer-Policy":"no-referrer"}}); }
export async function POST(request: Request) {
  const market=getEuLiveOriginMarket(request.headers);
  if(!market) return reply({success:false,error:"Not found"},404);
  if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({success:false},415);
  try {
    const raw=await request.text();
    if(raw.length>65536) return reply({success:false},413);
    const body=JSON.parse(raw);
    if(!body || typeof body!=="object" || Array.isArray(body) ||
      Object.keys(body).some(k=>!["customer","selection","idempotencyKey","details","uploadCount","stage"].includes(k)) ||
      !["prepare","checkout"].includes(body.stage) || typeof body.idempotencyKey!=="string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.idempotencyKey)) return reply({success:false},400);
    const {quote,lineItems}=prepareStripeOrder(market,body.selection);
    const details=normalizeEuOrderDetails(body.details,body.uploadCount,quote);
    // Server-generated at checkout; client cannot supply or replace this copy.
    details.fields.contractSnapshot = createEuContractSnapshot(market,quote);
    const order=await createServiceOrder(market,body.customer,body.selection,body.idempotencyKey);
    if(body.stage==="prepare") {
      await persistEuOrderDetails(order.orderId,details,market);
      return reply({success:true,orderNumber:order.orderNumber,accessToken:order.accessToken,currency:quote.currency,totalCents:quote.totalCents});
    }
    await verifyEuOrderDocuments(order.orderId,details,market);
    const {data:stored,error:storedError}=await euLiveDb().from("service_orders").select("stripe_session_id,payment_status,order_status").eq("id",order.orderId).maybeSingle();
    if(storedError || !stored || stored.payment_status!=="pending" || stored.order_status!=="draft") throw new Error("Order unavailable");
    // Reuse the existing session, if present. Never open a second payment for a paid/expired order.
    const session=stored.stripe_session_id ? await stripe.checkout.sessions.retrieve(stored.stripe_session_id) :
      await stripe.checkout.sessions.create({
        mode:"payment",adaptive_pricing:{enabled:false},line_items:lineItems,locale:quote.interfaceLanguage,
        customer_email:String(body.customer.email).trim().toLowerCase(),
        client_reference_id:order.orderId,
        success_url:`${MARKETS[market].baseUrl}/eu-zahlung-erfolgreich?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url:`${MARKETS[market].baseUrl}/#preise`,
        allow_promotion_codes:false,
        metadata:{elitecv_mode:"dach-production",order_id:order.orderId,order_number:String(order.orderNumber),
          catalog_version:quote.catalogVersion,market,currency:quote.currency,total_cents:String(quote.totalCents),
          plan:quote.plan,interface_language:quote.interfaceLanguage,document_language:quote.documentLanguage},
      },{idempotencyKey:`elitecv-eu-checkout-${order.orderId}`});
    if(!session.livemode || !session.id.startsWith("cs_live_") || session.status!=="open" ||
      session.currency!=="eur" || session.amount_total!==quote.totalCents || !session.url ||
      session.client_reference_id!==order.orderId || session.metadata?.order_id!==order.orderId ||
      session.metadata?.market!==market || session.metadata?.catalog_version!==quote.catalogVersion ||
      session.metadata?.elitecv_mode!=="dach-production" || session.metadata?.plan!==quote.plan ||
      session.metadata?.total_cents!==String(quote.totalCents) || session.mode!=="payment" ||
      session.customer_email?.trim().toLowerCase()!==String(body.customer.email).trim().toLowerCase()) throw new Error("Stripe checkout mismatch");
    const checkoutUrl=new URL(session.url);
    if(checkoutUrl.origin!=="https://checkout.stripe.com" || checkoutUrl.username || checkoutUrl.password) throw new Error("Invalid Stripe checkout URL");
    const {data:updated,error}=await euLiveDb().from("service_orders").update({stripe_session_id:session.id})
      .eq("id",order.orderId).eq("market",market).eq("catalog_version",quote.catalogVersion)
      .eq("payment_status","pending").eq("order_status","draft").select("id").maybeSingle();
    if(error || !updated) { if(!stored.stripe_session_id) await stripe.checkout.sessions.expire(session.id).catch(()=>{}); throw new Error("Order update failed"); }
    return reply({success:true,orderNumber:order.orderNumber,checkoutUrl:session.url,currency:quote.currency,totalCents:quote.totalCents});
  } catch { return reply({success:false,error:"Die Bestellung konnte nicht abgeschlossen werden."},400); }
}
