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

export type PlanId =
  | "pro_monthly"
  | "pro_annual"
  | "agent_monthly"
  | "agent_annual";

export interface PlanConfig {
  id: PlanId;
  label: string;
  priceEnv: string;
  interval: "month" | "year";
  tier: "pro" | "agent";
}

export const PLANS: Record<PlanId, PlanConfig> = {
  pro_monthly: {
    id: "pro_monthly",
    label: "PropFight Pro (Monthly)",
    priceEnv: "STRIPE_PRICE_PRO_MONTHLY",
    interval: "month",
    tier: "pro",
  },
  pro_annual: {
    id: "pro_annual",
    label: "PropFight Pro (Annual)",
    priceEnv: "STRIPE_PRICE_PRO_ANNUAL",
    interval: "year",
    tier: "pro",
  },
  agent_monthly: {
    id: "agent_monthly",
    label: "PropFight Agent (Monthly)",
    priceEnv: "STRIPE_PRICE_AGENT_MONTHLY",
    interval: "month",
    tier: "agent",
  },
  agent_annual: {
    id: "agent_annual",
    label: "PropFight Agent (Annual)",
    priceEnv: "STRIPE_PRICE_AGENT_ANNUAL",
    interval: "year",
    tier: "agent",
  },
};

export function priceIdForPlan(plan: PlanId): string | null {
  return process.env[PLANS[plan].priceEnv] || null;
}

/** Maps a Stripe price id back to a plan tier ("pro" | "agent"). */
export function tierForPriceId(priceId: string | null | undefined): "pro" | "agent" {
  if (priceId) {
    for (const plan of Object.values(PLANS)) {
      if (process.env[plan.priceEnv] === priceId) return plan.tier;
    }
  }
  return "pro";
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
