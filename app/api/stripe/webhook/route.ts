import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { query } from "@/lib/db";
import { getStripe, stripeEnabled, tierForPriceId } from "@/lib/stripe";

/**
 * Stripe webhook handler. Configure the endpoint in the Stripe dashboard to
 * send: checkout.session.completed, customer.subscription.created,
 * customer.subscription.updated, customer.subscription.deleted.
 */
export async function POST(request: NextRequest) {
  if (!stripeEnabled()) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET not configured" },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const stripe = getStripe();
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const userId = Number(session.metadata?.user_id) || null;

      if (
        session.mode === "payment" &&
        session.metadata?.product === "protest_packet" &&
        session.metadata?.property_id
      ) {
        await query(
          `INSERT INTO purchases (user_id, property_id, stripe_session_id, product, amount_cents)
           VALUES ($1, $2, $3, 'protest_packet', $4)
           ON CONFLICT (stripe_session_id) DO NOTHING`,
          [
            userId,
            session.metadata.property_id,
            session.id,
            session.amount_total ?? null,
          ]
        );
      }

      if (session.mode === "subscription" && session.subscription && userId) {
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription.id;
        const subscription =
          await stripe.subscriptions.retrieve(subscriptionId);
        await applySubscription(subscription, userId);
      }
      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object;
      await applySubscription(subscription, null);
      break;
    }
  }

  return NextResponse.json({ received: true });
}

async function applySubscription(
  subscription: Stripe.Subscription,
  knownUserId: number | null
) {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  let userId =
    knownUserId ?? (Number(subscription.metadata?.user_id) || null);
  if (!userId) {
    const result = await query(
      "SELECT id FROM users WHERE stripe_customer_id = $1",
      [customerId]
    );
    userId = result.rows[0]?.id ?? null;
  }
  if (!userId) return;

  const status = subscription.status;
  const activeStates = ["active", "trialing", "past_due"];
  const tier = tierForPriceId(subscription.items?.data?.[0]?.price?.id);
  const plan = activeStates.includes(status) ? tier : "free";

  const periodEndUnix = subscription.items?.data?.[0]?.current_period_end;
  const periodEnd = periodEndUnix
    ? new Date(periodEndUnix * 1000).toISOString()
    : null;

  await query(
    `UPDATE users
     SET plan = $1,
         stripe_customer_id = $2,
         stripe_subscription_id = $3,
         subscription_status = $4,
         current_period_end = $5
     WHERE id = $6`,
    [plan, customerId, subscription.id, status, periodEnd, userId]
  );
}
