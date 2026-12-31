// Isolated PostgreSQL migration and fulfillment integration. No remote DB, SMTP,
// Stripe credentials or real order creation. PGlite is installed only for this test.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { randomUUID, createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import Stripe from "stripe";
const src=new URL("../src/",import.meta.url);
registerHooks({resolve(specifier,context,nextResolve){
  if(specifier.startsWith("@/")) return nextResolve(new URL(specifier.slice(2)+".ts",src).href,context);
  if(context.parentURL?.startsWith(src.href)&&specifier.startsWith(".")&&!/\.[a-z]+$/i.test(specifier))return nextResolve(specifier+".ts",context);
  return nextResolve(specifier,context);
}});
const {prepareStripeOrder,processEuPaidEvent}=await import("../src/lib/eu-live-order.ts");
const {normalizeEuOrderDetails}=await import("../src/lib/eu-order-details.ts");
const {createEuContractSnapshot}=await import("../src/lib/eu-contract-snapshot.ts");
const {fulfillEuOrderWithDependencies}=await import("../src/lib/eu-fulfillment-core.ts");
const db=new PGlite(); // in-memory PostgreSQL; no connection string
const hash=s=>createHash("sha256").update(s).digest("hex");
const migrations=[
"20261224135829_elitecv_order_foundation.sql",
"20261224140212_elitecv_transactional_orders.sql",
"20261224140419_elitecv_order_fingerprint_security.sql",
"20261224174209_elitecv_twint_discount_security.sql",
"20261224211413_elitecv_customer_order_access.sql",
"20261224223000_elitecv_customer_access_privileges.sql",
"20261227010000_elitecv_dach_live_payment_confirmation.sql",
"20261229160000_elitecv_eu_live_delivery.sql"
];
async function rows(sql,params=[]){return (await db.query(sql,params)).rows;}
async function scalar(sql,params=[]){return Object.values((await rows(sql,params))[0])[0];}
const quoteFor=(market,plan)=>prepareStripeOrder(market,{plan,interfaceLanguage:"de",documentLanguage:"de",addons:[],paymentChannel:"stripe"}).quote;
const mail=[];
let failInternal=false;
// The actual fulfillment core uses Supabase's query builder. Map its narrowly scoped
// calls to real PostgreSQL statements; PostgREST and Storage are deliberately not simulated as real.
const adapter={
  from(table){
    assert.ok(["service_orders","customers","eu_live_order_details","order_documents","order_items"].includes(table));
    return {select(columns,options){assert.match(columns,/^[a-z_,]+$/);return {eq(column,value){
      assert.ok(["id","order_id"].includes(column));
      const run=async(single=false)=>{
        try {
          if(options?.head) return {count:Number(await scalar("SELECT count(*) FROM public."+table+" WHERE "+column+"=$1",[value])),error:null};
          const data=(await rows("SELECT "+columns+" FROM public."+table+" WHERE "+column+"=$1",[value])).map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==="bigint"?Number(v):v instanceof Date?v.toISOString():v])));
          // PostgREST returns int8 JSON numbers for the bounded price/order IDs.
          return {data:single?data[0]??null:data,error:null};
        }catch(error){return {error};}
      };
      return {maybeSingle:()=>run(true),then:(resolve,reject)=>run().then(resolve,reject)};
    }};}};
  },
  async rpc(name,args){
    const sql={
      prepare_eu_live_fulfillment:"SELECT public.prepare_eu_live_fulfillment($1,$2,$3,$4)",
      claim_eu_live_mail:"SELECT public.claim_eu_live_mail($1,$2)",
      finish_eu_live_mail:"SELECT public.finish_eu_live_mail($1,$2,$3)"
    }[name];
    assert.ok(sql);
    try{return {data:await scalar(sql,Object.values(args)),error:null};}catch(error){return {error};}
  }
};
const deps={db:adapter,sendMail:async options=>{
  if(failInternal&&options.to==="internal@example.invalid"){failInternal=false;throw Error("fixture transport error");}
  mail.push(options);
},generateAccessCode:()=>randomUUID(),hashAccessCode:hash,now:Date.now,contactTo:"internal@example.invalid"};
const stripe=new Stripe("sk_test_fixture_not_a_real_key");
const webhookSecret="whsec_fixture_local_only";
function verifiedEvent(session,quote,order,eventId){
  const raw=JSON.stringify({id:eventId,object:"event",livemode:true,type:"checkout.session.completed",created:Math.floor(Date.now()/1000),data:{object:{object:"checkout.session",id:session,livemode:true,mode:"payment",status:"complete",payment_status:"paid",client_reference_id:order.orderId,currency:"eur",amount_total:quote.totalCents,metadata:{elitecv_mode:"dach-production",order_id:order.orderId,market:quote.market,total_cents:String(quote.totalCents),currency:"EUR",catalog_version:quote.catalogVersion,order_number:String(order.orderNumber)}}}});
  const header=stripe.webhooks.generateTestHeaderString({payload:raw,secret:webhookSecret});
  assert.throws(()=>stripe.webhooks.constructEvent(raw,header,"whsec_wrong"));
  return stripe.webhooks.constructEvent(raw,header,webhookSecret);
}
async function confirm(event,patch={}){
  const s=event.data.object,m=s.metadata;
  return scalar("SELECT public.confirm_live_stripe_payment($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[
    m.order_id,s.id,event.id,event.type,patch.amount??s.amount_total,patch.currency??m.currency,patch.market??m.market,m.catalog_version,Number(m.order_number),new Date(event.created*1000).toISOString()
  ]);
}
try {
  // Only hosting-owned pre-existing objects are fixtures. Business tables/functions
  // come from the unmodified repository SQL migrations.
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean);
    CREATE TABLE public.cv_access_codes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code_hash text UNIQUE NOT NULL,
      customer_email text NOT NULL,access_level text NOT NULL,english_access boolean,cover_letter_access boolean,
      professional_layout_access boolean,executive_layout_access boolean,expires_at timestamptz,is_active boolean,max_usage_count integer,notes text);`);
  for(const name of migrations){
    const sql=await readFile(new URL("../supabase/migrations/"+name,import.meta.url),"utf8");
    // Historical Windows PowerShell files have a UTF-8 BOM. Strip only the encoding marker.
    await db.exec(sql.replace(/^\uFEFF/,""));
  }
  assert.equal(await scalar("SELECT public FROM storage.buckets WHERE id='elitecv-order-documents'"),false);
  for(const role of ["anon","authenticated"]){
    for(const table of ["eu_live_order_details","eu_live_upload_intents","eu_live_order_fulfillments"]){
      assert.equal(await scalar("SELECT has_table_privilege($1,$2,'SELECT')",[role,"public."+table]),false);
    }
    assert.equal(await scalar("SELECT has_function_privilege($1,'public.prepare_eu_live_fulfillment(uuid,text,text,timestamptz)','EXECUTE')",[role]),false);
  }
  console.log("[eu-pg] 8 migrations applied; private bucket definition and privilege checks passed");
  for(const [market,plan] of [["DE","generatorProfessional"],["AT","professional"]]){
    const q=quoteFor(market,plan),customer={firstName:"Test",lastName:market,email:"customer-"+market.toLowerCase()+"@example.invalid"},idem=randomUUID();
    const create=token=>scalar("SELECT public.create_service_order_with_access($1,$2::jsonb,$3::jsonb,$4)",[idem,JSON.stringify(customer),JSON.stringify(q),hash(token)]);
    const order=await create(randomUUID()),again=await create(randomUUID());
    assert.equal(order.orderId,again.orderId);assert.equal(again.reused,true);assert.equal(order.totalCents,q.totalCents);
    const session="cs_live_FIXTURE"+market,eventId="evt_FIXTURE"+market;
    await db.query("UPDATE public.service_orders SET stripe_session_id=$1 WHERE id=$2",[session,order.orderId]);
    const details=normalizeEuOrderDetails({acceptedTerms:true,earlyServiceStart:true,acknowledgeRightLoss:true},0,q);
    details.fields.contractSnapshot=createEuContractSnapshot(market,q);
    await db.query("INSERT INTO public.eu_live_order_details(order_id,details,expected_file_count,terms_accepted_at) VALUES($1,$2::jsonb,0,now())",[order.orderId,JSON.stringify(details.fields)]);
    const event=verifiedEvent(session,q,order,eventId);
    await assert.rejects(()=>confirm(event,{amount:q.totalCents+1}));
    await assert.rejects(()=>confirm(event,{market:market==="DE"?"AT":"DE"}));
    await assert.rejects(()=>fulfillEuOrderWithDependencies(order.orderId,deps),/not verified/i);
    assert.equal(await scalar("SELECT count(*)::int FROM public.payment_events WHERE order_id=$1",[order.orderId]),0);
    const webhookDeps={
      confirm:async args=>{
        const result=await scalar("SELECT public.confirm_live_stripe_payment($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[
          args.p_order_id,args.p_session_id,args.p_event_id,args.p_event_type,args.p_amount_cents,args.p_currency,
          args.p_market,args.p_catalog_version,args.p_order_number,args.p_occurred_at]);
        return result.success===true;
      },
      fulfill: id=>fulfillEuOrderWithDependencies(id,deps)
    };
    const before=mail.length;
    failInternal=true;
    await assert.rejects(()=>processEuPaidEvent(event,webhookDeps),/delivery failed/);
    assert.equal(mail.length,before+1);
    await processEuPaidEvent(event,webhookDeps);
    await processEuPaidEvent({...event,id:eventId+"B"},webhookDeps);
    assert.equal(await scalar("SELECT count(*)::int FROM public.payment_events WHERE order_id=$1",[order.orderId]),1);
    assert.equal(await scalar("SELECT payment_status::text FROM public.service_orders WHERE id=$1",[order.orderId]),"paid");
    assert.equal(mail.length,before+2);
    assert.ok(mail[before].attachments[0].content.includes(details.fields.contractSnapshot));
    assert.equal(await scalar("SELECT count(*)::int FROM public.cv_access_codes WHERE customer_email=$1",[customer.email]),plan==="generatorProfessional"?1:0);
    assert.equal(await scalar("SELECT customer_sent_at IS NOT NULL AND internal_sent_at IS NOT NULL FROM public.eu_live_order_fulfillments WHERE order_id=$1",[order.orderId]),true);
    console.log("[eu-pg] "+market+" "+plan+": order creation, signed fixture, mismatch rejection, payment idempotency, fulfillment and mail retry passed");
  }
  assert.equal(await scalar("SELECT count(*)::int FROM public.service_orders"),2);
  console.log("[eu-pg] PASS: isolated PostgreSQL suite; no external payments, emails or database writes");
}catch(error){console.error("[eu-pg] FAIL:",error?.message??"Unknown error");process.exitCode=1;}finally{await db.close();}
