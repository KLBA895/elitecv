"use client";

import { FormEvent, useState } from "react";

type Language = "de" | "en";

type OrderResult = {
  success: boolean;
  orderNumber?: number;
  currency?: string;
  totalCents?: number;
  paymentStatus?: string;
  orderStatus?: string;
  code?: string;
};

const translations = {
  de: {
    title: "Ihre Bestellung",
    subtitle: "Prüfen Sie den aktuellen Status Ihrer EliteCV-Bestellung.",
    number: "Bestellnummer",
    token: "Persönlicher Zugriffscode",
    submit: "Bestellung abrufen",
    loading: "Bestellung wird geprüft …",
    payment: "Zahlungsstatus",
    order: "Auftragsstatus",
    total: "Gesamtbetrag",
    confirmed: "Bestätigt",
    paid: "Bezahlt",
    pending: "Ausstehend",
    processing: "In Bearbeitung",
    error: "Bestellung konnte nicht abgerufen werden. Bitte überprüfen Sie Ihre Angaben.",
    invalid: "Ungültiger oder abgelaufener Zugriffscode.",
  },
  en: {
    title: "Your order",
    subtitle: "Check the current status of your EliteCV order.",
    number: "Order number",
    token: "Personal access code",
    submit: "Retrieve order",
    loading: "Checking order …",
    payment: "Payment status",
    order: "Order status",
    total: "Total amount",
    confirmed: "Confirmed",
    paid: "Paid",
    pending: "Pending",
    processing: "Processing",
    error: "Unable to retrieve your order. Please check your details.",
    invalid: "Invalid or expired access code.",
  },
};

export default function CustomerOrderPage() {
  const [language, setLanguage] = useState<Language>("de");
  const [orderNumber, setOrderNumber] = useState("");
  const [token, setToken] = useState("");
  const [result, setResult] = useState<OrderResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const t = translations[language];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/orders/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          orderNumber: Number(orderNumber),
          token,
        }),
      });

      const data = await response.json() as OrderResult;

      if (!response.ok || data.success !== true) {
        setError(
          data.code === "access-denied" ||
          data.code === "access-expired"
            ? t.invalid
            : t.error
        );
        return;
      }

      setResult(data);

    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  }

  function formatMoney(cents: number, currency: string) {
    return new Intl.NumberFormat(
      language === "de" ? "de-CH" : "en-GB",
      {
        style: "currency",
        currency,
      }
    ).format(cents / 100);
  }

  function translateStatus(value?: string) {
    if (value === "paid") return t.paid;
    if (value === "confirmed") return t.confirmed;
    if (value === "pending") return t.pending;
    if (value === "processing") return t.processing;
    return value ?? "–";
  }

  return (
    <main className="min-h-screen bg-[#F8F8F7] px-5 py-12 text-[#0A1F44]">
      <div className="mx-auto max-w-xl">

        <div className="mb-10 flex items-center justify-between">
          <p className="text-2xl font-bold">
            Elite<span className="text-[#99772B]">CV</span>
          </p>

          <div className="flex gap-2 text-sm">
            <button
              type="button"
              onClick={() => setLanguage("de")}
              className={language === "de" ? "font-bold" : "text-slate-500"}
            >
              DE
            </button>
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={language === "en" ? "font-bold" : "text-slate-500"}
            >
              EN
            </button>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">

          <h1 className="text-2xl font-bold">{t.title}</h1>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {t.subtitle}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-5">

            <div>
              <label className="mb-2 block text-sm font-semibold">
                {t.number}
              </label>

              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={12}
                required
                value={orderNumber}
                onChange={event => setOrderNumber(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-[#0A1F44]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                {t.token}
              </label>

              <input
                type="password"
                autoComplete="off"
                maxLength={43}
                required
                value={token}
                onChange={event => setToken(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-[#0A1F44]"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0A1F44] px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
              {loading ? t.loading : t.submit}
            </button>

          </form>

          {result?.success && (
            <div className="mt-8 rounded-xl bg-slate-50 p-5">

              <h2 className="text-lg font-bold">
                {t.number}: {result.orderNumber}
              </h2>

              <div className="mt-5 space-y-4">

                <div>
                  <p className="text-sm text-slate-500">{t.total}</p>
                  <p className="mt-1 text-2xl font-bold">
                    {formatMoney(
                      result.totalCents ?? 0,
                      result.currency ?? "CHF"
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">{t.payment}</p>
                  <p className="mt-1 font-semibold">
                    {translateStatus(result.paymentStatus)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">{t.order}</p>
                  <p className="mt-1 font-semibold">
                    {translateStatus(result.orderStatus)}
                  </p>
                </div>

              </div>
            </div>
          )}

        </section>

        <p className="mt-6 text-center text-xs text-slate-500">
          EliteCV · Exchange Value. Not Money.
        </p>

      </div>
    </main>
  );
}
