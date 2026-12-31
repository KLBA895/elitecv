import Stripe from "stripe";
import { euPreviewOrigin, validEuPreviewSession } from "@/lib/eu-preview-guard";
import { getMarketFromHost } from "@/lib/markets";
import { prepareStripeOrder } from "@/lib/eu-live-order";
import {euTestRegisterEnabled,euTestDb} from "@/lib/eu-test-register";
export const dynamic="force-dynamic";
export const runtime="nodejs";
function reply(data:unknown,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});}
export async function POST(request:Request) {
  const origin=euPreviewOrigin(request.headers);
  if(!origin || request.headers.get("origin")!==origin) return reply({success:false},403);
  const market=getMarketFromHost(new URL(request.url).searchParams.get("host"));
  if(market!=="DE" && market!=="AT") return reply({success:false},400);
  const key=process.env.STRIPE_SECRET_KEY_TEST?.trim()??"";
  if(!/^sk_test_[A-Za-z0-9_]+$/.test(key)) return reply({success:false,code:"not-configured"},503);
  if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({success:false},415);
  try {
    const raw=await request.text();
    if(raw.length>16384) return reply({success:false},413);
    const {quote,lineItems}=prepareStripeOrder(market,JSON.parse(raw));
    const stripe=new Stripe(key);
    const register=euTestRegisterEnabled();
    const db=register?euTestDb():null;
    const session=await stripe.checkout.sessions.create({
      mode:"payment",adaptive_pricing:{enabled:false},line_items:lineItems,locale:quote.interfaceLanguage,
      customer_email:"test@example.com",
      success_url:`${origin}/eu-test-result?session_id={CHECKOUT_SESSION_ID}&market=${market}`,
      cancel_url:`${origin}/eu-preview?market=${market}#preise`,
      metadata:{elitecv_mode:"eu-preview",market,currency:"EUR",total_cents:String(quote.totalCents),...(register?{eu_test_register:"v1"}:{})},
    });
    if(!validEuPreviewSession(session,market,"checkout",{totalCents:quote.totalCents}) || !session.url) throw new Error("Invalid sandbox session");
    if(db){
      const {error}=await db.from("eu_test_orders").insert({session_id:session.id,market,amount_cents:quote.totalCents,currency:"EUR"});
      if(error){await stripe.checkout.sessions.expire(session.id);throw new Error("EU test registration failed");}
    }
    return reply({success:true,mode:"sandbox-only",market,currency:"EUR",totalCents:quote.totalCents,checkoutUrl:session.url});
  } catch {return reply({success:false},400);}
}
