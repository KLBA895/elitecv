// Explicit owner-approved isolated storage test. Never part of normal build or runtime.
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { inspectEuStoredObject, verifyEuStoredFiles, validBytes } from "../src/lib/eu-upload-validation.ts";
const project = "https://ultlqjpjqnwkdqnvbfef.supabase.co";
const branch = "legal/eu-de-at-consumer-law";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (process.argv[2] !== "--isolated-owner-approved" ||
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== branch ||
    url?.replace(/\/$/, "") !== project || !service) {
  console.error("[eu-storage-smoke] REFUSED guard:", {preview:process.env.VERCEL_ENV==="preview",branch:process.env.VERCEL_GIT_COMMIT_REF===branch,project:url?.replace(/\/$/, "")===project,service:!!service,flag:process.argv[2]==="--isolated-owner-approved"});
  process.exit(2);
}
const opts = () => ({auth:{persistSession:false,autoRefreshToken:false},
  global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(12000)})}});
const admin = createClient(project,service,opts());
const name = "elitecv-eu-smoke-" + randomUUID();
const remote = admin.storage.from(name);
const paths = [];
let created = false;
let stage = "create";
const expect = (condition, message) => {if (!condition) throw Error(message);};
const requireOk = (result, message) => {expect(!result.error,message);return result.data;};
console.log("[eu-storage-smoke] Isolated bucket:",name);
try {
  requireOk(await admin.storage.createBucket(name,{public:false,fileSizeLimit:1024,allowedMimeTypes:["text/plain"]}),"bucket creation");
  created = true;
  const metadata = requireOk(await admin.storage.getBucket(name),"bucket inspection");
  expect(metadata?.public === false,"private bucket");
  for(const market of ["DE","AT"]){
    stage = market+" missing";
    const orderId=randomUUID(), path=orderId+"/eu-"+randomUUID()+".txt";
    paths.push(path);
    const payload=new TextEncoder().encode("ELITECV "+market+" SMOKE TEST — synthetic job advertisement, not customer data.");
    expect(await inspectEuStoredObject(remote,path,payload.length)==="missing","missing metadata");
    stage = market+" signed upload";
    const signed=requireOk(await remote.createSignedUploadUrl(path,{upsert:false}),"signed upload URL");
    expect(typeof signed?.token==="string" && signed.token.length>0,"signed token");
    const wrongPath=orderId+"/eu-"+randomUUID()+".txt";
    paths.push(wrongPath);
    const actual = new URL(signed.signedUrl);
    expect(actual.origin===project && actual.protocol==="https:" && actual.pathname.endsWith("/"+name+"/"+path),"signed URL destination");
    const wrongUrl = new URL(actual);
    wrongUrl.pathname = wrongUrl.pathname.replace(path,wrongPath);
    const put = target=>fetch(target,{method:"PUT",headers:{"Content-Type":"text/plain","x-upsert":"false"},body:payload,signal:AbortSignal.timeout(12000)});
    const wrong = await put(wrongUrl);
    expect(!wrong.ok,"token must not authorize a different path");
    expect((await put(actual)).ok,"signed upload");
    stage=market+" verification";
    expect(await inspectEuStoredObject(remote,path,payload.length)==="valid","file length matches");
    expect(await inspectEuStoredObject(remote,path,payload.length+1)==="invalid","wrong reserved length rejected");
    const row={order_id:orderId,slot:0,original_name:"synthetic-job.txt",expected_size:payload.length,
      document_type:"job_advertisement",extension:"txt",storage_path:path,confirmed_at:new Date().toISOString()};
    await verifyEuStoredFiles(remote,orderId,[row]);
    const blob=requireOk(await remote.download(path),"private admin download");
    expect(blob.size===payload.length && validBytes(new Uint8Array(await blob.arrayBuffer()),"txt"),"payload validation");
    expect(await blob.text()===new TextDecoder().decode(payload),"payload equality");
    stage=market+" access control";
    const privateResponse=await fetch(project+"/storage/v1/object/authenticated/"+name+"/"+path,{signal:AbortSignal.timeout(12000)});
    expect(!privateResponse.ok,"anonymous download denied");
    const publicUrl=remote.getPublicUrl(path).data.publicUrl;
    const publicResponse=await fetch(publicUrl,{signal:AbortSignal.timeout(12000)});
    expect(!publicResponse.ok,"public download denied");
    const signedRead=requireOk(await remote.createSignedUrl(path,30),"signed download URL");
    const response=await fetch(signedRead.signedUrl,{signal:AbortSignal.timeout(12000)});
    expect(response.ok && await response.text()===new TextDecoder().decode(payload),"signed download matches");
    stage=market+" delete";
    requireOk(await remote.remove([path]),"remove test object");
    expect(await inspectEuStoredObject(remote,path,payload.length)==="missing","removed metadata");
    let rejected=false;
    try {await verifyEuStoredFiles(remote,orderId,[row]);} catch {rejected=true;}
    expect(rejected,"deleted file blocks checkout verification");
    console.log("[eu-storage-smoke] "+market+": signed upload, private download, exact metadata, wrong size and deleted-file denial PASS");
  }
} catch {
  // Never print signed URLs, tokens, credentials, object contents or provider error details.
  console.error("[eu-storage-smoke] FAIL at",stage);
  process.exitCode=1;
} finally {
  if(created){
    try {
      if(paths.length) requireOk(await remote.remove(paths),"cleanup objects");
      requireOk(await admin.storage.deleteBucket(name),"delete isolated bucket");
      console.log("[eu-storage-smoke] CLEANUP PASS");
    } catch {console.error("[eu-storage-smoke] CLEANUP FAILED:",name);process.exitCode=1;}
  }
}
if(!process.exitCode && created) console.log("[eu-storage-smoke] PASS: two real Storage flows; no order/payment/mail rows created");
