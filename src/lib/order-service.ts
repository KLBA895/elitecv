import type { Market } from "./markets";
import { quoteOrderSelection } from "./order-request";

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
}

function normalizeCustomer(value: unknown): CustomerInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid customer data.");
  }

  const input = value as Record<string, unknown>;

  if (Object.keys(input).some(
    key => !["firstName", "lastName", "email"].includes(key)
  )) {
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

  const { supabaseAdmin } = await import("./supabase/admin");

  const { data, error } = await supabaseAdmin.rpc(
    "create_service_order",
    {
      p_idempotency_key: idempotencyKey,
      p_customer: customer,
      p_quote: quote,
    }
  );

  if (error) {
    if (
      process.env.NODE_ENV === "development" &&
      process.env.NEXT_PUBLIC_SUPABASE_URL ===
        "http://127.0.0.1:54321"
    ) {
      console.error("[EliteCV local RPC]", {
        code: error.code,
        message: error.message,
      });
    }
    if (error.message === "Idempotency key conflict") {
      throw new Error("Idempotency key conflict");
    }

    throw new Error("Order creation failed.");
  }

  if (
    !data ||
    typeof data.orderId !== "string" ||
    !Number.isSafeInteger(data.orderNumber) ||
    data.totalCents !== quote.totalCents ||
    typeof data.reused !== "boolean"
  ) {
    throw new Error("Invalid database response.");
  }

  return {
    orderId: data.orderId,
    orderNumber: data.orderNumber,
    totalCents: data.totalCents,
    reused: data.reused,
  };
}