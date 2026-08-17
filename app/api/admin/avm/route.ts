import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

interface AvmPayload {
  property_id: string;
  source?: string;
  estimate: number;
  estimate_date?: string;
}

/**
 * Bulk upsert AVM estimates (Zillow / Redfin / manual). Called by the
 * scraper with the ADMIN_API_KEY:
 *
 *   POST /api/admin/avm
 *   x-admin-key: <ADMIN_API_KEY>
 *   { "estimates": [{ "property_id": "R000123", "source": "zillow", "estimate": 425000 }] }
 */
export async function POST(request: NextRequest) {
  const adminKey = process.env.ADMIN_API_KEY;
  if (!adminKey) {
    return NextResponse.json(
      { error: "ADMIN_API_KEY not configured" },
      { status: 503 }
    );
  }
  if (request.headers.get("x-admin-key") !== adminKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { estimates?: AvmPayload[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const estimates = body.estimates || [];
  if (estimates.length === 0 || estimates.length > 5000) {
    return NextResponse.json(
      { error: "Provide 1-5000 estimates" },
      { status: 400 }
    );
  }

  let upserted = 0;
  let skipped = 0;
  for (const e of estimates) {
    if (!e.property_id || !e.estimate || e.estimate <= 0) {
      skipped++;
      continue;
    }
    const result = await query(
      `INSERT INTO avm_estimates (property_id, source, estimate, estimate_date)
       SELECT $1, $2, $3, COALESCE($4::date, CURRENT_DATE)
       WHERE EXISTS (SELECT 1 FROM properties WHERE property_id = $1)
       ON CONFLICT (property_id, source, estimate_date)
       DO UPDATE SET estimate = EXCLUDED.estimate`,
      [
        e.property_id,
        e.source || "zillow",
        e.estimate,
        e.estimate_date || null,
      ]
    );
    if (result.rowCount && result.rowCount > 0) upserted++;
    else skipped++;
  }

  return NextResponse.json({ upserted, skipped });
}
