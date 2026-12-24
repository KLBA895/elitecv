import { MARKETS, type Market } from "./markets";
import { MARKET_TERMS } from "./market-content";
import { ORDER_CATALOG_VERSION, quoteOrderSelection, type OrderSelection } from "./order-request";
import { PRODUCTS, PLAN_KEYS, type PlanKey } from "./products";
import type { PriceKey } from "./pricing";
import { ACTION_EVENTS, createTestOrders, type TestOrder } from "./admin-preview";

/** Dedicated local demo data only. Never use this as a production order store. */
export const ADMIN_PREVIEW_STORAGE_KEY = "elitecv:dach-admin-preview:v1";
const MAX_ORDERS = 100;
const INITIAL_SEED = "Fiktiver Auftrag für die Administrationsvorschau.";
const INITIAL_ADDED = "Geprüfte Leistungsauswahl aus der lokalen Angebotsvorschau übernommen.";
const HISTORY_TEXTS = new Set([INITIAL_SEED, INITIAL_ADDED, ...Object.values(ACTION_EVENTS)]);

type PreviewStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function fail(): never {
  throw new Error("Ungültige lokale Testdaten.");
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail();
  return value as Record<string, unknown>;
}

function timestamp(value: unknown): string {
  if (typeof value !== "string" || value.length !== 24 || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString() !== value) fail();
  return value;
}

function productName(market: Market, key: PriceKey) {
  return key === "referenceAnalysis" ? MARKET_TERMS[market].de.referenceAnalysisName : PRODUCTS[key].name.de;
}

/**
 * Rebuild a strict allowlist of demo fields. Labels are regenerated from the
 * catalog, never loaded from free-text inputs. Stored totals are immutable
 * snapshots for the test order; do not recalculate them after a reload.
 */
function cleanOrder(value: unknown): TestOrder {
  const v = record(value);
  const market = v.market;
  if (market !== "CH" && market !== "DE" && market !== "AT") fail();
  if (v.currency !== MARKETS[market].currency || v.catalogVersion !== ORDER_CATALOG_VERSION) fail();
  if (typeof v.id !== "string" || !new RegExp("^TEST-" + market + "-(?:[0-9]{4}|[a-f0-9]{12})$").test(v.id)) fail();
  const seedNumber = /^TEST-(?:CH|DE|AT)-([0-9]{4})$/.exec(v.id)?.[1];
  if (typeof v.plan !== "string" || !(PLAN_KEYS as readonly string[]).includes(v.plan)) fail();
  const plan = v.plan as PlanKey;
  const paymentChannel = v.paymentChannel;
  if (paymentChannel !== "stripe" && (paymentChannel !== "directTwint" || market !== "CH")) fail();
  const paymentStatus = v.paymentStatus;
  if (paymentStatus !== "open" && paymentStatus !== "pending" && paymentStatus !== "paid") fail();
  const workStatus = v.workStatus;
  if (workStatus !== "new" && workStatus !== "in_progress" && workStatus !== "review" && workStatus !== "delivered" && workStatus !== "cancelled") fail();
  if (typeof v.documentsReady !== "boolean") fail();
  if (workStatus !== "new" && workStatus !== "cancelled" && (paymentStatus !== "paid" || !v.documentsReady)) fail();
  if (workStatus === "cancelled" && paymentStatus !== "open") fail();

  if (!Array.isArray(v.lines) || v.lines.length === 0 || v.lines.length > 12) fail();
  const keys = new Set<PriceKey>();
  const lines = v.lines.map((value) => {
    const line = record(value);
    if (typeof line.key !== "string" || !Object.prototype.hasOwnProperty.call(PRODUCTS, line.key)) fail();
    const key = line.key as PriceKey;
    if (keys.has(key)) fail();
    keys.add(key);
    if (typeof line.quantity !== "number" || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 100) fail();
    if (typeof line.totalCents !== "number" || !Number.isSafeInteger(line.totalCents) || line.totalCents <= 0 || line.totalCents > 1_000_000 || line.totalCents % line.quantity !== 0) fail();
    return { key, name: productName(market, key), quantity: line.quantity, totalCents: line.totalCents };
  });
  if (lines[0].key !== plan || lines[0].quantity !== 1 ||
      lines.reduce((sum, line) => sum + line.totalCents, 0) !== v.totalCents ||
      typeof v.totalCents !== "number" || v.totalCents > 1_000_000) fail();

  if (!Array.isArray(v.history) || v.history.length < 1 || v.history.length > 12) fail();
  const history = v.history.map((entry) => {
    const item = record(entry);
    if (typeof item.text !== "string" || !HISTORY_TEXTS.has(item.text)) fail();
    return { time: timestamp(item.time), text: item.text };
  });

  return {
    id: v.id,
    customer: seedNumber ? "Demo-Kunde " + String(Number(seedNumber)).padStart(2, "0") : "Demo-Auftrag (Angebot)",
    createdAt: timestamp(v.createdAt),
    market,
    currency: MARKETS[market].currency,
    plan,
    productName: productName(market, plan),
    catalogVersion: ORDER_CATALOG_VERSION,
    paymentChannel,
    paymentStatus,
    workStatus,
    documentsReady: v.documentsReady,
    totalCents: v.totalCents,
    lines,
    history,
  };
}

function cleanOrders(value: unknown): TestOrder[] {
  if (!Array.isArray(value) || value.length > MAX_ORDERS) fail();
  const orders = value.map(cleanOrder);
  if (new Set(orders.map((order) => order.id)).size !== orders.length) fail();
  return orders;
}

export function readPreviewOrders(storage: PreviewStorage): TestOrder[] {
  const raw = storage.getItem(ADMIN_PREVIEW_STORAGE_KEY);
  if (raw === null) return createTestOrders();
  if (raw.length > 500_000) fail();
  const payload = record(JSON.parse(raw));
  if (payload.version !== 1) fail();
  return cleanOrders(payload.orders);
}

export function writePreviewOrders(storage: PreviewStorage, orders: readonly TestOrder[]): TestOrder[] {
  const clean = cleanOrders(orders);
  // Only persist the explicitly sanitized order fields, never customer input,
  // files, email addresses, payment secrets or a form submission.
  storage.setItem(ADMIN_PREVIEW_STORAGE_KEY, JSON.stringify({ version: 1, orders: clean }));
  return clean;
}

export function resetPreviewOrders(storage: PreviewStorage): TestOrder[] {
  const orders = createTestOrders();
  return writePreviewOrders(storage, orders);
}

/** Called only after the preview quote was verified by the local server. */
export function createPreviewOrder(
  storage: PreviewStorage,
  market: Market,
  selection: OrderSelection,
  confirmedTotalCents: number,
  token: string,
  createdAt = new Date().toISOString()
): TestOrder {
  if (!/^[a-f0-9]{12}$/.test(token)) fail();
  const quote = quoteOrderSelection(market, selection);
  if (quote.totalCents !== confirmedTotalCents || quote.referenceCount > 100 || quote.totalCents > 1_000_000) fail();
  const id = `TEST-${market}-${token}`;
  const orders = readPreviewOrders(storage);
  // Never silently reuse or overwrite another test order.
  if (orders.length >= MAX_ORDERS || orders.some((order) => order.id === id)) fail();
  const generator = quote.plan === "generatorProfessional" || quote.plan === "generatorExecutive";
  const order: TestOrder = {
    id,
    customer: "Demo-Auftrag (Angebot)",
    createdAt,
    market,
    currency: quote.currency,
    plan: quote.plan,
    productName: productName(market, quote.plan),
    catalogVersion: quote.catalogVersion,
    paymentChannel: quote.paymentChannel,
    paymentStatus: "open",
    workStatus: "new",
    documentsReady: generator && quote.addons.length === 0,
    totalCents: quote.totalCents,
    lines: quote.lines.map((line) => ({
      key: line.key,
      name: productName(market, line.key),
      quantity: line.quantity,
      totalCents: line.totalCents,
    })),
    history: [{ time: createdAt, text: INITIAL_ADDED }],
  };
  const next = writePreviewOrders(storage, [order, ...orders]);
  return next[0];
}
