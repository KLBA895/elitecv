"use client";

import { useCallback, useEffect, useState } from "react";

type Role = "owner" | "admin" | "operator" | "viewer";

interface DashboardProps {
  email: string;
  role: Role;
}

interface Order {
  id: string;
  order_number: number;
  customer_id: string;
  market: string;
  currency: string;
  plan_key: string;
  payment_channel: string | null;
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  payment_status: string;
  order_status: string;
  processing_status: string;
  assigned_to: string | null;
  created_at: string;
  customers: {
    first_name: string;
    last_name: string;
    email: string;
  } | null;
}

interface OrderResponse {
  success: boolean;
  data?: Order[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  error?: string;
}

const statusLabels: Record<string, string> = {
  new: "Neu",
  in_progress: "In Bearbeitung",
  waiting: "Warten auf RÃƒÂ¼ckmeldung",
  completed: "Abgeschlossen",
};

const paymentLabels: Record<string, string> = {
  pending: "Offen",
  paid: "Bezahlt",
  failed: "Fehlgeschlagen",
  refunded: "Erstattet",
};

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("de-CH", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

function date(value: string) {
  return new Intl.DateTimeFormat("de-CH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function Status({ value }: { value: string }) {
  const completed = value === "completed";
  const active = value === "in_progress";

  return (
    <span className={[
      "inline-flex rounded-full px-3 py-1 text-xs font-medium",
      completed
        ? "bg-green-100 text-green-800"
        : active
          ? "bg-blue-100 text-blue-800"
          : "bg-gray-100 text-gray-700",
    ].join(" ")}>
      {statusLabels[value] ?? value}
    </span>
  );
}

export default function AdminOrdersDashboard({
  email,
  role,
}: DashboardProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [payment, setPayment] = useState("");
  const [market, setMarket] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async (
    requestedPage: number,
    showLoading = true
  ) => {
    if (showLoading) {
      setLoading(true);
      setError("");
    }

    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: "25",
      });

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (payment) params.set("paymentStatus", payment);
      if (market) params.set("market", market);

      const response = await fetch(
        `/api/admin/orders?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        }
      );

      const result: OrderResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ?? "Bestellungen konnten nicht geladen werden."
        );
      }

      setOrders(result.data ?? []);
      setTotal(result.pagination?.total ?? 0);
      setPages(Math.max(1, result.pagination?.pages ?? 1));
      setPage(requestedPage);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Verbindungsfehler."
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, payment, market]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOrders(1);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadOrders]);

  function resetFilters() {
    setSearch("");
    setStatus("");
    setPayment("");
    setMarket("");
  }

  async function logout() {
    const response = await fetch("/api/admin/logout", {
      method: "POST",
      credentials: "same-origin",
    });

    if (response.ok) {
      window.location.assign("/admin/login");
    } else {
      setError("Abmeldung fehlgeschlagen.");
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              EliteCV Admin
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Auftragsverwaltung und KundenÃƒÂ¼bersicht
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">{email}</p>
              <p className="text-xs text-gray-500">{role}</p>
            </div>

            <button
              onClick={logout}
              className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50"
            >
              Abmelden
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8">
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">
              Gefundene Bestellungen
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {loading ? "Ã¢â‚¬Â¦" : total}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">
              Aktuelle Seite
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {page} / {pages}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">
              Berechtigungsstufe
            </p>
            <p className="mt-2 text-2xl font-bold capitalize">
              {role}
            </p>
          </div>
        </section>

        <section className="rounded-xl border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">
                Bestellungen
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Suche und Filter fÃƒÂ¼r deine KundenauftrÃƒÆ’Ã‚Â¤ge
              </p>
            </div>

            <button
              onClick={() => void loadOrders(1)}
              disabled={loading}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Aktualisieren
            </button>
          </div>

          <form
            className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={event => {
              event.preventDefault();
              void loadOrders(1);
            }}
          >
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Bestellnummer, ID oder E-Mail"
              className="min-w-0 rounded-lg border px-3 py-2 text-sm"
            />

            <select
              value={status}
              onChange={event => setStatus(event.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              <option value="">Alle Bearbeitungsstatus</option>
              <option value="new">Neu</option>
              <option value="in_progress">In Bearbeitung</option>
              <option value="waiting">Warten</option>
              <option value="completed">Abgeschlossen</option>
            </select>

            <select
              value={payment}
              onChange={event => setPayment(event.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              <option value="">Alle Zahlungsstatus</option>
              <option value="pending">Offen</option>
              <option value="paid">Bezahlt</option>
              <option value="failed">Fehlgeschlagen</option>
              <option value="refunded">Erstattet</option>
            </select>

            <select
              value={market}
              onChange={event => setMarket(event.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              <option value="">Alle MÃƒÂ¤rkte</option>
              <option value="CH">Schweiz</option>
              <option value="DE">Deutschland</option>
              <option value="AT">Ãƒâ€“sterreich</option>
            </select>

            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
              <button
                type="submit"
                className="rounded-lg bg-green-700 px-5 py-2 text-sm font-semibold text-white"
              >
                Suchen
              </button>

              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border px-5 py-2 text-sm"
              >
                Filter zurÃƒÂ¼cksetzen
              </button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Bestellung</th>
                  <th className="px-4 py-3">Kunde</th>
                  <th className="px-4 py-3">Leistung</th>
                  <th className="px-4 py-3">Markt</th>
                  <th className="px-4 py-3">Betrag</th>
                  <th className="px-4 py-3">Zahlung</th>
                  <th className="px-4 py-3">Bearbeitung</th>
                  <th className="px-4 py-3">Eingang</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {loading && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                      Bestellungen werden geladen Ã¢â‚¬Â¦
                    </td>
                  </tr>
                )}

                {!loading && orders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                      Keine passenden Bestellungen gefunden.
                    </td>
                  </tr>
                )}

                {!loading && orders.map(order => (
                  <tr key={order.id} className="hover:bg-gray-50">
                    <td className="px-4 py-4 font-semibold">
                      #<a href={`/admin/orders/${order.id}`} className="underline decoration-gray-300 underline-offset-4 hover:text-green-700">{order.order_number}</a>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-medium">
                        {order.customers
                          ? `${order.customers.first_name} ${order.customers.last_name}`
                          : "Kunde"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {order.customers?.email ?? "Keine E-Mail"}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      {order.plan_key}
                    </td>

                    <td className="px-4 py-4">
                      {order.market}
                    </td>

                    <td className="px-4 py-4 font-medium">
                      {money(order.total_cents, order.currency)}
                    </td>

                    <td className="px-4 py-4">
                      {paymentLabels[order.payment_status] ?? order.payment_status}
                    </td>

                    <td className="px-4 py-4">
                      <Status value={order.processing_status} />
                    </td>

                    <td className="px-4 py-4 whitespace-nowrap text-gray-500">
                      {date(order.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex items-center justify-between border-t pt-4">
            <p className="text-sm text-gray-500">
              {total} Bestellungen insgesamt
            </p>

            <div className="flex gap-2">
              <button
                disabled={loading || page <= 1}
                onClick={() => void loadOrders(page - 1)}
                className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40"
              >
                ZurÃƒÆ’Ã‚Â¼ck
              </button>

              <button
                disabled={loading || page >= pages}
                onClick={() => void loadOrders(page + 1)}
                className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40"
              >
                Weiter
              </button>
            </div>
          </div>
        </section>

        <footer className="text-center text-xs text-gray-400">
          EliteCV Administration Ã‚Â· Sichere interne Auftragsverwaltung
        </footer>
      </div>
    </main>
  );
}