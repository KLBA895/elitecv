import type { Metadata } from "next";
import MarketLegalPage from "@/components/MarketLegalPage";
import { resolveLegalMarket } from "@/lib/legal-market";
import SwissLegalPage from "@/components/legal/SwissImpressumPage";

type Props = { searchParams: Promise<{ market?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const market = await resolveLegalMarket(searchParams);
  if (market === "DE") return { title: "Impressum Deutschland | EliteCV", description: "Rechtliche Informationen für Bestellungen bei EliteCV in Deutschland." };
  if (market === "AT") return { title: "Impressum Österreich | EliteCV", description: "Rechtliche Informationen für Bestellungen bei EliteCV in Österreich." };
  return {};
}

export default async function LegalRoute({ searchParams }: Props) {
  const market = await resolveLegalMarket(searchParams);
  if (market === "DE" || market === "AT") {
    return <MarketLegalPage market={market} page="impressum" />;
  }
  return <SwissLegalPage />;
}
