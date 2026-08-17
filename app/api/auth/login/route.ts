import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import {
  verifyPassword,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() || "";
  const password = body.password || "";

  const result = await query(
    `SELECT id, email, name, plan, password_hash FROM users WHERE email = $1`,
    [email]
  );
  const row = result.rows[0];

  const valid = row ? await verifyPassword(password, row.password_hash) : false;
  if (!row || !valid) {
    return NextResponse.json(
      { error: "Incorrect email or password." },
      { status: 401 }
    );
  }

  const token = await createSessionToken(row.id);
  const response = NextResponse.json({
    user: { id: row.id, email: row.email, name: row.name, plan: row.plan },
  });
  const { name: cookieName, ...options } = sessionCookieOptions();
  response.cookies.set(cookieName, token, options);
  return response;
}
