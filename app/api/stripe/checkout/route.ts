import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import {
  getStripe,
  stripeEnabled,
  priceIdForPlan,
  packetPriceId,
  appUrl,
  type PlanId,
} from "@/lib/stripe";

/**
 * Creates a Stripe Checkout session.
 * Body: { plan: "pro_monthly" | "pro_annual" }  -> subscription checkout
 *   or  { product: "packet", propertyId }       -> one-time packet purchase
 */
export async function POST(request: NextRequest) {
  if (!stripeEnabled()) {
    return NextResponse.json(
      { error: "Payments are not configured yet. Set STRIPE_SECRET_KEY." },
      { status: 503 }
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in first.", login: true },
      { status: 401 }
    );
  }

  let body: { plan?: PlanId; product?: string; propertyId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const stripe = getStripe();

  // Reuse or create the Stripe customer so subscriptions and purchases
  // stay attached to one customer record.
  let customerId = user.stripe_customer_id;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name ?? undefined,
      metadata: { propfight_user_id: String(user.id) },
    });
    customerId = customer.id;
    await query("UPDATE users SET stripe_customer_id = $1 WHERE id = $2", [
      customerId,
      user.id,
    ]);
  }

  if (body.plan) {
    const validPlans: PlanId[] = [
      "pro_monthly",
      "pro_annual",
      "agent_monthly",
      "agent_annual",
    ];
    if (!validPlans.includes(body.plan)) {
      return NextResponse.json({ error: "Unknown plan" }, { status: 400 });
    }
    const priceId = priceIdForPlan(body.plan);
    if (!priceId) {
      return NextResponse.json(
        { error: `Price for ${body.plan} is not configured.` },
        { status: 503 }
      );
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${appUrl()}/dashboard?checkout=success`,
      cancel_url: `${appUrl()}/pricing?checkout=canceled`,
      metadata: { user_id: String(user.id), plan: body.plan },
      subscription_data: {
        metadata: { user_id: String(user.id) },
      },
    });
    return NextResponse.json({ url: session.url });
  }

  if (body.product === "packet") {
    const propertyId = body.propertyId?.trim();
    if (!propertyId) {
      return NextResponse.json(
        { error: "propertyId required" },
        { status: 400 }
      );
    }
    const priceId = packetPriceId();
    if (!priceId) {
      return NextResponse.json(
        { error: "Packet price is not configured." },
        { status: 503 }
      );
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl()}/property/${encodeURIComponent(propertyId)}?checkout=success`,
      cancel_url: `${appUrl()}/property/${encodeURIComponent(propertyId)}?checkout=canceled`,
      metadata: {
        user_id: String(user.id),
        product: "protest_packet",
        property_id: propertyId,
      },
    });
    return NextResponse.json({ url: session.url });
  }

  return NextResponse.json({ error: "Nothing to purchase" }, { status: 400 });
}
