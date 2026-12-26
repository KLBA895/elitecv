"use client";

import { useCallback, useEffect, useState } from "react";

interface Props {
  orderId: string;
  email: string;
  role: string;
}

interface Customer {
  first_name: string | null;
  last_name: string | null;
  email: string | null;
}

interface OrderRecord {
  id: string;
  order_number: string | number;
  customer_id: string;
  market: string;
  currency: string;
  plan_key: string;
  payment_channel: string | null;
  payment_status: string;
  order_status: string;
  processing_status: string | null;
  internal_notes: string | null;
  assigned_to: string | null;
  document_language: string | null;
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  created_at: string;
  customers: Customer | null;
}

interface OrderItem {
  id: string;
  product_key: string;
  quantity: number;
  unit_amount_cents: number;
  total_cents: number;
}

interface PaymentEvent {
  id: string;
  event_type: string;
  amount_cents: number | null;
  currency: string | null;
  created_at: string;
}

interface OrderDocument {
  id: string;
  document_type: string;
  document_language: string | null;
  version: number;
  status: string;
}

interface AuditEntry {
  id: string;
  action: string;
  actor_id: string | null;
  created_at: string;
}

interface DetailData {
  order: OrderRecord;
  items: OrderItem[];
  paymentEvents: PaymentEvent[];
  documents: OrderDocument[];
  audit: AuditEntry[];
}

const statuses = [
  { value: "new", label: "Neu" },
  { value: "in_progress", label: "In Bearbeitung" },
  { value: "waiting", label: "Warten auf RÃƒÂ¼ckmeldung" },
  { value: "completed", label: "Abgeschlossen" },
];

function money(value: number, currency: string) {
  return new Intl.NumberFormat("de-CH", {
    style: "currency",
    currency,
  }).format(value / 100);
}

function date(value: string) {
  return new Intl.DateTimeFormat("de-CH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function Field({
  label,
  value,
}: {
  label: string;
  value: unknown;
}) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium">
        {value == null || value === "" ? "Ã¢â‚¬â€œ" : String(value)}
      </p>
    </div>
  );
}

export default function OrderDetailClient({
  orderId,
  email,
  role,
}: Props) {
  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [status, setStatus] = useState("new");
  const [notes, setNotes] = useState("");
  const [assignedTo, setAssignedTo] = useState("");

  const canEdit = ["owner", "admin", "operator"].includes(role);

  const loadOrder = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError("");
    }

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}`,
        {
          cache: "no-store",
          credentials: "same-origin",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ?? "Auftrag konnte nicht geladen werden."
        );
      }

      const detail: DetailData = result.data;

      setData(detail);
      setStatus(detail.order.processing_status ?? "new");
      setNotes(detail.order.internal_notes ?? "");
      setAssignedTo(detail.order.assigned_to ?? "");

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ladefehler."
      );
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOrder();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadOrder]);

  async function saveChanges() {
    if (!canEdit) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}/manage`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            processingStatus: status,
            internalNotes: notes,
            assignedTo: assignedTo.trim() || null,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ?? "Ãƒâ€žnderungen konnten nicht gespeichert werden."
        );
      }

      setSuccess("Ãƒâ€žnderungen erfolgreich gespeichert.");
      await loadOrder();

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Speicherfehler."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        Auftrag wird geladen Ã¢â‚¬Â¦
      </main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        <a href="/admin/overview" className="underline">
          ZurÃƒÂ¼ck zum Dashboard
        </a>
        <p className="mt-6 text-red-700">{error}</p>
      </main>
    );
  }

  const order = data.order;
  const customer = order.customers;
  const currency = order.currency ?? "CHF";

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div>
            <a
              href="/admin/overview"
              className="text-sm text-green-700 hover:underline"
            >
              Ã¢â€ Â ZurÃƒÂ¼ck zum Dashboard
            </a>
            <h1 className="mt-2 text-2xl font-bold">
              Bestellung #{order.order_number}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              {email} Ã‚Â· {role}
            </p>
          </div>

          <button
            onClick={() => void loadOrder()}
            className="rounded-lg border bg-white px-4 py-2 text-sm"
          >
            Aktualisieren
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8">

        {error && (
          <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="rounded-lg bg-green-50 p-4 text-sm text-green-800">
            {success}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border bg-white p-5">
            <h2 className="mb-5 text-lg font-semibold">
              Kundendaten
            </h2>

            <div className="grid grid-cols-2 gap-5">
              <Field label="Vorname" value={customer?.first_name} />
              <Field label="Nachname" value={customer?.last_name} />
              <Field label="E-Mail" value={customer?.email} />
              <Field label="Markt" value={order.market} />
              <Field label="Kundennummer" value={order.customer_id} />
              <Field label="Sprache" value={order.document_language} />
            </div>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <h2 className="mb-5 text-lg font-semibold">
              Bestellinformationen
            </h2>

            <div className="grid grid-cols-2 gap-5">
              <Field label="Bestellnummer" value={order.order_number} />
              <Field label="Leistungspaket" value={order.plan_key} />
              <Field label="WÃƒÂ¤hrung" value={currency} />
              <Field label="Zahlungskanal" value={order.payment_channel} />
              <Field label="Zahlungsstatus" value={order.payment_status} />
              <Field label="Bestellstatus" value={order.order_status} />
              <Field label="Eingangsdatum" value={date(order.created_at)} />
              <Field label="Gesamtbetrag" value={money(order.total_cents, currency)} />
            </div>
          </div>
        </section>

        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-5 text-lg font-semibold">
            Bestellte Leistungen
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="p-3">Leistung</th>
                  <th className="p-3">Menge</th>
                  <th className="p-3">Einzelpreis</th>
                  <th className="p-3">Gesamt</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.items.map(item => (
                  <tr key={item.id}>
                    <td className="p-3">{item.product_key}</td>
                    <td className="p-3">{item.quantity}</td>
                    <td className="p-3">
                      {money(item.unit_amount_cents, currency)}
                    </td>
                    <td className="p-3 font-medium">
                      {money(item.total_cents, currency)}
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-5 text-center text-gray-500">
                      Keine Positionen vorhanden.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 ml-auto max-w-sm space-y-2 border-t pt-4 text-sm">
            <Field label="Zwischensumme" value={money(order.subtotal_cents, currency)} />
            <Field label="Rabatt" value={money(order.discount_cents, currency)} />
            <Field label="Gesamtbetrag" value={money(order.total_cents, currency)} />
          </div>
        </section>

        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-5 text-lg font-semibold">
            Auftragsbearbeitung
          </h2>

          {!canEdit && (
            <p className="mb-4 text-sm text-gray-500">
              Du hast Leserechte. Ãƒâ€žnderungen sind nicht freigegeben.
            </p>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <label className="block text-sm font-medium">
              Bearbeitungsstatus
              <select
                value={status}
                disabled={!canEdit}
                onChange={event => setStatus(event.target.value)}
                className="mt-2 w-full rounded-lg border p-3 disabled:bg-gray-100"
              >
                {statuses.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium">
              ZustÃƒÂ¤ndiger Mitarbeiter (Admin-UUID)
              <input
                value={assignedTo}
                disabled={!canEdit}
                onChange={event => setAssignedTo(event.target.value)}
                placeholder="UUID oder leer fÃƒÂ¼r keine Zuweisung"
                className="mt-2 w-full rounded-lg border p-3 disabled:bg-gray-100"
              />
            </label>
          </div>

          <label className="mt-5 block text-sm font-medium">
            Interne Notizen
            <textarea
              value={notes}
              disabled={!canEdit}
              maxLength={10000}
              rows={5}
              onChange={event => setNotes(event.target.value)}
              placeholder="Interne Informationen zum Auftrag Ã¢â‚¬Â¦"
              className="mt-2 w-full rounded-lg border p-3 disabled:bg-gray-100"
            />
          </label>

          {canEdit && (
            <button
              onClick={() => void saveChanges()}
              disabled={saving}
              className="mt-5 rounded-lg bg-green-700 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Speichert Ã¢â‚¬Â¦" : "Ãƒâ€žnderungen speichern"}
            </button>
          )}
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold">
              Zahlungshistorie
            </h2>

            {data.paymentEvents.map(event => (
              <div key={event.id} className="border-b py-3 text-sm">
                <p className="font-medium">{event.event_type}</p>
                <p className="text-gray-500">
                  {event.amount_cents != null
                    ? money(event.amount_cents, event.currency ?? currency)
                    : "Betrag nicht verfÃƒÂ¼gbar"}
                </p>
                <p className="text-xs text-gray-400">
                  {date(event.created_at)}
                </p>
              </div>
            ))}

            {data.paymentEvents.length === 0 && (
              <p className="text-sm text-gray-500">
                Keine Zahlungsevents vorhanden.
              </p>
            )}
          </div>

          <div className="rounded-xl border bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold">
              Dokumente
            </h2>

            {data.documents.map(document => (
              <div key={document.id} className="border-b py-3 text-sm">
                <p className="font-medium">{document.document_type}</p>
                <p className="text-gray-500">
                  Sprache: {document.document_language ?? "Ã¢â‚¬â€œ"}
                  Ã‚Â· Version: {document.version}
                </p>
                <p className="text-xs text-gray-400">
                  Status: {document.status}
                </p>
              </div>
            ))}

            {data.documents.length === 0 && (
              <p className="text-sm text-gray-500">
                Noch keine Dokumente vorhanden.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-5 text-lg font-semibold">
            Ãƒâ€žnderungsprotokoll
          </h2>

          {data.audit.map(entry => (
            <div key={entry.id} className="border-b py-3 text-sm">
              <p className="font-semibold">{entry.action}</p>
              <p className="text-xs text-gray-500">
                Benutzer: {entry.actor_id}
              </p>
              <p className="text-xs text-gray-400">
                {date(entry.created_at)}
              </p>
            </div>
          ))}

          {data.audit.length === 0 && (
            <p className="text-sm text-gray-500">
              Noch keine Ãƒâ€žnderungen protokolliert.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}