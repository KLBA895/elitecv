import Stripe from "stripe";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { euPreviewOrigin, validEuPreviewSession } from "@/lib/eu-preview-guard";
import {euTestRegisterEnabled,euTestDb} from "@/lib/eu-test-register";
export const dynamic="force-dynamic";
export const metadata={title:"EUR Stripe-Sandbox | EliteCV",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{session_id?:string;market?:string}>}){
  if(!euPreviewOrigin(await headers())) notFound();
  const {session_id:id,market}=await searchParams;
  if(market!=="DE" && market!=="AT") notFound();
  const key=process.env.STRIPE_SECRET_KEY_TEST?.trim()??"";
  let paid=false,amount=0,refunded=0,ledgerVerified=false,registered=false;
  if(/^sk_test_[A-Za-z0-9_]+$/.test(key) && id && /^cs_test_[A-Za-z0-9]+$/.test(id)){
    try {
      const session=await new Stripe(key).checkout.sessions.retrieve(id);
      paid=validEuPreviewSession(session,market,"paid",{id});
      if(paid){
        amount=session.amount_total??0;
        registered=session.metadata?.eu_test_register==="v1";
        if(registered && euTestRegisterEnabled()){
          const db=euTestDb();
          const {data:order,error}=await db.from("eu_test_orders").select("market,amount_cents,currency,status").eq("session_id",id).maybeSingle();
          if(!error && order?.market===market && order.amount_cents===amount && order.currency==="EUR" && order.status==="paid"){
            const {data:refunds,error:refundError}=await db.from("eu_test_refunds").select("amount_cents").eq("session_id",id);
            if(!refundError && refunds?.every(r=>Number.isSafeInteger(r.amount_cents)&&r.amount_cents>0)){
              const sum=refunds.reduce((n,r)=>n+r.amount_cents,0);
              if(Number.isSafeInteger(sum)&&sum<=amount){refunded=sum;ledgerVerified=true;}
            }
          }
        }
      }
    } catch {}
  }
  const format=(n:number)=>new Intl.NumberFormat(market==="DE"?"de-DE":"de-AT",{style:"currency",currency:"EUR"}).format(n/100);
  return <main className="mx-auto max-w-2xl p-8 text-[#0A1F44]">
    <h1 className="text-3xl font-semibold">{paid?(ledgerVerified&&refunded===amount?"EUR-Testzahlung vollständig erstattet":ledgerVerified&&refunded>0?"EUR-Testzahlung teilweise erstattet":"EUR-Testzahlung bestätigt"):"EUR-Testzahlung wird geprüft"}</h1>
    {paid && <p className="mt-4">Ursprüngliche Testzahlung: {format(amount)}</p>}
    {ledgerVerified && <p className="mt-2">Verbuchte Rückerstattung: {format(refunded)} · Verbleibender Betrag: {format(amount-refunded)}</p>}
    {paid && registered && !ledgerVerified && <p role="status" className="mt-2">Testregister wird abgeglichen. Rückerstattungsstatus noch nicht bestätigt.</p>}
    <p className="mt-4">Stripe-Sandbox. Keine echte Zahlung, keine Live-Bestellung und keine E-Mail.</p>
    <Link className="mt-6 inline-block underline" href={`/eu-preview?market=${market}#preise`}>Zur Testvorschau</Link>
  </main>;
}
