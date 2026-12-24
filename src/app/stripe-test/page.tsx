import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMarketFromHost, MARKETS } from "@/lib/markets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "EliteCV – Zahlungsbestätigung",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{
  marketHost?: string;
  lang?: string;
  state?: string;
  session_id?: string;
}>;

type PaymentResult = {
  success: boolean;
  orderNumber?: number;
  currency?: string;
  totalCents?: number;
  confirmed?: boolean;
  displayStatus?: string;
};

export default async function StripeTestPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  if (process.env.NODE_ENV !== "development") notFound();

  const query = await searchParams;

  if (!query.state) redirect("/#preise");

  if (query.state !== "returned" && query.state !== "cancelled") {
    notFound();
  }

  const market = typeof query.marketHost === "string"
    ? getMarketFromHost(query.marketHost)
    : null;

  if (!market || (query.lang !== "de" && query.lang !== "en")) {
    notFound();
  }

  const de = query.lang === "de";

  const homeHref = "/?" + new URLSearchParams({
    marketHost: "www." + MARKETS[market].domain,
    lang: query.lang,
  }).toString() + "#preise";

  let payment: PaymentResult | null = null;

  if (query.state === "returned" && query.session_id) {
    if (!/^cs_test_[A-Za-z0-9]+$/.test(query.session_id)) {
      notFound();
    }

    try {
      const url = new URL(
        "/api/stripe/local-status",
        "http://127.0.0.1:3000"
      );

      url.searchParams.set("session_id", query.session_id);

      const response = await fetch(url, { cache: "no-store" });

      if (response.ok) {
        payment = await response.json();
      }
    } catch {
      payment = null;
    }
  }

  const confirmed =
    payment?.success === true &&
    payment.confirmed === true &&
    payment.displayStatus === "confirmed";

  return (
    <main
      lang={query.lang}
      className="flex min-h-screen items-center bg-[#F8F8F7] px-5 py-12 text-[#0A1F44]"
    >
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-[#0A1F44]/10 bg-white p-8 shadow-sm">
        <p className="text-2xl font-bold">
          Elite<span className="text-[#99772B]">CV</span>
        </p>

        <p className="mt-7 text-sm font-semibold text-[#896923]">
          {MARKETS[market].domain} · {MARKETS[market].currency} · Sandbox
        </p>

        {query.state === "cancelled" ? (
          <>
            <h1 className="mt-4 text-2xl font-bold">
              {de ? "Zahlung nicht abgeschlossen" : "Payment not completed"}
            </h1>
            <p className="mt-4 leading-relaxed text-slate-600">
              {de
                ? "Der Checkout wurde abgebrochen. Es wurde keine Zahlungsbestätigung vorgenommen."
                : "The checkout was cancelled. No payment confirmation was made."}
            </p>
          </>
        ) : confirmed && payment !== null ? (
          <>
            <h1 className="mt-4 text-2xl font-bold">
              {de ? "Vielen Dank für Ihre Bestellung!" : "Thank you for your order!"}
            </h1>

            <p className="mt-4 font-semibold text-green-700">
              {de ? "Zahlung erfolgreich bestätigt" : "Payment successfully confirmed"}
            </p>

            <div className="mt-7 rounded-xl bg-slate-50 p-5">
              <p className="text-sm text-slate-500">
                {de ? "Bestellnummer" : "Order number"}
              </p>
              <p className="mt-1 text-xl font-bold">
                {payment.orderNumber}
              </p>

              <p className="mt-5 text-sm text-slate-500">
                {de ? "Gesamtbetrag" : "Total amount"}
              </p>
              <p className="mt-1 text-2xl font-bold">
                {new Intl.NumberFormat(de ? "de-CH" : "en-GB", {
                  style: "currency",
                  currency: payment.currency,
                }).format((payment.totalCents ?? 0) / 100)}
              </p>
            </div>

            <p className="mt-5 text-sm text-slate-600">
              {de
                ? "Ihre Bestellung wurde erfolgreich erfasst und freigegeben."
                : "Your order has been successfully recorded and confirmed."}
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-4 text-2xl font-bold">
              {de ? "Zahlung wird geprüft" : "Payment is being verified"}
            </h1>
            <p className="mt-4 leading-relaxed text-slate-600">
              {de
                ? "Die Zahlungsbestätigung liegt noch nicht vollständig vor. Bitte versuchen Sie es in Kürze erneut oder wenden Sie sich an den Support."
                : "Payment confirmation is not yet available. Please try again shortly or contact support."}
            </p>
          </>
        )}

        <Link
          href={homeHref}
          className="mt-8 block rounded-xl bg-[#0A1F44] px-5 py-3 text-center text-sm font-semibold text-white"
        >
          {de ? "Zurück zu Leistungen & Preisen" : "Back to services & pricing"}
        </Link>
      </div>
    </main>
  );
}
