import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getCurrentUser, isPro } from "@/lib/auth";
import { formatStreetAddress } from "@/lib/address";

const FREE_SAVE_LIMIT = 1;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }

  const result = await query(
    `SELECT sp.property_id, sp.created_at,
            p.situs_address, p.situs_city, p.situs_zip, p.county,
            p.improvement_sqft, p.year_built,
            (SELECT pv.total_taxable FROM property_values pv
             WHERE pv.property_id = p.property_id
             ORDER BY pv.year DESC LIMIT 1) AS total_taxable,
            (SELECT pv.total_appraised FROM property_values pv
             WHERE pv.property_id = p.property_id
             ORDER BY pv.year DESC LIMIT 1) AS total_appraised,
            (SELECT a.estimate FROM avm_estimates a
             WHERE a.property_id = p.property_id
             ORDER BY a.estimate_date DESC LIMIT 1) AS avm_estimate
     FROM saved_properties sp
     JOIN properties p ON p.property_id = sp.property_id
     WHERE sp.user_id = $1
     ORDER BY sp.created_at DESC`,
    [user.id]
  );

  const saved = result.rows.map((row) => {
    const taxable =
      Number(row.total_taxable) || Number(row.total_appraised) || null;
    const estimate = Number(row.avm_estimate) || null;
    const variancePct =
      taxable && estimate ? ((taxable - estimate) / estimate) * 100 : null;
    return {
      property_id: row.property_id,
      situs_address: formatStreetAddress(row.situs_address),
      situs_city: row.situs_city,
      situs_zip: row.situs_zip,
      county: row.county,
      improvement_sqft: row.improvement_sqft,
      year_built: row.year_built,
      taxable,
      estimate,
      variancePct,
      created_at: row.created_at,
    };
  });

  return NextResponse.json({ saved });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }

  let body: { propertyId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const propertyId = body.propertyId?.trim();
  if (!propertyId) {
    return NextResponse.json({ error: "propertyId required" }, { status: 400 });
  }

  if (!isPro(user)) {
    const countResult = await query(
      `SELECT COUNT(*)::int AS count FROM saved_properties WHERE user_id = $1`,
      [user.id]
    );
    if (countResult.rows[0].count >= FREE_SAVE_LIMIT) {
      return NextResponse.json(
        {
          error: `Free accounts can track ${FREE_SAVE_LIMIT} property. Upgrade to Pro to track unlimited properties.`,
          upgrade: true,
        },
        { status: 402 }
      );
    }
  }

  const exists = await query(
    "SELECT 1 FROM properties WHERE property_id = $1",
    [propertyId]
  );
  if (exists.rows.length === 0) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  await query(
    `INSERT INTO saved_properties (user_id, property_id)
     VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [user.id, propertyId]
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  if (!propertyId) {
    return NextResponse.json({ error: "propertyId required" }, { status: 400 });
  }
  await query(
    "DELETE FROM saved_properties WHERE user_id = $1 AND property_id = $2",
    [user.id, propertyId]
  );
  return NextResponse.json({ ok: true });
}
