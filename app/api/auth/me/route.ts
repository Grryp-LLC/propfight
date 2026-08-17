import { NextResponse } from "next/server";
import { getCurrentUser, isPro, isAgent } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      plan: user.plan,
      isPro: isPro(user),
      isAgent: isAgent(user),
      subscription_status: user.subscription_status,
      current_period_end: user.current_period_end,
    },
  });
}
