import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMarketFromHost, MARKETS } from "@/lib/markets";

export const metadata: Metadata = {
  title: "EliteCV – Zahlungsprüfung",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ marketHost?: string | string[]; lang?: string | string[]; state?: string | string[] }>;

export default async function StripeTestPage({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const query = await searchParams;
  if (query.state === undefined) redirect("/#preise");
  if (query.state !== "returned" && query.state !== "cancelled") notFound();
  const market = typeof query.marketHost === "string" ? getMarketFromHost(query.marketHost) : null;
  if (!market || (query.lang !== "de" && query.lang !== "en")) notFound();

  const de = query.lang === "de";
  const homeHref = "/?" + new URLSearchParams({ marketHost: "www." + MARKETS[market].domain, lang: query.lang }).toString() + "#preise";

  return (
    <main lang={query.lang} className="flex min-h-screen items-center bg-[#F8F8F7] px-5 py-12 text-[#0A1F44]">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-[#0A1F44]/10 bg-white p-8 shadow-sm">
        <p className="text-2xl font-bold">Elite<span className="text-[#99772B]">CV</span></p>
        <p className="mt-7 text-sm font-semibold text-[#896923]">{MARKETS[market].domain} · {MARKETS[market].currency} · {de ? "Sandbox" : "Sandbox"}</p>
        <h1 className="mt-3 text-2xl font-bold">
          {query.state === "cancelled" ? (de ? "Rückkehr nach Abbruch" : "Return after cancellation") : (de ? "Rückkehr vom Testcheckout" : "Return from test checkout")}
        </h1>
        <p className="mt-4 leading-relaxed text-slate-600">
          {de
            ? "Diese Seite ist nur ein technischer Rücksprung. Sie bestätigt keine Zahlung. Es wird keine EliteCV-Bestellung angelegt oder freigeschaltet."
            : "This page is only a technical return destination. It does not confirm payment. No EliteCV order is created or fulfilled."}
        </p>
        <Link href={homeHref} className="mt-7 block rounded-xl bg-[#0A1F44] px-5 py-3 text-center text-sm font-semibold text-white">
          {de ? "Zurück zu Leistungen & Preisen" : "Back to services & pricing"}
        </Link>
      </div>
    </main>
  );
}
