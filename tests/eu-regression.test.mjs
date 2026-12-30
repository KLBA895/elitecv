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
