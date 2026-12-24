import { MARKETS, type Market, type Currency } from "./markets";
import { MARKET_TERMS } from "./market-content";
import { quoteOrderSelection, type OrderSelection } from "./order-request";
import { PRODUCTS, type PlanKey } from "./products";
import type { PriceKey } from "./pricing";

export type TestPaymentStatus = "open" | "pending" | "paid";
export type TestWorkStatus = "new" | "in_progress" | "review" | "delivered" | "cancelled";
export type TestOrderAction = "confirm_payment" | "confirm_documents" | "start" | "review" | "deliver" | "cancel";

export interface TestOrder {
  id: string;
  customer: string;
  createdAt: string;
  market: Market;
  currency: Currency;
  plan: PlanKey;
  productName: string;
  catalogVersion: string;
  paymentChannel: OrderSelection["paymentChannel"];
  paymentStatus: TestPaymentStatus;
  workStatus: TestWorkStatus;
  documentsReady: boolean;
  totalCents: number;
  lines: { key: PriceKey; name: string; quantity: number; totalCents: number }[];
  history: { time: string; text: string }[];
}

export const PAYMENT_LABELS: Record<TestPaymentStatus, string> = {
  open: "Offen",
  pending: "In Prüfung",
  paid: "Bezahlt",
};

export const WORK_LABELS = {
  cancelled: "Storniert",
  waiting_payment: "Zahlung offen",
  waiting_documents: "Unterlagen fehlen",
  ready: "Bereit",
  in_progress: "In Bearbeitung",
  review: "Qualitätsprüfung",
  delivered: "Abgeschlossen",
} as const;

export type DisplayWorkStatus = keyof typeof WORK_LABELS;

export const ACTION_LABELS: Record<TestOrderAction, string> = {
  confirm_payment: "Testzahlung bestätigen",
  confirm_documents: "Testunterlagen vollständig",
  start: "Bearbeitung starten",
  review: "Zur Qualitätsprüfung",
  deliver: "Testauftrag abschliessen",
  cancel: "Testauftrag stornieren",
};

export const ACTION_EVENTS: Record<TestOrderAction, string> = {
  confirm_payment: "Zahlung simuliert bestätigt. Kein Geldfluss.",
  confirm_documents: "Vollständigkeit der Testunterlagen bestätigt.",
  start: "Bearbeitung im Test gestartet.",
  review: "Auftrag zur Qualitätsprüfung weitergeleitet.",
  deliver: "Testauftrag abgeschlossen. Kein Versand.",
  cancel: "Unbezahlter Testauftrag storniert.",
};

export function getDisplayWorkStatus(order: TestOrder): DisplayWorkStatus {
  if (order.workStatus !== "new") return order.workStatus;
  if (order.paymentStatus !== "paid") return "waiting_payment";
  if (!order.documentsReady) return "waiting_documents";
  return "ready";
}

export function availableTestActions(order: TestOrder): TestOrderAction[] {
  if (order.workStatus === "cancelled" || order.workStatus === "delivered") return [];
  if (order.workStatus === "in_progress") return order.paymentStatus === "paid" ? ["review"] : [];
  if (order.workStatus === "review") return order.paymentStatus === "paid" ? ["deliver"] : [];

  const actions: TestOrderAction[] = [];
  if (order.paymentStatus !== "paid") actions.push("confirm_payment");
  if (!order.documentsReady) actions.push("confirm_documents");
  if (order.paymentStatus === "paid" && order.documentsReady) actions.push("start");
  if (order.paymentStatus === "open") actions.push("cancel");
  return actions;
}

/** Test workflow only. Never changes a Stripe/TWINT payment, database or email. */
export function applyTestAction(
  order: TestOrder,
  action: TestOrderAction,
  now = new Date().toISOString()
): TestOrder {
  if (!availableTestActions(order).includes(action)) return order;
  const next = { ...order };
  switch (action) {
    case "confirm_payment": next.paymentStatus = "paid"; break;
    case "confirm_documents": next.documentsReady = true; break;
    case "start": next.workStatus = "in_progress"; break;
    case "review": next.workStatus = "review"; break;
    case "deliver": next.workStatus = "delivered"; break;
    case "cancel": next.workStatus = "cancelled"; break;
  }
  return { ...next, history: [...order.history, { time: now, text: ACTION_EVENTS[action] }] };
}

type Seed = {
  market: Market;
  selection: Partial<OrderSelection> & { plan: PlanKey };
  payment: TestPaymentStatus;
  work?: TestWorkStatus;
  documentsReady: boolean;
};

const seeds: Seed[] = [
  { market: "CH", selection: { plan: "premium", addons: ["coverLetterBilingual"], paymentChannel: "directTwint" }, payment: "pending", documentsReady: true },
  { market: "DE", selection: { plan: "interviewBundle" }, payment: "paid", work: "in_progress", documentsReady: true },
  { market: "AT", selection: { plan: "professional", addons: ["referenceAnalysis"], referenceCount: 2 }, payment: "paid", documentsReady: false },
  { market: "CH", selection: { plan: "linkedinCheck" }, payment: "open", documentsReady: false },
  { market: "DE", selection: { plan: "generatorExecutive", documentLanguage: "en" }, payment: "paid", documentsReady: true },
  { market: "AT", selection: { plan: "interviewSimulationAnalysis" }, payment: "paid", work: "review", documentsReady: true },
  { market: "CH", selection: { plan: "elite", addons: ["express"] }, payment: "paid", work: "delivered", documentsReady: true },
  { market: "DE", selection: { plan: "basic" }, payment: "open", documentsReady: false },
  { market: "AT", selection: { plan: "linkedin" }, payment: "open", work: "cancelled", documentsReady: false },
];

export function createTestOrders(): TestOrder[] {
  return seeds.map((seed, index) => {
    const createdAt = new Date(Date.UTC(2026, 11, 20 - Math.floor(index / 3), 9 + index, 15)).toISOString();
    const selection: OrderSelection = {
      interfaceLanguage: "de",
      documentLanguage: "de",
      addons: [],
      paymentChannel: "stripe",
      ...seed.selection,
    };
    const quote = quoteOrderSelection(seed.market, selection);
    return {
      id: `TEST-${seed.market}-${String(index + 1).padStart(4, "0")}`,
      customer: `Demo-Kunde ${String(index + 1).padStart(2, "0")}`,
      createdAt,
      market: seed.market,
      currency: MARKETS[seed.market].currency,
      plan: quote.plan,
      productName: PRODUCTS[quote.plan].name.de,
      catalogVersion: quote.catalogVersion,
      paymentChannel: quote.paymentChannel,
      paymentStatus: seed.payment,
      workStatus: seed.work ?? "new",
      documentsReady: seed.documentsReady,
      totalCents: quote.totalCents,
      lines: quote.lines.map((line) => ({
        key: line.key,
        name: line.key === "referenceAnalysis" ? MARKET_TERMS[seed.market].de.referenceAnalysisName : PRODUCTS[line.key].name.de,
        quantity: line.quantity,
        totalCents: line.totalCents,
      })),
      history: [{ time: createdAt, text: "Fiktiver Auftrag für die Administrationsvorschau." }],
    };
  });
}

export function summarizeTestOrders(orders: readonly TestOrder[]) {
  const summary = {
    active: 0,
    waitingPayment: 0,
    ready: 0,
    processing: 0,
    completed: 0,
    paidCents: { CHF: 0, EUR: 0 } as Record<Currency, number>,
    openCents: { CHF: 0, EUR: 0 } as Record<Currency, number>,
  };
  for (const order of orders) {
    if (order.workStatus === "cancelled") continue;
    if (order.workStatus === "delivered") summary.completed++;
    else summary.active++;
    if (order.paymentStatus === "paid") summary.paidCents[order.currency] += order.totalCents;
    else {
      summary.waitingPayment++;
      summary.openCents[order.currency] += order.totalCents;
    }
    if (getDisplayWorkStatus(order) === "ready") summary.ready++;
    if (order.workStatus === "in_progress" || order.workStatus === "review") summary.processing++;
  }
  return summary;
}

export interface TestOrderFilters {
  market: Market | "all";
  work: DisplayWorkStatus | "all";
  search: string;
}

export function filterTestOrders(orders: readonly TestOrder[], filters: TestOrderFilters) {
  const term = filters.search.trim().toLocaleLowerCase("de-CH");
  return orders.filter((order) =>
    (filters.market === "all" || order.market === filters.market) &&
    (filters.work === "all" || getDisplayWorkStatus(order) === filters.work) &&
    (!term || [order.id, order.customer, order.productName, ...order.lines.map((line) => line.name)]
      .some((value) => value.toLocaleLowerCase("de-CH").includes(term)))
  ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function formatTestAmount(currency: Currency, cents: number): string {
  const value = new Intl.NumberFormat("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
  return currency + " " + value;
}
