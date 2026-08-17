import { NextResponse } from "next/server";
import { query } from "@/lib/db";

// Always computed at request time (the query is cheap and data refreshes
// with each scraper run); never prerendered at build.
export const dynamic = "force-dynamic";

/**
 * Per-county variance between the appraisal district taxable figure and the
 * latest market (AVM) estimate, computed from properties that have both.
 * Also returns the statewide aggregate across every county in the database.
 */
export async function GET() {
  const result = await query(
    `WITH latest_values AS (
       SELECT DISTINCT ON (property_id)
         property_id,
         COALESCE(total_taxable, total_appraised) AS taxable
       FROM property_values
       ORDER BY property_id, year DESC
     ),
     latest_avm AS (
       SELECT DISTINCT ON (property_id)
         property_id, estimate, source
       FROM avm_estimates
       ORDER BY property_id, estimate_date DESC
     ),
     joined AS (
       SELECT p.county,
              lv.taxable::float AS taxable,
              la.estimate::float AS estimate,
              (lv.taxable::float - la.estimate::float) / la.estimate::float * 100 AS variance_pct
       FROM properties p
       JOIN latest_values lv ON lv.property_id = p.property_id
       JOIN latest_avm la ON la.property_id = p.property_id
       WHERE lv.taxable > 0 AND la.estimate > 0 AND p.county IS NOT NULL
     )
     SELECT county,
            COUNT(*)::int AS property_count,
            AVG(variance_pct) AS avg_variance_pct,
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY variance_pct) AS median_variance_pct,
            AVG(taxable) AS avg_taxable,
            AVG(estimate) AS avg_estimate,
            COUNT(*) FILTER (WHERE variance_pct > 0)::int AS over_assessed_count
     FROM joined
     GROUP BY county
     ORDER BY avg_variance_pct DESC`
  );

  const counties = result.rows.map((row) => ({
    county: row.county as string,
    propertyCount: row.property_count as number,
    avgVariancePct: Number(row.avg_variance_pct),
    medianVariancePct: Number(row.median_variance_pct),
    avgTaxable: Number(row.avg_taxable),
    avgEstimate: Number(row.avg_estimate),
    overAssessedCount: row.over_assessed_count as number,
  }));

  const totalCount = counties.reduce((sum, c) => sum + c.propertyCount, 0);
  const state =
    totalCount > 0
      ? {
          propertyCount: totalCount,
          avgVariancePct:
            counties.reduce(
              (sum, c) => sum + c.avgVariancePct * c.propertyCount,
              0
            ) / totalCount,
          overAssessedCount: counties.reduce(
            (sum, c) => sum + c.overAssessedCount,
            0
          ),
        }
      : null;

  return NextResponse.json({ counties, state });
}
