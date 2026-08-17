import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import {
  emailEnabled,
  sendEmail,
  deadlineEmail,
  newValueEmail,
} from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

interface TrackedRow {
  user_id: number;
  email: string;
  name: string | null;
  property_id: string;
  situs_address: string;
  latest_year: number;
  taxable: number;
  prev_taxable: number | null;
  estimate: number | null;
}

/**
 * Daily alert job (wire to Vercel Cron; authenticated with CRON_SECRET).
 *
 *  - new_value: emails a tracker when the county posts a new tax-year value
 *    for a property they follow (first sighting is stored silently as a
 *    baseline so signups don't get a blast for the current year).
 *  - deadline: during protest season (Mar 25 – May 15), one email per user
 *    per year listing their tracked homes taxed above market estimate.
 *
 * Pass ?dry=1 to compute without sending or logging.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET not configured" },
      { status: 503 }
    );
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dry = request.nextUrl.searchParams.get("dry") === "1";
  if (!emailEnabled() && !dry) {
    return NextResponse.json({ skipped: "RESEND_API_KEY not configured" });
  }

  const result = await query(
    `WITH ranked_values AS (
       SELECT property_id, year,
              COALESCE(total_taxable, total_appraised) AS taxable,
              ROW_NUMBER() OVER (PARTITION BY property_id ORDER BY year DESC) AS rn
       FROM property_values
       WHERE COALESCE(total_taxable, total_appraised) > 0
     ),
     latest_avm AS (
       SELECT DISTINCT ON (property_id) property_id, estimate
       FROM avm_estimates ORDER BY property_id, estimate_date DESC
     )
     SELECT u.id AS user_id, u.email, u.name,
            sp.property_id, p.situs_address,
            v1.year AS latest_year, v1.taxable::float AS taxable,
            v2.taxable::float AS prev_taxable,
            la.estimate::float AS estimate
     FROM saved_properties sp
     JOIN users u ON u.id = sp.user_id
     JOIN properties p ON p.property_id = sp.property_id
     JOIN ranked_values v1 ON v1.property_id = sp.property_id AND v1.rn = 1
     LEFT JOIN ranked_values v2 ON v2.property_id = sp.property_id AND v2.rn = 2
     LEFT JOIN latest_avm la ON la.property_id = sp.property_id`
  );
  const rows = result.rows as TrackedRow[];

  let baselines = 0;
  let valueAlerts = 0;
  let deadlineAlerts = 0;

  // ---- new-value alerts --------------------------------------------------
  for (const row of rows) {
    const key = `value:${row.user_id}:${row.property_id}:${row.latest_year}`;
    const seen = await query(
      "SELECT 1 FROM email_alerts WHERE dedupe_key = $1",
      [key]
    );
    if (seen.rows.length > 0) continue;

    const anyPrior = await query(
      `SELECT 1 FROM email_alerts
       WHERE user_id = $1 AND property_id = $2 AND alert_type IN ('baseline','new_value')
       LIMIT 1`,
      [row.user_id, row.property_id]
    );
    const isBaseline = anyPrior.rows.length === 0;

    if (dry) {
      if (isBaseline) baselines++;
      else valueAlerts++;
      continue;
    }

    if (isBaseline) {
      await query(
        `INSERT INTO email_alerts (user_id, property_id, alert_type, dedupe_key)
         VALUES ($1, $2, 'baseline', $3) ON CONFLICT (dedupe_key) DO NOTHING`,
        [row.user_id, row.property_id, key]
      );
      baselines++;
      continue;
    }

    const variancePct =
      row.estimate && row.estimate > 0
        ? ((row.taxable - row.estimate) / row.estimate) * 100
        : null;
    const message = newValueEmail(row.name, {
      address: row.situs_address,
      propertyId: row.property_id,
      year: row.latest_year,
      taxable: row.taxable,
      previousTaxable: row.prev_taxable,
      variancePct,
    });
    const sent = await sendEmail({ to: row.email, ...message });
    if (sent) {
      await query(
        `INSERT INTO email_alerts (user_id, property_id, alert_type, dedupe_key)
         VALUES ($1, $2, 'new_value', $3) ON CONFLICT (dedupe_key) DO NOTHING`,
        [row.user_id, row.property_id, key]
      );
      valueAlerts++;
    }
  }

  // ---- protest-season deadline alerts ------------------------------------
  const now = new Date();
  const year = now.getUTCFullYear();
  const start = Date.UTC(year, 2, 25); // Mar 25
  const end = Date.UTC(year, 4, 15, 23, 59); // May 15
  const inSeason = now.getTime() >= start && now.getTime() <= end;

  if (inSeason) {
    const byUser = new Map<
      number,
      { email: string; name: string | null; rows: TrackedRow[] }
    >();
    for (const row of rows) {
      const variancePct =
        row.estimate && row.estimate > 0
          ? ((row.taxable - row.estimate) / row.estimate) * 100
          : null;
      if (variancePct === null || variancePct <= 2) continue;
      const entry = byUser.get(row.user_id) || {
        email: row.email,
        name: row.name,
        rows: [],
      };
      entry.rows.push(row);
      byUser.set(row.user_id, entry);
    }

    for (const [userId, entry] of byUser) {
      const key = `deadline:${userId}:${year}`;
      const seen = await query(
        "SELECT 1 FROM email_alerts WHERE dedupe_key = $1",
        [key]
      );
      if (seen.rows.length > 0) continue;

      if (dry) {
        deadlineAlerts++;
        continue;
      }

      const message = deadlineEmail(
        entry.name,
        year,
        entry.rows.map((r) => ({
          address: r.situs_address,
          propertyId: r.property_id,
          variancePct:
            r.estimate && r.estimate > 0
              ? ((r.taxable - r.estimate) / r.estimate) * 100
              : null,
        }))
      );
      const sent = await sendEmail({ to: entry.email, ...message });
      if (sent) {
        await query(
          `INSERT INTO email_alerts (user_id, alert_type, dedupe_key)
           VALUES ($1, 'deadline', $2) ON CONFLICT (dedupe_key) DO NOTHING`,
          [userId, key]
        );
        deadlineAlerts++;
      }
    }
  }

  return NextResponse.json({
    tracked: rows.length,
    baselines,
    valueAlerts,
    deadlineAlerts,
    inSeason,
    dry,
  });
}
