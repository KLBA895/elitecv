"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FaFileAlt, FaLinkedin, FaUpload, FaTimes } from "react-icons/fa";
import { MARKETS, type Market, type Language } from "../lib/markets";
import { MARKET_TERMS } from "../lib/market-content";
import { getOrderCatalogVersion, type OrderSelection } from "../lib/order-request";
import { createPreviewOrder } from "../lib/admin-preview-store";
import { getPriceCents } from "../lib/pricing";
import { calculateOrderPrice as calculateEuPrice } from "../lib/eu-preview-pricing";
import { getProductForMarket as getEuProduct, getAvailableAddons as getEuAddons, getIncludedAddons as getEuIncluded, EU_PREMIUM_SECOND_LETTER_CENTS } from "../lib/eu-preview-products";
import {
  PRODUCTS,
  getIncludedAddons,
  getProductForMarket,
  getAvailableAddons,
  type PlanKey,
  type AddonKey,
} from "../lib/products";
import {
  calculateOrderPrice,
  formatMarketPrice,
  type PaymentChannel,
  type OrderPricingInput,
} from "../lib/order-pricing";

type LetterOption = "none" | "coverLetterSingle" | "coverLetterBilingual";
type JobMode = "initiative" | "specific";
type JobSource = "text" | "link" | "upload";

interface Props {
  market: Market;
  language: Language;
  plan: PlanKey;
  liveCheckout?: boolean;
  euCheckout?: boolean;
}

const field =
  "mt-2 w-full rounded-lg border border-[#0A1F44]/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#C9A95A]";

const panel =
  "rounded-2xl border border-[#0A1F44]/10 bg-white p-5 md:p-7";

function fileKey(file: File): string {
  return JSON.stringify([file.name, file.size, file.lastModified]);
}

function readableFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const interviewPlans: PlanKey[] = [
  "interviewPreparation",
  "interviewSimulation",
  "interviewSimulationAnalysis",
  "interviewBundle",
];

export default function OrderConfigurator({ market, language, plan, liveCheckout = false, euCheckout = false }: Props) {
  const eu = euCheckout && (market === "DE" || market === "AT");
  const euTest = eu && !liveCheckout;
  const legalHref = (path: string) => eu ? `${path}?market=${market}` : path;
  const productFor = eu ? getEuProduct : getProductForMarket;
  const includedFor = eu ? getEuIncluded : getIncludedAddons;
  const availableFor = eu ? getEuAddons : getAvailableAddons;
  const catalogVersion = eu ? (liveCheckout ? "eu-2027-v2" : "eu-preview-2027-v2") : getOrderCatalogVersion(market);
  const quoteEndpoint = eu ? (liveCheckout ? "/api/orders/eu-quote" : "/api/orders/eu-preview-quote") : "/api/order-quote";
  const createEndpoint = eu ? "/api/orders/eu-create" : "/api/orders/create";
  const documentsEndpoint = eu ? "/api/orders/eu-documents" : "/api/orders/ch-documents";
  const de = language === "de";
  const tr = (german: string, english: string) => de ? german : english;
  const [documentLanguage, setDocumentLanguage] = useState<Language>("de");
  const chPremium = (market === "CH" || eu) && plan === "premium";
  const [letter, setLetter] = useState<LetterOption>(chPremium ? "coverLetterSingle" : "none");
  const [letterLanguage, setLetterLanguage] = useState<Language>("de");
  const [options, setOptions] = useState<AddonKey[]>([]);
  const [referenceCount, setReferenceCount] = useState("1");
  const [jobMode, setJobMode] = useState<JobMode>("initiative");
  const [jobSource, setJobSource] = useState<JobSource>("text");
  const [payment, setPayment] = useState<PaymentChannel>("stripe");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [openingSandbox, setOpeningSandbox] = useState(false);
  const [verifiedSelection, setVerifiedSelection] = useState("");
  const [createdTestOrder, setCreatedTestOrder] = useState<{ selection: string; id: string } | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const previewAttemptRef = useRef<{ selection: string; id: string } | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [invalidFiles, setInvalidFiles] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isInterview = interviewPlans.includes(plan);
  const isGenerator =
    plan === "generatorProfessional" || plan === "generatorExecutive";
  const bilingualCv = (plan === "premium" && !chPremium) || plan === "elite";
  const terms = MARKET_TERMS[market][language];

  const available = availableFor(plan, market);
  const addons = options.filter((key) => available.includes(key));

  if (letter !== "none" && available.includes(letter)) {
    addons.push(letter);
  }

  const needsApplication = isInterview || letter !== "none";
  const specificJob = isInterview || jobMode === "specific";
  const effectivePayment: PaymentChannel =
    market === "CH" && !liveCheckout ? payment : "stripe";

  const input: OrderPricingInput = {
    market,
    plan,
    documentLanguage,
    addons,
    coverLetterLanguage: letterLanguage,
    referenceCount: Number(referenceCount),
    paymentChannel: effectivePayment,
  };

  let quote: ReturnType<typeof calculateOrderPrice> | null = null;
  try {
    quote = eu ? calculateEuPrice(input) : calculateOrderPrice(input);
  } catch {
    // Ein unvollständiges Mengenfeld darf die Vorschau nicht zum Absturz bringen.
  }

  const price = (key: Parameters<typeof getPriceCents>[1]) =>
    formatMarketPrice(market, chPremium && key === "coverLetterSingle" ? 0 : chPremium && key === "coverLetterBilingual" ? (eu ? EU_PREMIUM_SECOND_LETTER_CENTS : 5900) : getPriceCents(market, key));

  const selection: OrderSelection = {
    plan,
    interfaceLanguage: language,
    documentLanguage,
    addons,
    coverLetterLanguage: letter === "coverLetterSingle" ? letterLanguage : undefined,
    referenceCount: addons.includes("referenceAnalysis") ? Number(referenceCount) : undefined,
    paymentChannel: effectivePayment,
  };
  const selectionKey = JSON.stringify([market, selection]);

  useEffect(() => {
    return () => requestRef.current?.abort();
  }, [market, language, plan]);

  function clearCheck() {
    requestRef.current?.abort();
    requestRef.current = null;
    setChecking(false);
    setOpeningSandbox(false);
    setNotice("");
    setError("");
    setVerifiedSelection("");
    setCreatedTestOrder(null);
  }

  function priceLabel(key: Parameters<typeof getPriceCents>[1]) {
    return key === "referenceAnalysis" ? terms.referenceAnalysisName : productFor(market, key).name[language];
  }

  function toggleAddon(key: AddonKey) {
    setOptions((previous) =>
      previous.includes(key)
        ? previous.filter((item) => item !== key)
        : [...previous, key]
    );
  }

  function addFiles(incoming: File[]) {
    const valid = incoming.filter((file) => /\.(pdf|doc|docx)$/i.test(file.name) && file.size > 0);
    setInvalidFiles(incoming.filter((file) => !valid.includes(file)).map((file) => file.name));
    setSelectedFiles((previous) => {
      const result = [...previous];
      const known = new Set(previous.map(fileKey));
      for (const file of valid) {
        const key = fileKey(file);
        if (!known.has(key)) {
          result.push(file);
          known.add(key);
        }
      }
      return result;
    });
    clearCheck();
  }

  function removeFile(key: string) {
    setSelectedFiles((previous) => previous.filter((file) => fileKey(file) !== key));
    clearCheck();
  }

  async function checkPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearCheck();

    if (!quote) {
      setError(tr("Bitte prüfen Sie die ausgewählten Leistungen und Mengen.", "Please check the selected services and quantities."));
      return;
    }

    const data = new FormData(event.currentTarget);
    // The file chooser is reset after each selection so additional files can be added.
    // Build the local FormData from the visible file list, not the hidden input.
    data.delete("files");
    selectedFiles.forEach((file) => data.append("files", file));
    const value = (key: string) => String(data.get(key) ?? "").trim();
    // ELITECV_CUSTOMER_VALIDATION_V1
    const firstName = euTest ? "EliteCV" : value("firstName");
    const lastName = euTest ? "Testprofil" : value("lastName");
    const email = euTest ? "test@example.com" : value("email");

    if (!firstName || firstName.length > 100) {
      setError(tr("Bitte geben Sie einen gültigen Vornamen ein.", "Please enter a valid first name."));
      return;
    }

    if (!lastName || lastName.length > 100) {
      setError(tr("Bitte geben Sie einen gültigen Nachnamen ein.", "Please enter a valid last name."));
      return;
    }

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      setError(tr("Bitte geben Sie eine gültige E-Mail-Adresse ein.", "Please enter a valid email address."));
      return;
    }

    if (!euTest && needsApplication && specificJob && jobSource === "link") {
      try {
        const url = new URL(value("jobLink"));
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
      } catch {
        setError(tr("Bitte einen gültigen Link zum Stelleninserat eingeben.", "Please enter a valid job advertisement URL."));
        return;
      }
    }

    if (!euTest && needsApplication && specificJob && jobSource === "text" && !value("jobText")) {
      setError(tr("Bitte geben Sie das Stelleninserat ein.", "Please enter the job advertisement."));
      return;
    }

    if (!euTest && needsApplication && specificJob && jobSource === "upload") {
      const file = data.get("jobFile");
      if (!(file instanceof File) || file.size === 0) {
        setError(tr("Bitte eine Datei mit dem Stelleninserat auswählen.", "Please select a file containing the job advertisement."));
        return;
      }
    }

    if (!euTest && isInterview) {
      const hasCv = data.getAll("files").some((file) =>
        file instanceof File && file.size > 0
      );
      if (!hasCv) {
        setError(tr("Bitte mindestens eine CV-Datei auswählen.", "Please select at least one CV file."));
        return;
      }
    }

    const liveFiles: {file: File; kind: "customer_upload" | "job_advertisement"}[] =
      selectedFiles.map(file => ({file,kind:"customer_upload"}));
    const jobFile = data.get("jobFile");
    if (needsApplication && specificJob && jobSource === "upload" && jobFile instanceof File && jobFile.size > 0) {
      liveFiles.push({file:jobFile,kind:"job_advertisement"});
    }
    const details = {
      applicationType: needsApplication ? (specificJob ? "specific" : "initiative") : "",
      jobSource: needsApplication && specificJob ? jobSource : "",
      company: value("company"), targetRole: value("targetRole"),
      companyWebsite: value("companyWebsite"), jobText: value("jobText"),
      jobLink: value("jobLink"), linkedinUrl: value("linkedinUrl"),
      interviewDate: value("interviewDate"), message: value("message"),
      acceptedTerms: data.get("acceptTerms") === "on",
      ...(eu ? { earlyServiceStart: data.get("earlyServiceStart") === "on", acknowledgeRightLoss: data.get("acknowledgeRightLoss") === "on" } : {}),
    };
    if (liveCheckout && (!details.acceptedTerms || liveFiles.length > 10 ||
        liveFiles.some(x => x.file.size > 10485760 || x.file.size < 1) ||
        liveFiles.reduce((sum,x) => sum+x.file.size,0) > 31457280)) {
      setError(tr("Bitte bestätigen Sie die Bedingungen und beachten Sie das Dateilimit (10 Dateien, 10 MB je Datei, 30 MB gesamt).", "Please accept the terms and respect the upload limits (10 files, 10 MB each, 30 MB total)."));
      return;
    }

    if (eu && liveCheckout && (details.earlyServiceStart !== true || details.acknowledgeRightLoss !== true)) {
      setError(tr("Der Online-Checkout ist für einen ausdrücklich gewünschten frühen Leistungsbeginn vorgesehen. Wenn Sie erst nach Ablauf der 14-tägigen Frist starten möchten, kontaktieren Sie uns bitte vor der Bestellung.", "Online checkout is intended for an expressly requested early start. Contact us before ordering if you prefer to start after the 14-day period."));
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    setChecking(true);

    try {
      // Only send non-personal service options; never send the FormData or files.
      const response = await fetch(
        `${quoteEndpoint}?host=${encodeURIComponent(MARKETS[market].domain)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          body: JSON.stringify(selection),
        }
      );
      const result = await response.json() as {
        success?: boolean;
        quote?: ReturnType<typeof calculateOrderPrice> & { interfaceLanguage?: Language; catalogVersion?: string };
      };

      if (controller.signal.aborted || requestRef.current !== controller) return;
      if (!response.ok || result.success !== true || !result.quote) {
        setError(tr("Die serverseitige Preisprüfung ist fehlgeschlagen. Bitte prüfen Sie Ihre Auswahl.", "Server-side price validation failed. Please check your selection."));
        return;
      }

      const confirmed = result.quote;
      const matches =
        confirmed.market === quote.market &&
        confirmed.currency === quote.currency &&
        confirmed.plan === quote.plan &&
        confirmed.documentLanguage === quote.documentLanguage &&
        confirmed.interfaceLanguage === language &&
        confirmed.catalogVersion === catalogVersion &&
        confirmed.paymentChannel === quote.paymentChannel &&
        confirmed.referenceCount === quote.referenceCount &&
        confirmed.subtotalCents === quote.subtotalCents &&
        confirmed.discountCents === quote.discountCents &&
        confirmed.totalCents === quote.totalCents &&
        JSON.stringify(confirmed.coverLetterLanguages) === JSON.stringify(quote.coverLetterLanguages) &&
        JSON.stringify(confirmed.lines) === JSON.stringify(quote.lines);

      if (!matches) {
        setError(tr(
          "Der Browser- und Serverpreis stimmen nicht überein. Die Prüfung wurde gestoppt. Bitte aktualisieren Sie die Seite.",
          "The browser and server prices do not match. Validation was stopped. Please refresh the page."
        ));
        return;
      }

      // ELITECV_CH_CHECKOUT_ROUTING_V4
      const isPreviewHost = window.location.hostname.endsWith(".vercel.app");
      if (effectivePayment === "stripe" && ((market === "CH" && (isPreviewHost || liveCheckout)) || (eu && liveCheckout && !isPreviewHost))) {
        const attemptKey = isPreviewHost ? selectionKey : JSON.stringify([
          selectionKey, firstName, lastName, email, details, liveFiles.map(x => [fileKey(x.file),x.kind]),
        ]);
        const previous = previewAttemptRef.current;
        const attempt = previous && previous.selection === attemptKey
          ? previous : {selection:attemptKey,id:crypto.randomUUID()};
        previewAttemptRef.current = attempt;
        const idempotencyKey = attempt.id;
        const post = async (path: string, body: unknown) => {
          const response = await fetch(path,{
            method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",
            cache:"no-store",signal:controller.signal,body:JSON.stringify(body),
          });
          const result = await response.json();
          if (!response.ok || result.success !== true) throw new Error("Request failed");
          return result;
        };
        let checkout;
        if (isPreviewHost) {
          checkout = await post("/api/orders/ch-preview",{selection,idempotencyKey});
          if (checkout.mode !== "sandbox-only") throw new Error("Invalid sandbox");
        } else {
          const orderBody = {customer:{firstName,lastName,email},selection,idempotencyKey,details,uploadCount:liveFiles.length};
          const draft = await post(createEndpoint,{...orderBody,stage:"prepare"});
          if (draft.currency !== MARKETS[market].currency || draft.totalCents !== confirmed.totalCents ||
              typeof draft.accessToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(draft.accessToken)) {
            throw new Error("Draft verification failed");
          }
          if (liveFiles.length) {
            const files = liveFiles.map(x => ({name:x.file.name,size:x.file.size,kind:x.kind}));
            const tickets = await post(documentsEndpoint,{action:"prepare",token:draft.accessToken,files});
            if (!Array.isArray(tickets.files) || tickets.files.length !== liveFiles.length) throw new Error("Invalid upload tickets");
            for (let i=0;i<liveFiles.length;i++) {
              const ticket = tickets.files[i];
              if (ticket.slot !== i || typeof ticket.mime !== "string") throw new Error("Invalid upload ticket");
              if (ticket.uploaded === true) continue;
              const url = new URL(ticket.url);
              if (url.origin !== "https://ultlqjpjqnwkdqnvbfef.supabase.co" ||
                  url.username || url.password || !url.pathname.startsWith("/storage/v1/object/upload/sign/elitecv-order-documents/") ||
                  !url.searchParams.has("token")) throw new Error("Invalid storage URL");
              const upload = await fetch(url.href,{method:"PUT",body:liveFiles[i].file,
                headers:{"Content-Type":ticket.mime},credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
              if (!upload.ok) throw new Error("Document transfer failed");
            }
            const completed = await post(documentsEndpoint,{action:"complete",token:draft.accessToken});
            if (completed.uploadedCount !== liveFiles.length) throw new Error("Document verification failed");
          }
          checkout = await post(createEndpoint,{...orderBody,stage:"checkout"});
        }
        if (controller.signal.aborted || requestRef.current !== controller) return;
        if (checkout.currency !== MARKETS[market].currency || checkout.totalCents !== confirmed.totalCents ||
            typeof checkout.checkoutUrl !== "string") throw new Error("Checkout verification failed");
        const checkoutUrl = new URL(checkout.checkoutUrl);
        if (checkoutUrl.origin !== "https://checkout.stripe.com" || checkoutUrl.username || checkoutUrl.password) {
          throw new Error("Invalid Stripe checkout URL");
        }
        setVerifiedSelection(selectionKey);
        window.location.assign(checkoutUrl.href);
        return;
      }
      setVerifiedSelection(selectionKey);
      setNotice(tr(
        `Serverpreis bestätigt: ${formatMarketPrice(market, confirmed.totalCents)}. Keine Bestellung, Zahlung oder Übertragung persönlicher Daten.`,
        `Server price confirmed: ${formatMarketPrice(market, confirmed.totalCents)}. No order, payment or transmission of personal data.`
      ));
    } catch {
      if (!controller.signal.aborted && requestRef.current === controller) {
        setError(tr("Die Preisprüfung oder der Checkout konnte nicht abgeschlossen werden.", "Price validation or checkout could not be completed."));
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setChecking(false);
      }
    }
  }

  function addToAdministration() {
    if (process.env.NODE_ENV !== "development" || !quote || checking || openingSandbox ||
        verifiedSelection !== selectionKey || createdTestOrder?.selection === selectionKey) return;
    setError("");
    try {
      // Generate only a fictional reference, not a name or a customer ID.
      const token = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
      const order = createPreviewOrder(window.localStorage, market, selection, quote.totalCents, token);
      setCreatedTestOrder({ selection: selectionKey, id: order.id });
    } catch {
      setError(tr("Der Testauftrag konnte nicht gespeichert werden. Bitte prüfen Sie den Browserspeicher oder setzen Sie die Testdaten in der Administration zurück.", "The test order could not be saved. Check browser storage or reset the test data in Administration."));
    }
  }

  async function openSandbox() {
    if (!quote || effectivePayment !== "stripe" || verifiedSelection !== selectionKey || checking || openingSandbox) return;
    setError("");
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;
    setOpeningSandbox(true);
    try {
      // Never send the form, customer details, job text or files to Stripe.
      const response = await fetch(
        `${eu ? "/api/orders/eu-preview-checkout" : "/api/stripe/dach-test"}?host=${encodeURIComponent(MARKETS[market].domain)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: eu ? "same-origin" : "omit",
          cache: "no-store",
          signal: controller.signal,
          body: JSON.stringify(selection),
        }
      );
      const result = await response.json() as {
        success?: boolean;
        mode?: string;
        code?: string;
        checkoutUrl?: string;
        market?: Market;
        currency?: string;
        totalCents?: number;
      };
      if (controller.signal.aborted || requestRef.current !== controller) return;
      if (result.code === "not-configured") {
        setError(tr("Stripe-Sandbox noch nicht eingerichtet. Die lokale Preisprüfung bleibt verfügbar.", "Stripe sandbox is not configured yet. Local price validation remains available."));
        return;
      }
      if (!response.ok || result.success !== true || result.mode !== "sandbox-only" ||
          result.market !== market || result.currency !== quote.currency || result.totalCents !== quote.totalCents ||
          typeof result.checkoutUrl !== "string") {
        throw new Error("Sandbox session could not be validated.");
      }
      const url = new URL(result.checkoutUrl);
      if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com" || url.port || url.username || url.password) {
        throw new Error("Unexpected checkout URL.");
      }
      window.location.assign(url.href);
    } catch {
      if (!controller.signal.aborted && requestRef.current === controller) {
        setError(tr("Testcheckout konnte nicht geöffnet werden. Bitte prüfen Sie die lokale Sandbox-Konfiguration.", "Test checkout could not be opened. Please check the local sandbox configuration."));
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setOpeningSandbox(false);
      }
    }
  }

  return (
    <section id="bestellung" className="mt-12 scroll-mt-10">
      <h2 className="mb-2 text-2xl font-semibold text-[#0A1F44]">
        {tr("Auftrag konfigurieren", "Configure your order")}
      </h2>
      <p className="mb-5 text-sm text-[#0A1F44]/70">
        {liveCheckout ? tr("Konfigurieren Sie Ihre Leistung. Ihre Unterlagen werden vor der Bezahlung privat übertragen.", "Configure your service. Your documents are transferred privately before payment.") : euTest ? tr("Testmodus: Wählen Sie Ihre Leistungen und prüfen Sie den EUR-Preis. Persönliche Angaben und Dateiuploads sind bewusst deaktiviert.", "Test mode: choose services and verify EUR pricing. Personal details and document uploads are disabled.") : tr("Lokaler Funktionstest. Bitte nur fiktive Angaben und Testdateien verwenden.", "Local functional test. Please use fictional details and sample files only.")}
      </p>

      <form onSubmit={checkPreview} onChange={clearCheck}
        className="grid items-start gap-6 lg:grid-cols-[1.3fr_0.7fr] text-[#0A1F44]">
        <div className="space-y-5">
          <div className={panel}>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#99772B]">
              {tr("Gewählte Leistung", "Selected service")}
            </p>
            <h3 className="mt-2 text-xl font-semibold">{productFor(market, plan).name[language]}</h3>
            <p className="mt-1 text-2xl font-bold">{price(plan)}</p>

            {euTest ? <p className="mt-5 rounded-lg bg-[#FFFCF5] p-3 text-sm">{tr("Fiktives Testprofil · keine Kundendaten erforderlich", "Fictional test profile · no customer details required")}</p> : <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">{tr("Vorname", "First name")}
                <input name="firstName" required maxLength={100} autoComplete="given-name" className={field} placeholder={tr("Max", "John")} />
              </label>
              <label className="text-sm font-medium">{tr("Nachname", "Last name")}
                <input name="lastName" required maxLength={100} autoComplete="family-name" className={field} placeholder={tr("Muster", "Smith")} />
              </label>
              <label className="text-sm font-medium">{tr("E-Mail", "Email")}
                <input name="email" type="email" required autoComplete="off" className={field} placeholder="test@example.com" />
              </label>
            </div>}

            <div className="mt-4">
              {bilingualCv ? (
                <p className="rounded-lg bg-[#FFFCF5] p-3 text-sm">
                  ✓ {tr("CV auf Deutsch und Englisch enthalten.", "CV in German and English included.")}
                </p>
              ) : (
                <label className="text-sm font-medium">
                  {tr("Gewünschte Dokument- bzw. Servicesprache", "Preferred document or service language")}
                  <select className={field} value={documentLanguage} onChange={(e) => setDocumentLanguage(e.target.value as Language)}>
                    <option value="de">Deutsch</option>
                    <option value="en">English{isGenerator ? " (+ " + price("generatorEnglish") + ")" : ""}</option>
                  </select>
                </label>
              )}
            </div>
          </div>

          <div className={panel}>
            <h3 className="mb-4 text-lg font-semibold">{tr("Motivationsschreiben", "Cover letter")}</h3>
            <fieldset className="space-y-3">
              <legend className="sr-only">{tr("Motivationsschreiben auswählen", "Choose cover letter")}</legend>
              {(["none", "coverLetterSingle", "coverLetterBilingual"] as const).filter(key => !chPremium || key !== "none").map((key) => (
                <label key={key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#0A1F44]/10 p-3 text-sm">
                  <input type="radio" name="coverLetter" checked={letter === key} onChange={() => setLetter(key)} className="accent-[#0A1F44]" />
                  <span className="flex-1">
                    {key === "none" ? tr("Ohne Motivationsschreiben", "No cover letter") : PRODUCTS[key].name[language]}
                  </span>
                  {key !== "none" && <strong>{chPremium && key === "coverLetterSingle" ? tr("Inklusive", "Included") : chPremium && key === "coverLetterBilingual" ? "+ " + price(key) : price(key)}</strong>}
                </label>
              ))}
            </fieldset>
            {letter === "coverLetterSingle" && (
              <label className="mt-4 block text-sm font-medium">{tr("Sprache des Schreibens", "Letter language")}
                <select className={field} value={letterLanguage} onChange={(e) => setLetterLanguage(e.target.value as Language)}>
                  <option value="de">Deutsch</option>
                  <option value="en">English</option>
                </select>
              </label>
            )}
            {letter === "coverLetterBilingual" && (
              <p className="mt-3 text-sm text-[#0A1F44]/70">
                {PRODUCTS.coverLetterBilingual.details[0][language]}. {PRODUCTS.coverLetterBilingual.note?.[language]}
              </p>
            )}
          </div>

          {!euTest && needsApplication && (
            <div className={panel}>
              <h3 className="mb-4 text-lg font-semibold">{tr("Bewerbung & Zielposition", "Application & target role")}</h3>
              {!isInterview && (
                <label className="text-sm font-medium">{tr("Bewerbungsart", "Application type")}
                  <select className={field} value={jobMode} onChange={(e) => setJobMode(e.target.value as JobMode)}>
                    <option value="initiative">{tr("Initiativbewerbung", "Speculative application")}</option>
                    <option value="specific">{tr("Konkrete Stelle", "Specific role")}</option>
                  </select>
                </label>
              )}

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">{tr("Unternehmen", "Company")}
                  <input name="company" required className={field} />
                </label>
                <label className="text-sm font-medium">{tr("Zielposition", "Target role")}
                  <input name="targetRole" required className={field} />
                </label>
              </div>
              <label className="mt-4 block text-sm font-medium">{tr("Firmenwebsite (optional)", "Company website (optional)")}
                <input name="companyWebsite" type="url" className={field} placeholder="https://" />
              </label>

              {specificJob && (
                <div className="mt-4">
                  <label className="text-sm font-medium">{tr("Stelleninserat bereitstellen", "Provide the job advertisement")}
                    <select className={field} value={jobSource} onChange={(e) => setJobSource(e.target.value as JobSource)}>
                      <option value="text">{tr("Text einfügen", "Paste text")}</option>
                      <option value="link">{tr("Link eingeben", "Enter a link")}</option>
                      <option value="upload">{tr("Datei auswählen", "Select a file")}</option>
                    </select>
                  </label>
                  {jobSource === "text" && <textarea name="jobText" required rows={5} className={field} aria-label={tr("Stelleninserat", "Job advertisement")} />}
                  {jobSource === "link" && <input type="url" name="jobLink" required className={field} placeholder="https://" aria-label={tr("Link zum Stelleninserat", "Job advertisement URL")} />}
                  {jobSource === "upload" && <input name="jobFile" type="file" required accept=".pdf,.doc,.docx,.txt" className={field} aria-label={tr("Stelleninserat auswählen", "Select job advertisement")} />}
                </div>
              )}
            </div>
          )}

          <div className={panel}>
            <h3 className="mb-4 text-lg font-semibold">{tr("Weitere Zusatzleistungen", "Additional services")}</h3>
            {includedFor(plan, market).filter(key => !chPremium || key !== "coverLetterSingle").map((key) => (
              <p key={key} className="mb-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                ✓ {PRODUCTS[key].name[language]} – {tr("bereits enthalten", "already included")}
              </p>
            ))}
            <div className="space-y-3">
              {available.filter((key) => key !== "coverLetterSingle" && key !== "coverLetterBilingual").map((key) => (
                <div key={key} className="rounded-lg border border-[#0A1F44]/10 p-3">
                  <label className="flex cursor-pointer items-start gap-3 text-sm">
                    <input type="checkbox" checked={options.includes(key)} onChange={() => toggleAddon(key)} className="mt-1 accent-[#0A1F44]" />
                    <span className="flex-1">
                      {priceLabel(key)}
                      {PRODUCTS[key].note && (
                        <span className="mt-1 block text-xs text-[#0A1F44]/65">{PRODUCTS[key].note?.[language]}</span>
                      )}
                    </span>
                    <strong>{price(key)}{key === "referenceAnalysis" && <span className="block text-right text-xs font-normal">{terms.referenceUnit}</span>}</strong>
                  </label>
                  <details className="ml-7 mt-2 text-xs leading-relaxed text-[#0A1F44]/75">
                    <summary className="cursor-pointer font-medium underline decoration-[#C9A95A] underline-offset-2">
                      {tr("Leistungsumfang", "Service details")}
                    </summary>
                    <ul className="mt-2 space-y-1">
                      {PRODUCTS[key].details.map((detail) => (
                        <li key={detail.en}>– {detail[language]}</li>
                      ))}
                    </ul>
                  </details>
                  {key === "referenceAnalysis" && options.includes(key) && (
                    <label className="mt-3 block text-sm">
                      {tr(`Anzahl ${terms.referencePlural}`, "Number of employment references")}
                      <input type="number" min={1} step={1} required value={referenceCount}
                        onChange={(e) => setReferenceCount(e.target.value)} className={field} />
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>

          {!euTest && <div className={panel}>
            <h3 className="text-lg font-semibold">{tr("Ihre Unterlagen & Hinweise", "Your documents & preferences")}</h3>
            <p className="mb-5 mt-1 text-sm text-[#0A1F44]/65">
              {tr("Helfen Sie uns, die Leistung gezielt auf Ihre beruflichen Ziele abzustimmen.", "Help us tailor the service to your career goals.")}
            </p>

            <div>
              <p className="text-sm font-semibold">
                {tr("Lebenslauf und weitere Unterlagen", "CV and supporting documents")}
              </p>
              <p className="mb-3 mt-1 text-xs leading-relaxed text-[#0A1F44]/70">
                {isInterview
                  ? tr("Bitte für die Interviewvorbereitung einen CV und gegebenenfalls weitere relevante Unterlagen auswählen.", "For interview preparation, select a CV and any relevant supporting documents.")
                  : tr(`Lebenslauf, ${terms.referencePlural}, Diplome und Zertifikate können gemeinsam ausgewählt werden.`, "Select your CV, employment references, diplomas and certificates together.")}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                name="files"
                multiple
                accept=".pdf,.doc,.docx"
                className="hidden"
                tabIndex={-1}
                onChange={(event) => {
                  addFiles(Array.from(event.currentTarget.files ?? []));
                  event.currentTarget.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  addFiles(Array.from(event.dataTransfer.files));
                }}
                className="flex w-full flex-col items-center rounded-xl border-2 border-dashed border-[#C9A95A]/60 bg-[#FFFCF5] px-4 py-7 text-center transition hover:border-[#99772B] hover:bg-[#FAF5E7] focus-visible:outline-2 focus-visible:outline-[#0A1F44]"
              >
                <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#C9A95A]/15 text-[#99772B]" aria-hidden="true">
                  <FaUpload size={20} />
                </span>
                <span className="text-sm font-semibold">
                  {tr("Dateien auswählen oder hier ablegen", "Select files or drop them here")}
                </span>
                <span className="mt-2 text-xs text-[#0A1F44]/65">
                  {tr("PDF, DOC oder DOCX · Mehrfachauswahl möglich", "PDF, DOC or DOCX · Multiple files supported")}
                </span>
              </button>

              {invalidFiles.length > 0 && (
                <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-800">
                  {tr("Nicht übernommen – leere Datei oder nicht unterstütztes Format:", "Not added – empty file or unsupported format:")} {invalidFiles.join(", ")}
                </p>
              )}

              {selectedFiles.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-medium text-[#0A1F44]/70" role="status">
                    {selectedFiles.length} {tr(selectedFiles.length === 1 ? "Datei ausgewählt" : "Dateien ausgewählt", selectedFiles.length === 1 ? "file selected" : "files selected")}
                  </p>
                  {selectedFiles.map((file) => (
                    <div key={fileKey(file)} className="flex items-center gap-3 rounded-lg border border-[#0A1F44]/10 bg-[#F8F9FB] p-3">
                      <FaFileAlt className="shrink-0 text-[#99772B]" size={18} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="break-all text-sm font-medium">{file.name}</p>
                        <p className="mt-1 text-xs text-[#0A1F44]/60">{readableFileSize(file.size)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(fileKey(file))}
                        aria-label={tr("Datei entfernen: ", "Remove file: ") + file.name}
                        title={tr("Datei entfernen", "Remove file")}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#0A1F44]/65 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-[#0A1F44]"
                      >
                        <FaTimes size={15} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {options.includes("referenceAnalysis") && (
                <p className="mt-3 text-xs text-[#0A1F44]/70">
                  {tr(`Bitte legen Sie auch die ${terms.referencePlural} bei, die analysiert werden sollen.`, "Please also attach the employment references you would like reviewed.")}
                </p>
              )}
              <p className="mt-3 text-xs text-[#0A1F44]/60">
                {liveCheckout ? tr("Maximal 10 Dateien, 10 MB je Datei, 30 MB insgesamt. Dokumente bleiben im privaten Speicher.", "Maximum 10 files, 10 MB per file, 30 MB total. Documents remain in private storage.") : tr("Lokaler Test: Nur Beispieldateien verwenden. Es werden keine Dateien übertragen.", "Local test: use sample files only. No files are transmitted.")}
              </p>
            </div>

            <div className="mt-6 border-t border-[#0A1F44]/10 pt-5">
              <label className="block text-sm font-semibold">
                <span className="flex items-center gap-2">
                  <FaLinkedin size={17} className="text-[#99772B]" aria-hidden="true" />
                  {tr("LinkedIn-Profil (optional)", "LinkedIn profile (optional)")}
                </span>
                <input type="url" name="linkedinUrl" className={field} placeholder="https://www.linkedin.com/in/..." />
              </label>
              <p className="mt-2 text-xs leading-relaxed text-[#0A1F44]/65">
                {tr("Falls vorhanden, ergänzen Sie den Link zu Ihrem aktuellen Profil. Besonders hilfreich bei der LinkedIn-Optimierung.", "If available, provide a link to your current profile. Especially useful for LinkedIn optimization.")}
              </p>
            </div>

            {isInterview && (
              <label className="mt-5 block text-sm font-semibold">
                {tr("Datum des Bewerbungsgesprächs (optional)", "Interview date (optional)")}
                <input name="interviewDate" type="date" className={field} />
              </label>
            )}

            <label className="mt-5 block text-sm font-semibold">
              {tr("Ihre Ziele, Wünsche und Hinweise (optional)", "Your goals, preferences and notes (optional)")}
              <textarea name="message" rows={4} className={field} placeholder={isInterview
                ? tr("Besondere Herausforderungen, bisheriges Feedback oder Fragen, die Sie gezielt üben möchten ...", "Specific challenges, past feedback or questions you would like to practice ...")
                : tr("Gewünschte Zielposition, Branche, Schwerpunkte oder besondere Anforderungen ...", "Target role, industry, areas of focus or special requirements ...")} />
            </label>
          </div>}
        </div>

        <aside className={panel + " lg:sticky lg:top-6"}>
          <h3 className="mb-5 text-xl font-semibold">{tr("Ihre Bestellung", "Your order")}</h3>

          <fieldset className="mb-5 space-y-3">
            <legend className="mb-2 font-medium">{tr("Zahlungsart", "Payment method")}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="payment" checked={effectivePayment === "stripe"} onChange={() => setPayment("stripe")} className="accent-[#0A1F44]" />
              Stripe Checkout
            </label>
            {market === "CH" && !liveCheckout && (
              <label className="flex items-start gap-2 text-sm">
                <input type="radio" name="payment" checked={effectivePayment === "directTwint"} onChange={() => setPayment("directTwint")} className="mt-1 accent-[#0A1F44]" />
                <span>{tr("Direktes TWINT (manuell, ausserhalb von Stripe)", "Direct TWINT (manual, outside Stripe)")}</span>
              </label>
            )}
          </fieldset>

          <div aria-live="polite">
            {quote ? (
              <>
                <div className="space-y-3 border-y border-[#0A1F44]/10 py-4 text-sm">
                  {quote.lines.map((line) => (
                    <div key={line.key} className="flex justify-between gap-4">
                      <span>{priceLabel(line.key)}{line.quantity > 1 && " × " + line.quantity}</span>
                      <strong className="whitespace-nowrap">{formatMarketPrice(market, line.totalCents)}</strong>
                    </div>
                  ))}
                  {quote.discountCents > 0 && (
                    <div className="flex justify-between gap-4 text-emerald-700">
                      <span>{tr("TWINT-Preisvorteil", "TWINT discount")}</span>
                      <strong>−{formatMarketPrice(market, quote.discountCents)}</strong>
                    </div>
                  )}
                </div>
                <div className="my-5 flex items-center justify-between gap-3">
                  <span className="font-semibold">{tr("Gesamtpreis", "Total price")}</span>
                  <strong className="text-2xl">{formatMarketPrice(market, quote.totalCents)}</strong>
                </div>
              </>
            ) : (
              <p className="mb-4 text-sm text-red-700" role="alert">{tr("Bitte eine gültige Anzahl angeben.", "Please enter a valid quantity.")}</p>
            )}
          </div>

          {(liveCheckout || eu) && (
            <label className="mb-4 flex items-start gap-2 text-sm">
              <input type="checkbox" name="acceptTerms" required={liveCheckout} className="mt-1 accent-[#0A1F44]" />
              <span>{tr("Ich akzeptiere die ", "I accept the ")}<a href={legalHref("/agb")} target="_blank" rel="noreferrer" className="underline">AGB</a>{tr(" und habe die ", " and have read the ")}<a href={legalHref("/datenschutz")} target="_blank" rel="noreferrer" className="underline">{tr("Datenschutzerklärung", "privacy policy")}</a>{tr(" zur Kenntnis genommen.", ".")}{eu && <> {tr("Hinweise zum ", "Information about the ")}<a href={legalHref("/widerrufsrecht")} target="_blank" rel="noreferrer" className="underline">{tr(market === "AT" ? "Rücktrittsrecht" : "Widerrufsrecht", "right of withdrawal")}</a>.</>}</span>
            </label>
          )}
          {eu && (
            <fieldset className="mb-4 space-y-3 rounded-xl border border-[#0A1F44]/15 p-4 text-sm">
              <legend className="px-1 font-semibold">{tr("Vorzeitiger Leistungsbeginn", "Early service start")}</legend>
              <p>{tr("Die Online-Bestellung ist für einen gewünschten Beginn vor Ende der 14-tägigen Frist vorgesehen. Wenn Sie erst danach starten möchten, richten Sie Ihre Anfrage bitte ohne Zahlung an", "Online ordering is intended for a requested start before the end of the 14-day period. If you prefer to start after that period, please contact us without paying at")} <a href="mailto:info@elitecv.ch" className="underline">info@elitecv.ch</a>.</p>
              <label className="flex items-start gap-2"><input type="checkbox" name="earlyServiceStart" className="mt-1 accent-[#0A1F44]" /><span>{tr("Ich verlange ausdrücklich, dass EliteCV vor Ablauf der 14-tägigen Frist mit der Dienstleistung beginnt.", "I expressly request EliteCV to start providing the service before the end of the 14-day period.")}</span></label>
              <label className="flex items-start gap-2"><input type="checkbox" name="acknowledgeRightLoss" className="mt-1 accent-[#0A1F44]" /><span>{tr(market === "AT" ? "Mir ist bekannt, dass mein gesetzliches Rücktrittsrecht bei vollständiger Erbringung der Dienstleistung unter den gesetzlichen Voraussetzungen erlischt." : "Mir ist bekannt, dass mein gesetzliches Widerrufsrecht bei vollständiger Erbringung der Dienstleistung unter den gesetzlichen Voraussetzungen erlischt.", "I understand that my statutory right of withdrawal expires upon full performance of the service if the legal conditions are met.")}</span></label>
              <p className="text-xs text-[#0A1F44]/70">{tr("Die blosse Zahlung oder Bereitstellung eines Generator-Zugangscodes ist kein automatischer Verzicht auf Verbraucherrechte.", "Payment or providing a generator access code alone does not automatically waive consumer rights.")}</p>
            </fieldset>
          )}
          <button type="submit" disabled={!quote || checking || openingSandbox} className="w-full rounded-xl bg-[#0A1F44] px-4 py-3 font-semibold text-white disabled:opacity-50">
            {checking ? tr("Bestellung wird vorbereitet …", "Preparing order …") : liveCheckout ? tr("Weiter zur sicheren Zahlung", "Continue to secure payment") : tr("Testkonfiguration prüfen", "Check test configuration")}
          </button>

          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {notice && verifiedSelection === selectionKey && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
          <p className="mt-3 text-xs text-[#0A1F44]/65">{liveCheckout ? (eu ? tr("Die Zahlung erfolgt sicher über Stripe.", "Payment is processed securely by Stripe.") : tr("Die Zahlung erfolgt über Stripe. Direktes TWINT ist auf Anfrage möglich.", "Payment is processed by Stripe. Direct TWINT is available on request.")) : tr("In der Testvorschau werden nur die Leistungen und fiktive Bestelldaten übertragen. Keine echte Zahlung und keine Dokumente.", "Preview mode sends selected services and fictional order details only. No real payment or documents.")}</p>
          {process.env.NODE_ENV === "development" && verifiedSelection === selectionKey && quote && (
            <div className="mt-5 border-t border-[#0A1F44]/10 pt-4">
              {createdTestOrder?.selection === selectionKey ? (
                <a href={`/admin/dach-preview?order=${encodeURIComponent(createdTestOrder.id)}`}
                  className="block w-full rounded-xl bg-[#0A1F44] px-4 py-3 text-center text-sm font-semibold text-white">
                  {tr("Testauftrag in Administration öffnen", "Open test order in Administration")}
                </a>
              ) : (
                <button type="button" onClick={addToAdministration} disabled={openingSandbox || checking}
                  className="w-full rounded-xl border border-[#0A1F44]/20 bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">
                  {tr("Testauftrag in Administration übernehmen", "Add test order to Administration")}
                </button>
              )}
              <p className="mt-2 text-xs leading-relaxed text-[#0A1F44]/65">
                {tr("Speichert ausschliesslich eine fiktive Bestellreferenz, Leistungspositionen und Preise in diesem Browser. Keine Namen, E-Mails, Unterlagen oder Zahlung.", "Saves only a fictional order reference, service lines and prices in this browser. No names, email addresses, documents or payment.")}
              </p>
            </div>
          )}
          {((eu && !liveCheckout) || (!eu && market !== "CH" && process.env.NODE_ENV === "development")) && effectivePayment === "stripe" && verifiedSelection === selectionKey && quote && (
            <div className="mt-5 border-t border-[#0A1F44]/10 pt-4">
              <button type="button" onClick={openSandbox} disabled={openingSandbox || checking}
                className="w-full rounded-xl border border-[#C9A95A] bg-[#FFFCF5] px-4 py-3 text-sm font-semibold disabled:opacity-50">
                {openingSandbox ? tr("Sandbox wird geöffnet …", "Opening sandbox …") : tr("Optional: Stripe-Testcheckout öffnen", "Optional: open Stripe test checkout")}
              </button>
              <p className="mt-2 text-xs leading-relaxed text-[#0A1F44]/65">
                {tr("Nur mit separatem Testschlüssel aktiv. An Stripe gehen die ausgewählten Leistungen und eine fiktive E-Mail-Adresse, keine Formulardaten. Bitte ausschliesslich Testzahlungsdaten verwenden.", "Requires a separate test key. Stripe receives selected services and a fictional email address, not your form data. Use test payment details only.")}
              </p>
            </div>
          )}
        </aside>
      </form>
    </section>
  );
}
