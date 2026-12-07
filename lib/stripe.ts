import Stripe from "stripe";

const globalForStripe = globalThis as unknown as {
  stripeClient: Stripe | undefined;
};

function isUsableKey(value: string | undefined, expectedPrefix: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("your_") || trimmed.includes("placeholder")) {
    return false;
  }
  return trimmed.startsWith(expectedPrefix);
}

export const isStripeConfigured = (): boolean => {
  return isUsableKey(process.env.STRIPE_SECRET_KEY, "sk_");
};

export const isStripeWebhookConfigured = (): boolean => {
  return isUsableKey(process.env.STRIPE_WEBHOOK_SECRET, "whsec_");
};

export function getStripeClient(): Stripe | null {
  if (!isStripeConfigured()) return null;
  if (!globalForStripe.stripeClient) {
    globalForStripe.stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY as string);
  }
  return globalForStripe.stripeClient;
}
