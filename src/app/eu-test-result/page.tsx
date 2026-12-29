import Stripe from "stripe";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { euPreviewOrigin } from "@/lib/eu-preview-guard";
export const dynamic="force-dynamic";
export const metadata={title:"EUR Stripe-Sandbox | EliteCV",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{session_id?:string;market?:string}>}){
  if(!euPreviewOrigin(await headers())) notFound();
  const {session_id:id,market}=await searchParams;
  if(market!=="DE" && market!=="AT") notFound();
  const key=process.env.STRIPE_SECRET_KEY_TEST?.trim()??"";
  let paid=false,amount=0;
  if(/^sk_test_[A-Za-z0-9_]+$/.test(key) && id && /^cs_test_[A-Za-z0-9]+$/.test(id)){
    try {
      const session=await new Stripe(key).checkout.sessions.retrieve(id);
      paid=!session.livemode && session.status==="complete" && session.payment_status==="paid" &&
        session.metadata?.elitecv_mode==="eu-preview" && session.metadata?.market===market &&
        session.currency==="eur" && session.amount_total===Number(session.metadata.total_cents);
      if(paid) amount=session.amount_total??0;
    } catch {}
  }
  return <main className="mx-auto max-w-2xl p-8 text-[#0A1F44]">
    <h1 className="text-3xl font-semibold">{paid?"EUR-Testzahlung bestätigt":"EUR-Testzahlung wird geprüft"}</h1>
    {paid && <p className="mt-4">{new Intl.NumberFormat(market==="DE"?"de-DE":"de-AT",{style:"currency",currency:"EUR"}).format(amount/100)}</p>}
    <p className="mt-4">Stripe-Sandbox. Keine echte Zahlung, keine Live-Bestellung und keine E-Mail.</p>
    <Link className="mt-6 inline-block underline" href={`/eu-preview?market=${market}#preise`}>Zur Testvorschau</Link>
  </main>;
}
