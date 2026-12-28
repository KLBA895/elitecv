import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";

// Server-side only. Preview mode never uses the production Stripe client.
export function isChStripePreview(): boolean {
  return process.env.VERCEL_ENV === "preview"
    && process.env.ELITECV_CH_CHECKOUT_MODE === "test";
}

export function chPreviewOrigin(headers: Pick<Headers, "get">): string | null {
  if (!isChStripePreview()) return null;
  const host = headers.get("host")?.toLowerCase();
  if (!host || !/^[a-z0-9.-]+\.vercel\.app$/.test(host)) return null;
  const allowed = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
    .filter(Boolean).map(value => value!.toLowerCase());
  return allowed.includes(host) ? `https://${host}` : null;
}

export function chPreviewDb() {
  if (!isChStripePreview()) throw new Error("CH preview disabled");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key || new URL(url).origin !== "https://ultlqjpjqnwkdqnvbfef.supabase.co")
    throw new Error("CH preview database not configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function chPreviewStripe() {
  if (!isChStripePreview()) throw new Error("CH preview disabled");
  const key = process.env.STRIPE_SECRET_KEY_TEST?.trim();
  if (!key || !/^sk_test_[A-Za-z0-9_]+$/.test(key))
    throw new Error("CH preview Stripe test key not configured");
  return new Stripe(key);
}
