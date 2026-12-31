import Stripe from "stripe";
import { euPreviewOrigin, validEuPreviewSession } from "@/lib/eu-preview-guard";
import { euTestRegisterEnabled, euTestDb } from "@/lib/eu-test-register";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function reply(body:unknown,status=200){return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});}
export async function POST(request:Request){
  if(!euPreviewOrigin(request.headers)||!euTestRegisterEnabled()) return reply({error:"Not found"},404);
  const key=process.env.STRIPE_SECRET_KEY_TEST?.trim()??"";
  const secret=process.env.STRIPE_WEBHOOK_SECRET_EU_TEST?.trim()??"";
  if(!/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)) return reply({error:"Test key unavailable"},503);
  const signature=request.headers.get("stripe-signature");
  if(!signature) return reply({error:"Missing signature"},400);
  let event:Stripe.Event;
  try{
    const body=await request.text();
    if(body.length>262144) return reply({error:"Event too large"},413);
    event=new Stripe(key).webhooks.constructEvent(body,signature,secret);
  }catch{return reply({error:"Invalid signature"},400);}
  if(event.livemode!==false) return reply({error:"Live event forbidden"},400);
  // Only successful refunds for a previously paid, tagged EU Sandbox session.
  if(event.type==="refund.created" || event.type==="refund.updated"){
    const candidate=event.data.object as Stripe.Refund;
    if(!/^re_[A-Za-z0-9]+$/.test(candidate.id)) return reply({error:"Invalid refund"},400);
    try{
      const stripe=new Stripe(key);
      const refund=await stripe.refunds.retrieve(candidate.id);
      if(refund.status!=="succeeded") return reply({received:true,pending:true});
      const intent=typeof refund.payment_intent==="string"?refund.payment_intent:refund.payment_intent?.id;
      if(!intent || !/^pi_[A-Za-z0-9]+$/.test(intent)) return reply({received:true,ignored:true});
      const sessions=await stripe.checkout.sessions.list({payment_intent:intent,limit:2});
      if(sessions.data.length!==1 || sessions.has_more) return reply({received:true,ignored:true});
      const session=sessions.data[0];
      const m=session.metadata??{};
      if(m.elitecv_mode!=="eu-preview" || m.eu_test_register!=="v1") return reply({received:true,ignored:true});
      const market=m.market;
      if((market!=="DE"&&market!=="AT") || !validEuPreviewSession(session,market,"paid") ||
        refund.currency!=="eur" || !Number.isSafeInteger(refund.amount) || refund.amount<=0 ||
        refund.amount>Number(session.amount_total)) return reply({error:"Refund mismatch"},400);
      const {data,error}=await euTestDb().rpc("record_eu_test_refund",{
        p_session_id:session.id,p_market:market,p_total_cents:session.amount_total,
        p_refund_id:refund.id,p_event_id:event.id,p_refund_cents:refund.amount
      });
      if(error || !Number.isSafeInteger(data)) return reply({error:"Refund confirmation failed"},500);
      return reply({received:true,euTest:true,refundedCents:data});
    }catch{return reply({error:"Refund confirmation failed"},500);}
  }
  if(event.type!=="checkout.session.completed" && event.type!=="checkout.session.async_payment_succeeded" &&
    event.type!=="checkout.session.async_payment_failed") return reply({received:true,ignored:true});
  const session=event.data.object as Stripe.Checkout.Session;
  const m=session.metadata??{};
  if(m.elitecv_mode!=="eu-preview" || m.eu_test_register!=="v1") return reply({received:true,ignored:true});
  const market=m.market;
  if((market!=="DE"&&market!=="AT") || session.livemode!==false ||
    !/^cs_test_[A-Za-z0-9]+$/.test(session.id) || session.mode!=="payment" ||
    session.currency!=="eur" || m.currency!=="EUR" ||
    !Number.isSafeInteger(session.amount_total) || Number(session.amount_total)<=0 ||
    m.total_cents!==String(session.amount_total)) return reply({error:"Test session mismatch"},400);
  if(event.type==="checkout.session.completed" && session.payment_status!=="paid") return reply({received:true,pending:true});
  const failed=event.type==="checkout.session.async_payment_failed";
  if(failed ? session.payment_status==="paid" : !validEuPreviewSession(session,market,"paid"))
    return reply({error:"Test payment status mismatch"},400);
  try{
    const {data,error}=await euTestDb().rpc("confirm_eu_test_payment",{
      p_session_id:session.id,p_event_id:event.id,p_event_type:event.type,p_market:market,
      p_amount_cents:session.amount_total,p_target_status:failed?"failed":"paid"
    });
    if(error || !["paid","failed"].includes(String(data))) return reply({error:"Test confirmation failed"},500);
    return reply({received:true,euTest:true,status:data});
  }catch{return reply({error:"Test confirmation failed"},500);}
}
