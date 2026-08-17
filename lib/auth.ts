import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

const COOKIE_NAME = "pf_session";
const SESSION_DAYS = 30;

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || "dev-secret-change-me";
  return new TextEncoder().encode(secret);
}

export interface SessionUser {
  id: number;
  email: string;
  name: string | null;
  plan: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
  created_at: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(userId: number): Promise<string> {
  return new SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getSecret());
}

export async function verifySessionToken(
  token: string
): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const id = Number(payload.sub);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export const SESSION_COOKIE = COOKIE_NAME;

/** Reads the session cookie from the current request context. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const userId = await verifySessionToken(token);
  if (!userId) return null;

  const result = await query(
    `SELECT id, email, name, plan, stripe_customer_id, stripe_subscription_id,
            subscription_status, current_period_end, created_at
     FROM users WHERE id = $1`,
    [userId]
  );
  return (result.rows[0] as SessionUser) ?? null;
}

function hasActiveSubscription(user: SessionUser): boolean {
  if (
    user.subscription_status &&
    !["active", "trialing", "past_due"].includes(user.subscription_status)
  ) {
    return false;
  }
  if (user.current_period_end) {
    const graceMs = 3 * 24 * 60 * 60 * 1000;
    if (new Date(user.current_period_end).getTime() + graceMs < Date.now()) {
      return false;
    }
  }
  return true;
}

/** Pro entitlement (Agent includes everything Pro does). */
export function isPro(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.plan !== "pro" && user.plan !== "agent") return false;
  return hasActiveSubscription(user);
}

/** Agent-tier entitlement: bulk import, CSV export. */
export function isAgent(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.plan !== "agent") return false;
  return hasActiveSubscription(user);
}

/** Has this user bought a one-time protest packet for the property? */
export async function hasPacketPurchase(
  userId: number,
  propertyId: string
): Promise<boolean> {
  const result = await query(
    `SELECT 1 FROM purchases
     WHERE user_id = $1 AND property_id = $2 AND product = 'protest_packet'
     LIMIT 1`,
    [userId, propertyId]
  );
  return result.rows.length > 0;
}
