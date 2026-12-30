import type { Metadata } from "next";
import MarketLegalPage from "@/components/MarketLegalPage";
import { resolveLegalMarket } from "@/lib/legal-market";
import SwissLegalPage from "@/components/legal/SwissDatenschutzPage";

type Props = { searchParams: Promise<{ market?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const market = await resolveLegalMarket(searchParams);
  if (process.env.VERCEL_ENV !== "production") return { title: "EliteCV | Rechtsinformationen (Testvorschau)", robots: { index: false, follow: false } };
  if (market === "DE") return { title: "Datenschutz Deutschland | EliteCV", description: "Rechtliche Informationen für Bestellungen bei EliteCV in Deutschland." };
  if (market === "AT") return { title: "Datenschutz Österreich | EliteCV", description: "Rechtliche Informationen für Bestellungen bei EliteCV in Österreich." };
  return {};
}

export default async function LegalRoute({ searchParams }: Props) {
  const market = await resolveLegalMarket(searchParams);
  if (market === "DE" || market === "AT") {
    return <MarketLegalPage market={market} page="datenschutz" preview={process.env.VERCEL_ENV !== "production"} />;
  }
  return <SwissLegalPage />;
}
