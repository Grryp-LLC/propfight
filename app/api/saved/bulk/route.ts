import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getCurrentUser, isAgent } from "@/lib/auth";
import { formatStreetAddress } from "@/lib/address";

const MAX_ADDRESSES = 100;

/**
 * Agent-tier bulk import: paste up to 100 addresses, we match each against
 * the dataset and track every match.
 */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  if (!isAgent(user)) {
    return NextResponse.json(
      { error: "Bulk import is part of the Agent plan.", upgrade: true },
      { status: 402 }
    );
  }

  let body: { addresses?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const addresses = (body.addresses || [])
    .map((a) => a.trim())
    .filter((a) => a.length >= 3)
    .slice(0, MAX_ADDRESSES);
  if (addresses.length === 0) {
    return NextResponse.json({ error: "No addresses provided" }, { status: 400 });
  }

  const matched: { input: string; property_id: string; address: string }[] = [];
  const unmatched: string[] = [];

  for (const input of addresses) {
    const normalized = input.replace(/,/g, " ").replace(/\s+/g, " ").trim();
    const parts = normalized.split(" ");
    const patterns = new Set([`%${normalized}%`]);
    if (/^\d+[A-Z]?$/i.test(parts[0] || "") && parts.length > 1) {
      const [houseNumber, ...streetParts] = parts;
      patterns.add(`%${streetParts.join(" ")}%${houseNumber}%`);
    }
    const patternList = Array.from(patterns);
    const whereClause = patternList
      .map((_, i) => `situs_address ILIKE $${i + 1}`)
      .join(" OR ");

    const result = await query(
      `SELECT property_id, situs_address FROM properties
       WHERE ${whereClause} ORDER BY situs_address LIMIT 2`,
      patternList
    );

    if (result.rows.length === 0) {
      unmatched.push(input);
      continue;
    }
    const row = result.rows[0];
    await query(
      `INSERT INTO saved_properties (user_id, property_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [user.id, row.property_id]
    );
    matched.push({
      input,
      property_id: row.property_id,
      address: formatStreetAddress(row.situs_address),
    });
  }

  return NextResponse.json({
    matchedCount: matched.length,
    unmatchedCount: unmatched.length,
    matched,
    unmatched,
  });
}
