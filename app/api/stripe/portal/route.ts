import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStripe, stripeEnabled, appUrl } from "@/lib/stripe";

export async function POST() {
  if (!stripeEnabled()) {
    return NextResponse.json(
      { error: "Payments are not configured yet." },
      { status: 503 }
    );
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  if (!user.stripe_customer_id) {
    return NextResponse.json(
      { error: "No billing account found. Subscribe first." },
      { status: 400 }
    );
  }

  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripe_customer_id,
    return_url: `${appUrl()}/account`,
  });
  return NextResponse.json({ url: session.url });
}
