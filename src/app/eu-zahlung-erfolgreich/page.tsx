import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { stripe } from "@/lib/stripe";
import { resolveRequestMarket } from "@/lib/market-request";
import { euLiveDb } from "@/lib/eu-live";
export const dynamic="force-dynamic";
export const metadata={title:"Zahlungsbestätigung | EliteCV",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{session_id?:string}>}) {
  const market=resolveRequestMarket(await headers());
  if(process.env.VERCEL_ENV!=="production" || (market!=="DE" && market!=="AT")) notFound();
  const {session_id:id}=await searchParams;
  let confirmed=false, generator=false;
  if(id && /^cs_live_[A-Za-z0-9]+$/.test(id)) {
    try {
      const session=await stripe.checkout.sessions.retrieve(id);
      if(session.livemode && session.status==="complete" && session.payment_status==="paid" &&
        session.metadata?.elitecv_mode==="dach-production" && session.metadata?.catalog_version==="eu-2027-v2" &&
        session.metadata?.market===market && session.currency==="eur" && session.metadata?.order_id) {
        const db=euLiveDb();
        const {data:order}=await db.from("service_orders").select("id,payment_status,total_cents,plan_key")
          .eq("stripe_session_id",id).eq("id",session.metadata.order_id).eq("market",market).eq("catalog_version","eu-2027-v2").maybeSingle();
        confirmed=order?.payment_status==="paid" && order.total_cents===session.amount_total;
        generator=order?.plan_key==="generatorProfessional";
        // A Stripe session reference alone must not reveal a personal access code.
      }
    } catch { /* Never disclose payment details for an unverifiable reference. */ }
  }
  return <main className="mx-auto max-w-2xl p-8 text-[#0A1F44]">
    <h1 className="text-3xl font-semibold">{confirmed?"Zahlung erfolgreich":"Zahlung wird geprüft"}</h1>
    <p className="mt-4">{confirmed?"Vielen Dank für Ihre Bestellung. Ihre Bestätigung erhalten Sie per E-Mail.":"Bitte laden Sie diese Seite erneut, sobald Stripe die Zahlung bestätigt hat."}</p>
    {confirmed && generator && <p className="mt-4">Ihren persönlichen Zugangscode erhalten Sie ausschliesslich per E-Mail an die bei der Bestellung angegebene Adresse.</p>}
    <Link href="/" className="mt-6 inline-block underline">Zur Startseite</Link>
  </main>;
}
