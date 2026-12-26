import Stripe from "stripe";

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (stripeInstance) return stripeInstance;

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecretKey) {
    throw new Error("STRIPE_SECRET_KEY fehlt.");
  }

  stripeInstance = new Stripe(stripeSecretKey);
  return stripeInstance;
}
export const stripe = new Proxy({} as Stripe, {
  get(_target, property) {
    const client = getStripe();
    const value = Reflect.get(client, property, client);

    return typeof value === "function"
      ? value.bind(client)
      : value;
  },
});