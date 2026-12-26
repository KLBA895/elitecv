import type { Market } from "./markets";
import type { Json } from "./supabase/database.types";
import { quoteOrderSelection } from "./order-request";
import {
  generateOrderAccessToken,
  hashOrderAccessToken,
} from "./customer-access/order-token";

export interface CustomerInput {
  firstName: string;
  lastName: string;
  email: string;
}

export interface CreatedOrder {
  orderId: string;
  orderNumber: number;
  totalCents: number;
  reused: boolean;
  accessToken: string;
}

function normalizeCustomer(value: unknown): CustomerInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid customer data.");
  }

  const input = value as Record<string, unknown>;

  if (
    Object.keys(input).some(
      key => !["firstName", "lastName", "email"].includes(key)
    )
  ) {
    throw new Error("Invalid customer fields.");
  }

  if (
    typeof input.firstName !== "string" ||
    typeof input.lastName !== "string" ||
    typeof input.email !== "string"
  ) {
    throw new Error("Customer fields required.");
  }

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const email = input.email.trim().toLowerCase();

  if (
    !firstName || firstName.length > 100 ||
    !lastName || lastName.length > 100 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("Invalid customer fields.");
  }

  return { firstName, lastName, email };
}

export async function createServiceOrder(
  market: Market,
  customerInput: unknown,
  selection: unknown,
  idempotencyKey: string
): Promise<CreatedOrder> {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !==
      "http://127.0.0.1:54321"
  ) {
    throw new Error("Local development only.");
  }

  if (
    typeof idempotencyKey !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)
  ) {
    throw new Error("Invalid idempotency key.");
  }

  const customer = normalizeCustomer(customerInput);

  if (!customer.email.endsWith("@elitecv.invalid")) {
    throw new Error("Synthetic test customers only.");
  }

  const quote = quoteOrderSelection(market, selection);

  if (quote.lines.some(line => line.quantity > 2147483647)) {
    throw new Error("Invalid quantity.");
  }

  // Plaintext token exists only in server memory and response.
  const accessToken = generateOrderAccessToken();
  const accessTokenHash = hashOrderAccessToken(accessToken);

  const { supabaseAdmin } = await import("./supabase/admin");

  const { data, error } = await supabaseAdmin.rpc(
    "create_service_order_with_access",
    {
      p_idempotency_key: idempotencyKey,
      p_customer: JSON.parse(JSON.stringify(customer)) as Json,
      p_quote: JSON.parse(JSON.stringify(quote)) as Json,
      p_access_token_hash: accessTokenHash,
    }
  );

  if (error) {
    console.error("[EliteCV order RPC]", {
      code: error.code,
      message: error.message,
    });

    if (error.message === "Idempotency key conflict") {
      throw new Error("Idempotency key conflict");
    }

    throw new Error("Order creation failed.");
  }

  const result =
    data !== null && typeof data === "object" && !Array.isArray(data)
      ? data as Record<string, unknown>
      : null;

  const orderId = result?.orderId;
  const orderNumber = result?.orderNumber;
  const totalCents = result?.totalCents;
  const reused = result?.reused;

  if (
    typeof orderId !== "string" ||
    typeof orderNumber !== "number" ||
    !Number.isSafeInteger(orderNumber) ||
    typeof totalCents !== "number" ||
    totalCents !== quote.totalCents ||
    typeof reused !== "boolean"
  ) {
    throw new Error("Invalid database response.");
  }

  return {
    orderId,
    orderNumber,
    totalCents,
    reused,
    accessToken,
  };
}
