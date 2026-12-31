// Offline regression tests. Node 24+, no Stripe/Supabase credentials or network access.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
const src = new URL("../src/", import.meta.url);
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) return nextResolve(new URL(specifier.slice(2)+".ts",src).href,context);
  if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) return nextResolve(specifier+".ts",context);
  return nextResolve(specifier,context);
}});
const { quoteOrderSelection } = await import("../src/lib/eu-preview-order.ts");
const { prepareStripeOrder } = await import("../src/lib/eu-live-order.ts");
const { normalizeEuOrderDetails } = await import("../src/lib/eu-order-details.ts");
const { getEuLiveMarket, getEuLiveOriginMarket } = await import("../src/lib/eu-live-guard.ts");
const { POST: quotePost } = await import("../src/app/api/orders/eu-preview-quote/route.ts");
const { calculateOrderPrice: swissPrice } = await import("../src/lib/order-pricing.ts");
const base = {plan:"professional",interfaceLanguage:"de",documentLanguage:"de",addons:[],paymentChannel:"stripe"};
const consent = {acceptedTerms:true,earlyServiceStart:true,acknowledgeRightLoss:true};
const quote = {plan:"professional",coverLetterLanguages:[]};
function withEnv(vars, fn) {
  const saved=Object.fromEntries(Object.keys(vars).map(k=>[k,process.env[k]]));
  for(const [k,v] of Object.entries(vars)) { if(v===undefined) delete process.env[k]; else process.env[k]=v; }
  return Promise.resolve().then(fn).finally(()=>{for(const [k,v] of Object.entries(saved)) {if(v===undefined) delete process.env[k]; else process.env[k]=v;}});
}
for(const market of ["DE","AT"]) {
  test(market+" professional EUR and premium included letter",()=>{
    const q=quoteOrderSelection(market,base); assert.equal(q.totalCents,21900);assert.equal(q.currency,"EUR");
    const premium=quoteOrderSelection(market,{...base,plan:"premium",addons:["coverLetterSingle"],coverLetterLanguage:"de"});
    assert.equal(premium.totalCents,28900);assert.deepEqual(premium.coverLetterLanguages,["de"]);
    const bilingual=quoteOrderSelection(market,{...base,plan:"premium",addons:["coverLetterBilingual"]});
    assert.equal(bilingual.totalCents,33800);assert.deepEqual(bilingual.coverLetterLanguages,["de","en"]);
  });
  test(market+" generator and reference add-ons: Stripe lines match server quote",()=>{
    const g=prepareStripeOrder(market,{...base,plan:"generatorProfessional",documentLanguage:"en"});
    assert.equal(g.quote.totalCents,5800);assert.equal(g.quote.catalogVersion,"eu-2027-v2");
    const r=prepareStripeOrder(market,{...base,addons:["referenceAnalysis"],referenceCount:2});
    assert.equal(r.quote.totalCents,28900);
    for(const o of [g,r]) {assert.equal(o.lineItems.reduce((s,l)=>s+l.quantity*l.price_data.unit_amount,0),o.quote.totalCents); assert.ok(o.lineItems.every(l=>l.price_data.currency==="eur"));}
  });
  test(market+" rejects manipulated amounts, TWINT, unavailable generator and invalid count",()=>{
    for (const patch of [{totalCents:1},{currency:"CHF"},{paymentChannel:"directTwint"},{plan:"generatorExecutive"},{addons:["referenceAnalysis"],referenceCount:0}]) assert.throws(()=>quoteOrderSelection(market,{...base,...patch}));
  });
}
test("Swiss baseline unaffected and EU excludes CH",()=>{
  assert.equal(swissPrice({market:"CH",plan:"professional"}).totalCents,22900);
  assert.throws(()=>quoteOrderSelection("CH",base));
});
test("consents must be explicit and separately recorded",()=>{
  for(const key of Object.keys(consent)) assert.throws(()=>normalizeEuOrderDetails({...consent,[key]:false},0,quote));
  assert.throws(()=>normalizeEuOrderDetails({...consent,earlyServiceStart:"true"},0,quote));
  const details=normalizeEuOrderDetails(consent,0,quote);
  assert.equal(details.fields.earlyServiceStart,"yes");assert.equal(details.fields.acknowledgeRightLoss,"yes");assert.ok(details.fields.legalConsentVersion);
});
test("upload count, URL and application validation",()=>{
  for(const n of [-1,11,1.5,"1"]) assert.throws(()=>normalizeEuOrderDetails(consent,n,quote));
  assert.throws(()=>normalizeEuOrderDetails({...consent,linkedinUrl:"javascript:alert(1)"},0,quote));
  const cover={...quote,coverLetterLanguages:["de"]};
  assert.throws(()=>normalizeEuOrderDetails(consent,0,cover));
  const info={...consent,applicationType:"specific",company:"Test AG",targetRole:"Test",jobSource:"upload"};
  assert.throws(()=>normalizeEuOrderDetails(info,0,cover));
  assert.equal(normalizeEuOrderDetails(info,1,cover).uploadCount,1);
});
test("preview quote HTTP route verifies host, origin, content and price (no network)",()=>withEnv({VERCEL_ENV:"preview",VERCEL_URL:"elitecv-test.vercel.app",VERCEL_BRANCH_URL:undefined,NODE_ENV:"production"},async()=>{
  function req(market,body=base,origin="https://elitecv-test.vercel.app",host="elitecv-test.vercel.app",type="application/json") {
    return new Request("https://elitecv-test.vercel.app/api/orders/eu-preview-quote?host="+market,{method:"POST",headers:{host,origin,"Content-Type":type},body:JSON.stringify(body)});
  }
  for(const market of ["elitecv.de","elitecv.at"]){let r=await quotePost(req(market));assert.equal(r.status,200);const data=await r.json();assert.equal(data.mode,"calculation-only");assert.equal(data.quote.totalCents,21900);}
  assert.equal((await quotePost(req("elitecv.ch"))).status,400);
  assert.equal((await quotePost(req("elitecv.de",base,"https://example.com"))).status,403);
  assert.equal((await quotePost(req("elitecv.de",base,"https://example.com","example.com"))).status,404);
  assert.equal((await quotePost(req("elitecv.de",{...base,totalCents:1}))).status,400);
  assert.equal((await quotePost(req("elitecv.de",base,undefined,undefined,"text/plain"))).status,415);
}));
test("live guard requires production, both opt-ins, live-key shape and real market",()=>withEnv({VERCEL_ENV:"preview",ELITECV_EU_CHECKOUT_MODE:"live",ELITECV_EU_LEGAL_READY:"yes",STRIPE_SECRET_KEY:"sk_live_FAKE_TEST_ONLY"},async()=>{
  const h=new Headers({host:"elitecv.de",origin:"https://elitecv.de"});assert.equal(getEuLiveMarket(h),null);
  process.env.VERCEL_ENV="production";assert.equal(getEuLiveMarket(h),"DE");
  assert.equal(getEuLiveOriginMarket(new Headers({host:"elitecv.de",origin:"https://elitecv.at"})),null);
  assert.equal(getEuLiveMarket(new Headers({host:"elitecv.ch"})),null);
  process.env.ELITECV_EU_LEGAL_READY="no";assert.equal(getEuLiveMarket(h),null);
  process.env.ELITECV_EU_LEGAL_READY="yes";process.env.STRIPE_SECRET_KEY="sk_test_FAKE_TEST_ONLY";assert.equal(getEuLiveMarket(h),null);
}));

// Fulfillment integration with a simulated database implementing the RPC contract.
const { createEuContractSnapshot } = await import("../src/lib/eu-contract-snapshot.ts");
const { fulfillEuOrderWithDependencies } = await import("../src/lib/eu-fulfillment-core.ts");
function fulfillmentFixture(overrides={}) {
  const fixed=Date.parse("2026-12-30T14:00:00Z");
  const id="11111111-1111-4111-8111-111111111111";
  const order={id,order_number:42,market:"DE",catalog_version:"eu-2027-v2",currency:"EUR",total_cents:3900,plan_key:"generatorProfessional",payment_status:"paid",interface_language:"de",document_language:"de",cover_letter_languages:[],customer_id:"customer-test",stripe_session_id:"cs_live_FAKE_TEST_ONLY",...overrides.order};
  const tables={
    service_orders:{data:order},customers:{data:{first_name:"Test",last_name:"Person",email:"customer@example.invalid"}},
    eu_live_order_details:{data:{details:{earlyServiceStart:"yes",acknowledgeRightLoss:"yes",legalConsentVersion:"eu-2026-12-30-v1",contractSnapshot:createEuContractSnapshot(order.market==="AT"?"AT":"DE",prepareStripeOrder(order.market==="AT"?"AT":"DE",{...base,plan:order.plan_key==="professional"?"professional":"generatorProfessional",interfaceLanguage:order.interface_language}).quote)},terms_accepted_at:"2026-12-30T12:00:00Z",expected_file_count:0,...overrides.details}},
    order_documents:{count:overrides.documents??0},
    order_items:{data:overrides.items??[{product_key:order.plan_key,quantity:1,total_cents:order.total_cents}]},
  };
  let prepared=null, entitlementCount=0, codeCount=0;
  const calls=[],messages=[],claims=new Map();
  let failAudience=overrides.failAudience;
  const db={
    from(table){return {select(){return this},eq(){return {maybeSingle:async()=>tables[table],then(resolve,reject){return Promise.resolve(tables[table]).then(resolve,reject)}}}}},
    async rpc(name,args){
      calls.push({name,args});
      switch(name){
        case "prepare_eu_live_fulfillment":
          if(!prepared){prepared={accessCode:args.p_access_code,expiresAt:args.p_expires_at};if(prepared.accessCode)entitlementCount++;}
          return {data:prepared};
        case "claim_eu_live_mail":{
          const current=claims.get(args.p_audience);
          if(current==="sent")return {data:"sent"};
          if(current==="busy")return {data:"busy"};
          claims.set(args.p_audience,"busy");return {data:"claimed"};
        }
        case "finish_eu_live_mail":
          claims.set(args.p_audience,args.p_sent?"sent":"idle");return {data:true};
        default:throw Error("Unexpected RPC "+name);
      }
    }
  };
  const deps={db,now:()=>fixed,contactTo:"internal@example.invalid",smtpFromDE:"de@example.invalid",smtpFromAT:"at@example.invalid",
    generateAccessCode:()=>"FAKE-CODE-"+(++codeCount),hashAccessCode:code=>"fake-hash:"+code,
    sendMail:async mail=>{const audience=mail.to==="internal@example.invalid"?"internal":"customer";if(failAudience===audience){failAudience=null;throw Error("Simulated SMTP failure");}messages.push(mail);return {};},
  };
  return {run:()=>fulfillEuOrderWithDependencies(id,deps),calls,messages,count:()=>entitlementCount,claims};
}
test("DE paid generator creates one entitlement and two messages; replay sends none",async()=>{
  const f=fulfillmentFixture();await f.run();await f.run();
  assert.equal(f.count(),1);assert.equal(f.messages.length,2);
  const customer=f.messages[0];assert.equal(customer.to,"customer@example.invalid");assert.equal(customer.from,"de@example.invalid");assert.match(customer.text,/FAKE-CODE-1/);assert.match(customer.text,/elitecv\.de\/widerrufsrecht/);
  assert.ok(!f.messages[1].text.includes("FAKE-CODE-1"));assert.notEqual(customer.messageId,f.messages[1].messageId);
});
test("AT paid personal service: correct market, English confirmation, no code",async()=>{
  const f=fulfillmentFixture({order:{market:"AT",plan_key:"professional",total_cents:21900,interface_language:"en"},documents:1,details:{expected_file_count:1}});
  await f.run();assert.equal(f.count(),0);assert.equal(f.messages.length,2);assert.equal(f.messages[0].from,"at@example.invalid");assert.match(f.messages[0].text,/Your payment has been confirmed/);assert.match(f.messages[0].text,/elitecv\.at\/widerrufsrecht/);assert.ok(!f.messages[0].text.includes("FAKE-CODE"));
});
test("unpaid, test-session, CH, wrong amount and wrong consent cannot trigger provisioning",async()=>{
  const cases=[
    {order:{payment_status:"pending"}},{order:{stripe_session_id:"cs_test_FAKE"}},{order:{market:"CH"}},{order:{currency:"CHF"}},
    {order:{plan_key:"generatorExecutive"}},{details:{details:{earlyServiceStart:"no"}}},{details:{terms_accepted_at:"invalid"}},
    {documents:1},{items:[{product_key:"generatorProfessional",quantity:1,total_cents:1}]}
  ];
  for(const config of cases){const f=fulfillmentFixture(config);await assert.rejects(f.run());assert.equal(f.calls.length,0);assert.equal(f.messages.length,0);assert.equal(f.count(),0);}
});
test("SMTP failure and retry sends missing internal message only and preserves entitlement",async()=>{
  const f=fulfillmentFixture({failAudience:"internal"});await assert.rejects(f.run(),/delivery failed/);
  assert.equal(f.messages.length,1);await f.run();assert.equal(f.messages.length,2);assert.equal(f.count(),1);assert.deepEqual([...f.claims.values()],["sent","sent"]);
});
test("concurrent webhook retries cannot send duplicate messages",async()=>{
  const f=fulfillmentFixture();await Promise.allSettled([f.run(),f.run()]);await f.run();
  assert.equal(f.count(),1);assert.equal(f.messages.length,2);
});

test("DE and AT confirmations attach the stored contract including terms, withdrawal model and consent",async()=>{
  for(const market of ["DE","AT"]){
    const f=fulfillmentFixture({order:{market}});await f.run();
    const file=f.messages[0].attachments[0];
    assert.match(file.filename,new RegExp("EliteCV-Vertrag-"+market+"-42"));
    for(const term of ["Allgemeine Geschäftsbedingungen","14 Tagen","info@elitecv.ch","Bestellt am:","2026-12-30T12:00:00Z","Gesamtpreis:"])assert.ok(file.content.includes(term),term);
    assert.ok(file.content.includes(market==="DE"?"Muster-Widerrufsformular":"Muster-Rücktrittsformular"));
    assert.equal(f.messages[1].attachments,undefined);assert.ok(!f.messages[1].text.includes("contractSnapshot"));
  }
});
test("missing or foreign-market stored contract blocks fulfillment before permanent effects",async()=>{
  for(const contractSnapshot of [undefined,"EliteCV | AT | eu-contract-2026-12-30-v1\n"+"x".repeat(2000)]){
    const f=fulfillmentFixture({details:{details:{earlyServiceStart:"yes",acknowledgeRightLoss:"yes",legalConsentVersion:"eu-2026-12-30-v1",contractSnapshot}}});
    await assert.rejects(f.run(),/snapshot missing/);assert.equal(f.calls.length,0);assert.equal(f.messages.length,0);
  }
});
test("browser cannot inject a contract snapshot",()=>{
  assert.throws(()=>normalizeEuOrderDetails({...consent,contractSnapshot:"forged"},0,quote));
});

const {parseManifest,validBytes,validateConfirmedEuDocuments,MAX_FILE_SIZE}=await import("../src/lib/eu-upload-validation.ts");
test("EU upload manifest enforces kind, path, extension, count and size",()=>{
  const good={name:"Lebenslauf.PDF",size:120,kind:"customer_upload"};
  assert.equal(parseManifest([good])[0].extension,"pdf");
  assert.equal(parseManifest([{name:"Stelle.txt",size:50,kind:"job_advertisement"}])[0].extension,"txt");
  for(const v of [{...good,name:"../../cv.pdf"},{...good,name:"pdf"},{...good,name:".pdf"},{...good,name:"cv.exe"},
    {...good,name:"cv.txt"},{...good,size:0},{...good,size:MAX_FILE_SIZE+1},{...good,kind:"other"},{...good,unknown:true}])
    assert.throws(()=>parseManifest([v]));
  assert.throws(()=>parseManifest(Array.from({length:11},()=>good)));
  assert.throws(()=>parseManifest(Array.from({length:4},()=>({...good,size:MAX_FILE_SIZE}))));
  assert.throws(()=>parseManifest(Array.from({length:2},()=>({...good,kind:"job_advertisement"}))));
});
test("EU content screening rejects mismatched and truncated document signatures",()=>{
  assert.equal(validBytes(new TextEncoder().encode("%PDF-1.7"),"pdf"),true);
  assert.equal(validBytes(new TextEncoder().encode("wrong"),"pdf"),false);
  assert.equal(validBytes(Uint8Array.of(0x50,0x4b),"docx"),false);
  assert.equal(validBytes(Uint8Array.of(0x50,0x4b,3,4),"docx"),true);
  assert.equal(validBytes(Uint8Array.of(0xd0,0xcf,0x11,0xe0,0,0,0,0),"doc"),false);
  assert.equal(validBytes(Uint8Array.of(0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1),"doc"),true);
  assert.equal(validBytes(Uint8Array.of(0xff),"txt"),false);
  assert.equal(validBytes(Uint8Array.of(0),"txt"),false);
});
test("EU checkout requires one matching active verified document per reserved slot",()=>{
  const id="11111111-1111-4111-8111-111111111111",path=id+"/eu-22222222-2222-4222-8222-222222222222.pdf";
  const intent={slot:0,confirmed_at:"2026-12-30T14:00:00Z",document_type:"customer_upload",storage_path:path};
  const doc={document_type:"customer_upload",storage_path:path,status:"draft",deleted_at:null};
  validateConfirmedEuDocuments(id,1,undefined,false,[intent],[doc]);
  validateConfirmedEuDocuments(id,0,undefined,false,[],[]);
  for(const [intents,docs] of [
    [[intent],[]],[[intent],[{...doc,deleted_at:"2026-12-30"}]],[[intent],[{...doc,status:"archived"}]],
    [[intent],[{...doc,storage_path:path+"X"}]],[[{...intent,confirmed_at:null}],[doc]],[[{...intent,slot:1}],[doc]],
    [[{...intent,storage_path:"outside/"+path}],[{...doc,storage_path:"outside/"+path}]]
  ]) assert.throws(()=>validateConfirmedEuDocuments(id,1,undefined,false,intents,docs));
  assert.throws(()=>validateConfirmedEuDocuments(id,1,"upload",false,[intent],[doc]));
  assert.throws(()=>validateConfirmedEuDocuments(id,0,undefined,true,[],[]));
});

const {validEuPreviewSession}=await import("../src/lib/eu-preview-guard.ts");
test("sandbox checkout and paid result bind mode, currency, market and exact amount",()=>{
  for(const market of ["DE","AT"]){
    const session={id:"cs_test_Fixture123",livemode:false,mode:"payment",status:"open",payment_status:"unpaid",
      amount_total:21900,currency:"eur",metadata:{elitecv_mode:"eu-preview",market,currency:"EUR",total_cents:"21900"},
      url:"https://checkout.stripe.com/c/pay/cs_test_Fixture123"};
    assert.equal(validEuPreviewSession(session,market,"checkout",{totalCents:21900}),true);
    assert.equal(validEuPreviewSession(session,market,"paid"),false);
    const paid={...session,status:"complete",payment_status:"paid",url:null};
    assert.equal(validEuPreviewSession(paid,market,"paid",{id:session.id}),true);
    assert.equal(validEuPreviewSession(paid,market,"checkout"),false);
    for(const patch of [{livemode:true},{id:"cs_live_Fixture123"},{mode:"subscription"},{currency:"chf"},
      {amount_total:0},{amount_total:null},{amount_total:21901},{amount_total:21900.5},{metadata:null},
      {metadata:{...session.metadata,market:market==="DE"?"AT":"DE"}},
      {metadata:{...session.metadata,currency:"CHF"}},{metadata:{...session.metadata,elitecv_mode:"dach-production"}},
      {metadata:{...session.metadata,total_cents:"2.19e4"}}]){
      assert.equal(validEuPreviewSession({...session,...patch},market,"checkout"),false);
      assert.equal(validEuPreviewSession({...paid,...patch},market,"paid"),false);
    }
    for(const url of ["https://checkout.stripe.com.evil.example","https://user@checkout.stripe.com","http://checkout.stripe.com",null]){
      assert.equal(validEuPreviewSession({...session,url},market,"checkout"),false);
    }
    assert.equal(validEuPreviewSession(paid,market,"paid",{id:"cs_test_Other123"}),false);
    assert.equal(validEuPreviewSession(session,market,"checkout",{totalCents:1}),false);
    assert.equal(validEuPreviewSession({...paid,payment_status:"unpaid"},market,"paid"),false);
  }
});

const {euPaidEventArgs,processEuPaidEvent}=await import("../src/lib/eu-live-order.ts");
test("EU live payment event validates both Stripe success events and rejects test/mismatched events before effects",async()=>{
  for(const market of ["DE","AT"]){
    const id="11111111-1111-4111-8111-111111111111";
    const session={object:"checkout.session",id:"cs_live_FIXTURE123",livemode:true,mode:"payment",status:"complete",payment_status:"paid",
      amount_total:21900,currency:"eur",client_reference_id:id,
      metadata:{elitecv_mode:"dach-production",market,currency:"EUR",total_cents:"21900",order_id:id,order_number:"42",catalog_version:"eu-2027-v2"}};
    const event={id:"evt_FIXTURE123",type:"checkout.session.completed",livemode:true,created:1798680000,data:{object:session}};
    const args=euPaidEventArgs(event);
    assert.equal(args.p_market,market);assert.equal(args.p_amount_cents,21900);assert.equal(args.p_order_number,42);
    assert.equal(euPaidEventArgs({...event,type:"checkout.session.async_payment_succeeded"}).p_event_type,"checkout.session.async_payment_succeeded");
    const calls=[];const deps={confirm:async a=>{calls.push(["confirm",a]);return true},fulfill:async id=>{calls.push(["fulfill",id])}};
    for(const patch of [{livemode:false},{id:"cs_test_FIXTURE123"},{mode:"subscription"},{status:"open"},{payment_status:"unpaid"},{currency:"chf"},{amount_total:21901},
      {client_reference_id:"another"},{metadata:{...session.metadata,market:"CH"}},{metadata:{...session.metadata,catalog_version:"ch-2027-v2"}},
      {metadata:{...session.metadata,total_cents:"2.19e4"}},{metadata:{...session.metadata,order_number:"042"}},
      {metadata:{...session.metadata,elitecv_mode:"eu-preview"}}]){
      await assert.rejects(()=>processEuPaidEvent({...event,data:{object:{...session,...patch}}},deps),/metadata mismatch/);
      assert.equal(calls.length,0);
    }
    await assert.rejects(()=>processEuPaidEvent({...event,livemode:false},deps),/metadata mismatch/);
    await assert.rejects(()=>processEuPaidEvent({...event,type:"checkout.session.expired"},deps),/metadata mismatch/);
    await assert.rejects(()=>processEuPaidEvent(event,{...deps,confirm:async()=>false}),/confirmation failed/);
    assert.equal(calls.length,0);
    await processEuPaidEvent(event,deps);
    await processEuPaidEvent(event,deps);
    assert.deepEqual(calls.map(x=>x[0]),["confirm","fulfill","confirm","fulfill"]);
  }
});

const {handleEuDocuments}=await import("../src/lib/eu-documents-handler.ts");
const {hashOrderAccessToken}=await import("../src/lib/customer-access/order-token.ts");
const UPLOAD_ID="11111111-1111-4111-8111-111111111111";
const FOREIGN_ID="33333333-3333-4333-8333-333333333333";
const UPLOAD_TOKEN="A".repeat(43);
const UPLOAD_ENV={VERCEL_ENV:"production",ELITECV_EU_CHECKOUT_MODE:"live",ELITECV_EU_LEGAL_READY:"yes",STRIPE_SECRET_KEY:"sk_live_FIXTURE_ONLY"};
const fileFixture={name:"CV.pdf",size:8,kind:"customer_upload"};
const storageBase="https://storage.example.invalid";
function uploadRequest(market,body,originMarket=market){
  const host="elitecv."+market.toLowerCase();
  return new Request("https://"+host+"/api/orders/eu-documents",{method:"POST",headers:{host,origin:"https://elitecv."+originMarket.toLowerCase(),"content-type":"application/json"},body:JSON.stringify(body)});
}
function uploadFixture(market,overrides={}){
  const token={order_id:UPLOAD_ID,expires_at:new Date(Date.now()+60000).toISOString(),revoked_at:null,...overrides.access};
  const order={id:UPLOAD_ID,market,catalog_version:"eu-2027-v2",payment_status:"pending",order_status:"draft",...overrides.order};
  const calls=[],files=new Map(),documents=new Map();let intents=overrides.intents??[];
  const db={from(table){
    return {
      select(){return {eq(column,value){return {
        async maybeSingle(){
          if(table==="order_access_tokens")return {data:value===hashOrderAccessToken(UPLOAD_TOKEN)?token:null,error:null};
          if(table==="service_orders")return {data:order,error:null};
          if(table==="eu_live_order_details")return {data:{expected_file_count:overrides.count??1},error:null};
          throw Error("Unexpected select");
        },
        async order(){assert.equal(table,"eu_live_upload_intents");assert.equal(value,UPLOAD_ID);return {data:intents,error:null}}
      }}}},
      async upsert(data,options){
        calls.push(["upsert",table]);
        if(table==="eu_live_upload_intents"){if(!intents.length)intents=data.map(x=>({...x,confirmed_at:null}));return {error:null};}
        if(table==="order_documents"){assert.equal(data.order_id,UPLOAD_ID);documents.set(data.storage_path,data);return {error:null};}
        throw Error("Unexpected upsert");
      },
      update(patch){return {eq(column,value){assert.equal(value,UPLOAD_ID);return {async eq(slot,index){
        assert.equal(table,"eu_live_upload_intents");calls.push(["confirm",index]);intents[index]={...intents[index],...patch};return {error:null};
      }}}}}
    };
  },storage:{from(bucket){assert.equal(bucket,"elitecv-order-documents");return {
    async info(path){calls.push(["info",path]);return overrides.infoError?{data:null,error:{message:"transport failure"}}:files.has(path)?{data:{size:files.get(path).size},error:null}:{data:null,error:{code:"NoSuchKey"}}},
    async exists(path){calls.push(["exists",path]);if(overrides.infoError)throw Error("Storage unavailable");return {data:files.has(path),error:files.has(path)?null:{code:"NoSuchKey"}};},
    async download(path){calls.push(["download",path]);return {data:files.get(path)??null,error:files.has(path)?null:{message:"not found"}}},
    async remove(paths){calls.push(["remove",...paths]);paths.forEach(p=>files.delete(p));return {error:null};},
    async createSignedUploadUrl(path,options){assert.equal(options.upsert,false);calls.push(["sign",path]);return {data:{signedUrl:(overrides.signedOrigin??storageBase)+"/storage/v1/object/upload/sign/"+path+"?token=fixture"},error:null};}
  }}}};
  return {db,calls,files,documents,getIntents:()=>intents};
}
test("EU upload HTTP handler: invalid token, expired/revoked access and wrong market never touch documents or storage",()=>withEnv(UPLOAD_ENV,async()=>{
  for(const market of ["DE","AT"]){
    for(const overrides of [{access:{expires_at:"not-a-date"}},{access:{expires_at:"2020-01-01"}},{access:{revoked_at:"2020-01-01"}},
      {order:{market:market==="DE"?"AT":"DE"}},{order:{id:FOREIGN_ID}},{order:{payment_status:"paid"}},{order:{order_status:"cancelled"}}]){
      const f=uploadFixture(market,overrides);
      const res=await handleEuDocuments(uploadRequest(market,{action:"prepare",token:UPLOAD_TOKEN,files:[fileFixture]}),()=>f.db,storageBase);
      assert.equal(res.status,403);assert.deepEqual(f.calls,[]);
    }
    const f=uploadFixture(market);
    for(const token of ["wrong","B".repeat(43)]){
      assert.equal((await handleEuDocuments(uploadRequest(market,{action:"prepare",token,files:[fileFixture]}),()=>f.db,storageBase)).status,403);
    }
    assert.equal((await handleEuDocuments(uploadRequest(market,{action:"prepare",token:UPLOAD_TOKEN,files:[fileFixture]},market==="DE"?"AT":"DE"),()=>{throw Error("DB must not be touched")},storageBase)).status,403);
    assert.deepEqual(f.calls,[]);
  }
}));
test("EU upload HTTP handler: signed URL, completion, replay, invalid bytes and foreign reservation path",()=>withEnv(UPLOAD_ENV,async()=>{
  for(const market of ["DE","AT"]){
    const f=uploadFixture(market);
    const send=(body)=>handleEuDocuments(uploadRequest(market,{token:UPLOAD_TOKEN,...body}),()=>f.db,storageBase);
    const res=await send({action:"prepare",files:[fileFixture]});assert.equal(res.status,200);
    const result=await res.json(),path=f.getIntents()[0].storage_path;
    assert.ok(result.files[0].url.includes(path));assert.equal(result.files[0].uploaded,false);
    f.files.set(path,new Blob(["bad data"]));assert.equal((await send({action:"complete"})).status,400);
    assert.equal(f.documents.size,0);assert.equal(f.files.has(path),false);
    f.files.set(path,new Blob(["%PDF-1.7"]));
    assert.equal((await send({action:"complete"})).status,200);assert.equal(f.documents.size,1);
    assert.equal((await send({action:"complete"})).status,200);assert.equal(f.calls.filter(x=>x[0]==="confirm").length,1);
    const retry=await send({action:"prepare",files:[fileFixture]});assert.equal((await retry.json()).files[0].uploaded,true);
    const foreignPath=FOREIGN_ID+"/eu-22222222-2222-4222-8222-222222222222.pdf";
    const bad=uploadFixture(market,{intents:[{...f.getIntents()[0],storage_path:foreignPath,confirmed_at:null}]});
    for(const body of [{action:"prepare",files:[fileFixture]},{action:"complete"}]){
      assert.equal((await handleEuDocuments(uploadRequest(market,{token:UPLOAD_TOKEN,...body}),()=>bad.db,storageBase)).status,400);
    }
    assert.equal(bad.calls.some(x=>["download","remove","sign","confirm"].includes(x[0])),false);
    const external=uploadFixture(market,{signedOrigin:"https://unrelated.example.invalid"});
    assert.equal((await handleEuDocuments(uploadRequest(market,{action:"prepare",token:UPLOAD_TOKEN,files:[fileFixture]}),()=>external.db,storageBase)).status,400);
  }
}));

const {verifyEuStoredFiles}=await import("../src/lib/eu-upload-validation.ts");
test("EU upload refuses oversized content before download and fails closed on storage errors",()=>withEnv(UPLOAD_ENV,async()=>{
  for(const market of ["DE","AT"]){
    const f=uploadFixture(market);
    const send=body=>handleEuDocuments(uploadRequest(market,{token:UPLOAD_TOKEN,...body}),()=>f.db,storageBase);
    assert.equal((await send({action:"prepare",files:[fileFixture]})).status,200);
    const path=f.getIntents()[0].storage_path;
    f.files.set(path,{size:MAX_FILE_SIZE+1});
    assert.equal((await send({action:"complete"})).status,400);
    assert.equal(f.files.has(path),false);
    assert.equal(f.calls.some(x=>x[0]==="download"),false);
    assert.equal(f.documents.size,0);
    const unavailable=uploadFixture(market,{infoError:true});
    const res=await handleEuDocuments(uploadRequest(market,{action:"prepare",token:UPLOAD_TOKEN,files:[fileFixture]}),()=>unavailable.db,storageBase);
    assert.equal(res.status,400);
    assert.equal(unavailable.calls.some(x=>["download","remove","sign","confirm"].includes(x[0])),false);
  }
}));
test("EU checkout rechecks actual storage size and presence, not just the database reservation",async()=>{
  const f=uploadFixture("DE");
  const row={order_id:UPLOAD_ID,slot:0,original_name:"CV.pdf",expected_size:8,document_type:"customer_upload",extension:"pdf",storage_path:UPLOAD_ID+"/eu-22222222-2222-4222-8222-222222222222.pdf",confirmed_at:new Date().toISOString()};
  const storage=f.db.storage.from("elitecv-order-documents");
  await assert.rejects(()=>verifyEuStoredFiles(storage,UPLOAD_ID,[row]),/missing or has changed/);
  f.files.set(row.storage_path,{size:9});
  await assert.rejects(()=>verifyEuStoredFiles(storage,UPLOAD_ID,[row]),/missing or has changed/);
  f.files.set(row.storage_path,{size:8});
  await verifyEuStoredFiles(storage,UPLOAD_ID,[row]);
  await assert.rejects(()=>verifyEuStoredFiles(storage,UPLOAD_ID,[{...row,confirmed_at:null}]),/missing or has changed/);
  assert.equal(f.calls.some(x=>x[0]==="download"),false);
});
