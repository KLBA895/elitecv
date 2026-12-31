// Explicit sandbox-only verification. Never run automatically or in production.
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
const key=process.env.STRIPE_SECRET_KEY_TEST?.trim()??"";
if(process.argv[2]!=="--sandbox-only" || process.env.VERCEL_ENV!=="preview" ||
  process.env.VERCEL_GIT_COMMIT_REF!=="legal/eu-de-at-consumer-law" || !/^(sk|rk)_test_[A-Za-z0-9_]+$/.test(key)){
  console.error("[eu-stripe-smoke] REFUSED: sandbox configuration absent");process.exit(2);
}
const stripe=new Stripe(key,{timeout:15000,maxNetworkRetries:1});
const expectedAccount="acct_1TuchDBzFYrmoaZ8";
const reference={
  DE:{event:"evt_1Us629BzFYrmoaZ8fJcVzSzb",total:33800},
  AT:{event:"evt_1Us63DBzFYrmoaZ8pe5CvPLi",total:28900,refund:"re_3Us63CBzFYrmoaZ81CEm6gVJ"},
};
const check=(ok,message)=>{if(!ok)throw new Error(message);};
let stage="account";
try {
  const account=await stripe.accounts.retrieve();
  check(account.id===expectedAccount,"wrong account");
  for(const [market,ref] of Object.entries(reference)){
    stage=market+" payment event";
    const ev=await stripe.events.retrieve(ref.event);
    const session=ev.data.object;
    check(ev.livemode===false && ev.type==="checkout.session.completed" &&
      session.livemode===false && session.payment_status==="paid" && session.currency==="eur" &&
      session.amount_total===ref.total && session.metadata?.market===market &&
      session.metadata?.elitecv_mode==="eu-preview","payment event mismatch");
    const pi=await stripe.paymentIntents.retrieve(session.payment_intent);
    check(pi.livemode===false && pi.status==="succeeded" && pi.amount_received===ref.total &&
      pi.currency==="eur","payment mismatch");
    if(ref.refund){
      const refund=await stripe.refunds.retrieve(ref.refund);
      check(refund.status==="succeeded" && refund.amount===ref.total && refund.currency==="eur" &&
        refund.payment_intent===pi.id,"refund mismatch");
    }
    console.log("[eu-stripe-smoke] "+market+": authentic sandbox event + payment reconciliation"+(ref.refund?" + full refund":"")+" PASS");
    stage=market+" decline";
    const intent=await stripe.paymentIntents.create({
      amount:100,currency:"eur",automatic_payment_methods:{enabled:true,allow_redirects:"never"},
      description:"EliteCV sandbox decline test - no order",
      metadata:{elitecv_mode:"eu-smoke-no-fulfillment",market,run:randomUUID()}
    });
    check(intent.livemode===false,"not sandbox");
    let declined=false;
    try{await stripe.paymentIntents.confirm(intent.id,{payment_method:"pm_card_chargeDeclined"});}
    catch(error){declined=error?.type==="StripeCardError" && error?.code==="card_declined";}
    const failed=await stripe.paymentIntents.retrieve(intent.id);
    check(declined && failed.status==="requires_payment_method" &&
      failed.amount_received===0 && failed.last_payment_error?.code==="card_declined","decline mismatch");
    await stripe.paymentIntents.cancel(intent.id);
    console.log("[eu-stripe-smoke] "+market+" decline: zero received and canceled PASS");
  }
  console.log("[eu-stripe-smoke] PASS: no live payments or order database writes");
}catch{console.error("[eu-stripe-smoke] FAIL at",stage);process.exitCode=1;}
