import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import EuPreviewHome from "../../components/EuPreviewHome";
import { euPreviewOrigin } from "../../lib/eu-preview-guard";
import type { Language, Market } from "../../lib/markets";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {title:"EliteCV | DE/AT Vorschau",robots:{index:false,follow:false}};
export default async function Page({searchParams}: {searchParams:Promise<{market?:string;lang?:string}>}) {
  if (!euPreviewOrigin(await headers())) notFound();
  const query = await searchParams;
  if (query.market !== "DE" && query.market !== "AT") notFound();
  if (query.lang !== undefined && query.lang !== "de" && query.lang !== "en") notFound();
  const market:Market = query.market;
  const language:Language = query.lang === "en" ? "en" : "de";
  return <>
    <div className="sticky top-0 z-[100] bg-[#0A1F44] px-4 py-3 text-center text-sm font-semibold text-white">
      {language === "de" ? "Testvorschau – keine Zahlung oder Datenübertragung." : "Test preview – no payment or customer data transfer."}
      <a className="ml-4 underline" href="/eu-preview?market=DE">Deutschland</a>
      <a className="ml-4 underline" href="/eu-preview?market=AT">Österreich</a>
    </div>
    <EuPreviewHome key={market+":"+language} initialMarket={market} initialLanguage={language} allowMarketSelection={false}/>
  </>;
}
