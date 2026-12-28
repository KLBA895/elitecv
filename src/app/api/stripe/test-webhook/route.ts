import type Stripe from "stripe";
import { chPreviewDb, chPreviewOrigin, chPreviewStripe } from "@/lib/ch-preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!chPreviewOrigin(request.headers)) return reply({ error: "Not found" }, 404);
  const secret = process.env.STRIPE_WEBHOOK_SECRET_TEST?.trim();
  if (!secret || !secret.startsWith("whsec_")) return reply({ error: "Test configuration missing" }, 503);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return reply({ error: "Missing signature" }, 400);

  let stripe: Stripe;
  try { stripe = chPreviewStripe(); }
  catch { return reply({ error: "Test configuration missing" }, 503); }
  let event: Stripe.Event;
  try { event = stripe.webhooks.constructEvent(await request.text(), signature, secret); }
  catch { return reply({ error: "Invalid signature" }, 400); }

  if (event.livemode !== false) return reply({ error: "Live event forbidden" }, 400);
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded")
    return reply({ received: true, ignored: true });
  const session = event.data.object as Stripe.Checkout.Session;
  const m = session.metadata ?? {};
  // Ignore unrelated sandbox checkout events without touching the database.
  if (m.elitecv_mode !== "ch-preview") return reply({ received: true, ignored: true });
  if (session.payment_status !== "paid") return reply({ received: true, pending: true });
  const amount = Number(m.total_cents);
  const number = Number(m.order_number);
  if (session.livemode !== false || !session.id.startsWith("cs_test_")
    || session.mode !== "payment" || session.currency !== "chf"
    || m.market !== "CH" || m.currency !== "CHF"
    || !m.order_id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.order_id)
    || session.client_reference_id !== m.order_id || !m.catalog_version
    || !Number.isSafeInteger(amount) || amount <= 0 || amount !== session.amount_total
    || !Number.isSafeInteger(number) || number <= 0)
    return reply({ error: "CH preview payment mismatch" }, 400);

  try {
    const { data, error } = await chPreviewDb().rpc("confirm_ch_preview_payment", {
      p_order_id: m.order_id, p_session_id: session.id, p_event_id: event.id,
      p_event_type: event.type, p_amount_cents: amount, p_currency: "CHF", p_market: "CH",
      p_catalog_version: m.catalog_version, p_order_number: number,
      p_occurred_at: new Date(event.created * 1000).toISOString(),
    });
    if (error || data?.success !== true || data?.paymentStatus !== "paid") {
      console.error("[CH preview payment RPC]", error?.code);
      return reply({ error: "Test payment confirmation failed" }, 500);
    }
    return reply({ received: true, chTest: true, paymentStatus: "paid" });
  } catch {
    return reply({ error: "Test payment confirmation failed" }, 500);
  }
}
