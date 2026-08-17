import Stripe from "stripe";

let client: Stripe | null = null;

export function stripeEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getStripe(): Stripe {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error("STRIPE_SECRET_KEY is not configured");
    }
    client = new Stripe(key);
  }
  return client;
}

export type PlanId = "pro_monthly" | "pro_annual";

export interface PlanConfig {
  id: PlanId;
  label: string;
  priceEnv: string;
  interval: "month" | "year";
}

export const PLANS: Record<PlanId, PlanConfig> = {
  pro_monthly: {
    id: "pro_monthly",
    label: "PropFight Pro (Monthly)",
    priceEnv: "STRIPE_PRICE_PRO_MONTHLY",
    interval: "month",
  },
  pro_annual: {
    id: "pro_annual",
    label: "PropFight Pro (Annual)",
    priceEnv: "STRIPE_PRICE_PRO_ANNUAL",
    interval: "year",
  },
};

export function priceIdForPlan(plan: PlanId): string | null {
  return process.env[PLANS[plan].priceEnv] || null;
}

export function packetPriceId(): string | null {
  return process.env.STRIPE_PRICE_PACKET || null;
}

export function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}
