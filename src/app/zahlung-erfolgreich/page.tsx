import Link from "next/link";
import type { Metadata } from "next";

import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Zahlung erfolgreich | EliteCV",
  robots: {
    index: false,
    follow: false,
  },
};

type PaymentSuccessPageProps = {
  searchParams: Promise<{
    session_id?: string;
  }>;
};

function formatExpiryDate(value: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("de-CH", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Zurich",
  }).format(date);
}

function wait(milliseconds: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

type PaymentOrder = {
  customer_name: string | null;
  customer_email: string | null;
  package: string | null;
  access_code: string | null;
};

type PaymentPageData =
  | {
      kind: "pending";
      title: string;
      text: string;
    }
  | {
      kind: "standard";
      title: string;
      text: string;
    }
  | {
      kind: "generator";
      order: PaymentOrder;
      expiryText: string | null;
      packageLabel: string;
    };

async function loadPaymentPageData(
  sessionId: string
): Promise<PaymentPageData> {
  const session =
    await stripe.checkout.sessions.retrieve(sessionId);

  if (
    session.payment_status !== "paid" ||
    session.status !== "complete"
  ) {
    return {
      kind: "pending",
      title: "Zahlung wird noch verarbeitet",
      text: "Stripe hat die Zahlung noch nicht vollständig bestätigt. Bitte laden Sie diese Seite in einigen Augenblicken erneut.",
    };
  }

  // ELITECV_CH_SERVICE_SUCCESS_V1
  if (session.metadata?.elitecv_mode === "dach-production" &&
      session.metadata.market === "CH") {
    const english = session.metadata.interface_language === "en";
    const pending: PaymentPageData = {
      kind: "pending",
      title: english ? "Payment is being confirmed" : "Zahlung wird bestätigt",
      text: english
        ? "Your order is being processed. Please reload this page shortly."
        : "Ihre Bestellung wird verarbeitet. Bitte laden Sie die Seite in einigen Augenblicken erneut.",
    };

    if (!session.livemode || !session.id.startsWith("cs_live_") ||
        session.currency !== "chf" || session.mode !== "payment") {
      return pending;
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const { data, error } = await supabaseAdmin
        .from("service_orders")
        .select("id,order_number,payment_status,total_cents,currency")
        .eq("stripe_session_id", sessionId)
        .eq("market", "CH")
        .maybeSingle();
      if (error) throw error;

      if (data && data.payment_status === "paid" &&
          data.currency === "CHF" && data.total_cents === session.amount_total &&
          data.id === session.metadata.order_id &&
          data.id === session.client_reference_id &&
          String(data.order_number) === session.metadata.order_number) {
        if (session.metadata.plan === "generatorProfessional" && session.metadata.catalog_version === "ch-2027-v2") {
          const {chLiveDb} = await import("@/lib/ch-live");
          const {data:entitlement,error:entitlementError} = await chLiveDb()
            .from("ch_live_order_fulfillments").select("access_code,expires_at")
            .eq("order_id",data.id).maybeSingle();
          if (entitlementError) throw entitlementError;
          if (!entitlement?.access_code) return pending;
          return {kind:"generator",order:{customer_name:null,customer_email:null,package:"generatorProfessional",access_code:entitlement.access_code},
            expiryText:formatExpiryDate(entitlement.expires_at),packageLabel:"EliteCV Professional Generator"};
        }
        return {
          kind: "standard",
          title: english ? "Payment successful" : "Zahlung erfolgreich",
          text: english
            ? `Your payment for order ${data.order_number} has been confirmed. Thank you for your order.`
            : `Ihre Zahlung für Bestellung Nr. ${data.order_number} wurde bestätigt. Vielen Dank für Ihre Bestellung.`,
        };
      }

      if (attempt < 4) await wait(800);
    }

    return pending;
  }

  let order: PaymentOrder | null = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await supabaseAdmin
      .from("orders")
      .select(`
        customer_name,
        customer_email,
        package,
        access_code
      `)
      .eq("stripe_session_id", sessionId)
      .order("created_at", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (data) {
      order = data as PaymentOrder;
      break;
    }

    await wait(800);
  }

  if (!order) {
    return {
      kind: "pending",
      title: "Zahlung erfolgreich",
      text: "Ihre Zahlung wurde bestätigt. Die Bestellung wird gerade verarbeitet. Bitte laden Sie diese Seite in einigen Augenblicken erneut.",
    };
  }

  const isGeneratorPackage =
    order.package === "generatorProfessional" ||
    order.package === "generatorExecutive";

  if (!isGeneratorPackage) {
    return {
      kind: "standard",
      title: "Zahlung erfolgreich",
      text: "Vielen Dank für Ihre Bestellung. Ihre Zahlung wurde bestätigt. EliteCV wird Ihren Auftrag nun bearbeiten.",
    };
  }

  if (!order.access_code) {
    return {
      kind: "pending",
      title: "Zahlung erfolgreich",
      text: "Die Zahlung wurde bestätigt. Ihr Zugangscode wird gerade erstellt. Bitte laden Sie diese Seite in einigen Augenblicken erneut.",
    };
  }

  const {
    data: accessData,
    error: accessError,
  } = await supabaseAdmin
    .from("cv_access_codes")
    .select("expires_at")
    .eq(
      "notes",
      `Automatisch erstellt nach Stripe-Zahlung. Session: ${sessionId}`
    )
    .order("created_at", {
      ascending: false,
    })
    .limit(1)
    .maybeSingle();

  if (accessError) {
    console.error(
      "Ablaufdatum konnte nicht geladen werden:",
      accessError
    );
  }

  const expiryText = formatExpiryDate(
    accessData?.expires_at ?? null
  );

  const packageLabel =
    order.package === "generatorExecutive"
      ? "EliteCV Executive Generator"
      : "EliteCV Professional Generator";

  return {
    kind: "generator",
    order,
    expiryText,
    packageLabel,
  };
}

export default async function PaymentSuccessPage({
  searchParams,
}: PaymentSuccessPageProps) {
  const params = await searchParams;
  const sessionId = params.session_id?.trim();

  if (!sessionId) {
    return (
      <PaymentMessage
        title="Zahlungsreferenz fehlt"
        text="Die Bestellung konnte nicht eindeutig zugeordnet werden. Bitte öffnen Sie diese Seite über die Weiterleitung von Stripe."
      />
    );
  }

  let pageData: PaymentPageData | null = null;
  let loadFailed = false;

  try {
    pageData = await loadPaymentPageData(sessionId);
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unbekannter Fehler";

    console.warn(
      "Erfolgsseite: Bestelldaten momentan nicht verfügbar:",
      errorMessage
    );

    loadFailed = true;
  }

  if (loadFailed || !pageData) {
    return (
      <PaymentMessage
        title="Zahlung wurde übermittelt"
        text="Ihre Zahlung wurde übermittelt. Die Bestelldaten werden momentan noch verarbeitet. Bitte laden Sie diese Seite in einigen Augenblicken erneut. Falls die Anzeige bestehen bleibt, kontaktieren Sie EliteCV unter info@elitecv.ch."
        showReload
      />
    );
  }

  if (pageData.kind === "pending") {
    return (
      <PaymentMessage
        title={pageData.title}
        text={pageData.text}
        showReload
      />
    );
  }

  if (pageData.kind === "standard") {
    return (
      <PaymentMessage
        title={pageData.title}
        text={pageData.text}
      />
    );
  }

  const { order, expiryText, packageLabel } = pageData;

  return (
    <main className="flex min-h-screen items-center bg-[#F7F8FA] px-6 py-16">
      <div className="mx-auto w-full max-w-2xl rounded-3xl border border-emerald-600/20 bg-white p-8 shadow-sm sm:p-10">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-3xl font-bold text-emerald-600">
          ✓
        </div>

        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.16em] text-[#8A6A22]">
          EliteCV
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-[-0.02em] text-[#0A1F44] sm:text-4xl">
          Zahlung erfolgreich
        </h1>

        <p className="mt-4 leading-7 text-[#0A1F44]/70">
          Vielen Dank
          {order.customer_name
            ? `, ${order.customer_name}`
            : ""}
          . Ihre Zahlung für den {packageLabel} wurde
          erfolgreich bestätigt.
        </p>

        <div className="mt-7 rounded-2xl border border-[#C9A95A]/40 bg-[#FFFDF7] p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#8A6A22]">
            Ihr persönlicher Zugangscode
          </p>

          <div className="mt-3 break-all rounded-xl border border-[#0A1F44]/10 bg-white px-5 py-4 text-center font-mono text-xl font-bold tracking-wider text-[#0A1F44]">
            {order.access_code}
          </div>

          {expiryText && (
            <p className="mt-4 text-sm text-[#0A1F44]/70">
              Gültig bis: <strong>{expiryText}</strong>
            </p>
          )}

          <p className="mt-3 text-sm leading-6 text-[#0A1F44]/65">
            Der Zugangscode ist mit der bei der Bestellung
            verwendeten E-Mail-Adresse verknüpft. Bitte
            bewahren Sie ihn sicher auf.
          </p>
        </div>

        <Link
          href="/cv-generator"
          className="mt-7 inline-flex w-full items-center justify-center rounded-xl bg-[#0A1F44] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#12305F]"
        >
          EliteCV Generator öffnen
        </Link>

        <Link
          href="/"
          className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-[#0A1F44]/15 px-5 py-3 text-sm font-semibold text-[#0A1F44] transition hover:bg-[#F7F8FA]"
        >
          Zurück zu EliteCV
        </Link>

        <p className="mt-6 break-all text-xs text-[#0A1F44]/35">
          Bestellreferenz: {sessionId}
        </p>
      </div>
    </main>
  );
}
function PaymentMessage({
  title,
  text,
  showReload = false,
}: {
  title: string;
  text: string;
  showReload?: boolean;
}) {
  return (
    <main className="flex min-h-screen items-center bg-[#F7F8FA] px-6 py-16">
      <div className="mx-auto w-full max-w-2xl rounded-3xl border border-[#0A1F44]/10 bg-white p-8 shadow-sm sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#8A6A22]">
          EliteCV
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-[-0.02em] text-[#0A1F44]">
          {title}
        </h1>

        <p className="mt-4 leading-7 text-[#0A1F44]/70">
          {text}
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          {showReload && (
            <a
              href=""
              className="inline-flex items-center justify-center rounded-xl bg-[#0A1F44] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#12305F]"
            >
              Seite neu laden
            </a>
          )}

          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-[#0A1F44]/15 px-5 py-3 text-sm font-semibold text-[#0A1F44] transition hover:bg-[#F7F8FA]"
          >
            Zurück zu EliteCV
          </Link>
        </div>

        <div className="mt-8 border-t border-[#0A1F44]/10 pt-6">
          <Link
            href="/ratgeber/ats-lebenslauf-schweiz-2026"
            className="block rounded-2xl border border-[#0A1F44]/10 bg-[#F7F8FA] p-6 transition hover:-translate-y-1 hover:shadow-md"
          >
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#8A6A22]">
              CV & ATS
            </p>

            <h2 className="mt-3 text-xl font-bold text-[#0A1F44]">
              ATS-Lebenslauf Schweiz 2026
            </h2>

            <p className="mt-3 leading-7 text-[#0A1F44]/70">
              So erstellen Sie einen strukturierten und
              ATS-optimierten Lebenslauf für moderne
              Bewerbungsportale.
            </p>

            <span className="mt-4 inline-block font-semibold text-[#8A6A22]">
              Ratgeber lesen →
            </span>
          </Link>
        </div>
      </div>
    </main>
  );
}