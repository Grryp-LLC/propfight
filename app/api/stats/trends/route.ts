import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Market trends for a county (or the whole dataset):
 *  - yearly median taxable value and median assessed $/sqft
 *  - yearly median AVM estimate for homes that have one
 *  - monthly median sale price / $/sqft from scraped market sales
 */
export async function GET(request: NextRequest) {
  const county = request.nextUrl.searchParams.get("county");

  const countiesResult = await query(
    `SELECT county, COUNT(*)::int AS count
     FROM properties WHERE county IS NOT NULL
     GROUP BY county ORDER BY count DESC`
  );
  const counties = countiesResult.rows.map((r) => ({
    county: r.county as string,
    count: r.count as number,
  }));

  const countyFilter = county ? `AND p.county = $1` : "";
  const params = county ? [county] : [];

  const yearlyResult = await query(
    `SELECT pv.year,
            COUNT(*)::int AS homes,
            PERCENTILE_CONT(0.5) WITHIN GROUP (
              ORDER BY COALESCE(pv.total_taxable, pv.total_appraised)
            ) AS median_taxable,
            PERCENTILE_CONT(0.5) WITHIN GROUP (
              ORDER BY pv.total_appraised / NULLIF(p.improvement_sqft, 0)
            ) AS median_ppsf
     FROM property_values pv
     JOIN properties p ON p.property_id = pv.property_id
     WHERE COALESCE(pv.total_taxable, pv.total_appraised) > 0
       AND p.improvement_sqft > 0
       ${countyFilter}
     GROUP BY pv.year
     ORDER BY pv.year`,
    params
  );

  const yearly = yearlyResult.rows.map((r) => ({
    year: r.year as number,
    homes: r.homes as number,
    medianTaxable: Number(r.median_taxable),
    medianPpsf: Number(r.median_ppsf),
  }));

  // Year-over-year growth of the median taxable value
  const growth = yearly.map((d, i) => ({
    year: d.year,
    pct:
      i > 0 && yearly[i - 1].medianTaxable > 0
        ? ((d.medianTaxable - yearly[i - 1].medianTaxable) /
            yearly[i - 1].medianTaxable) *
          100
        : null,
  }));

  // Monthly sold-market trend (currently Parker-area scrape data; the
  // market_sales table has no county column, so filter via matched zips)
  const salesResult = await query(
    `SELECT to_char(date_trunc('month', ms.sale_date), 'YYYY-MM') AS month,
            COUNT(*)::int AS sales,
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ms.sale_price) AS median_price,
            PERCENTILE_CONT(0.5) WITHIN GROUP (
              ORDER BY ms.sale_price / NULLIF(ms.sqft, 0)
            ) AS median_ppsf
     FROM market_sales ms
     WHERE ms.sale_price > 0 AND ms.sqft > 0
       AND ms.sale_date >= NOW() - INTERVAL '24 months'
       ${
         county
           ? `AND ms.zip IN (SELECT DISTINCT situs_zip FROM properties WHERE county = $1 AND situs_zip IS NOT NULL)`
           : ""
       }
     GROUP BY month
     ORDER BY month`,
    params
  );

  const monthlySales = salesResult.rows.map((r) => ({
    month: r.month as string,
    sales: r.sales as number,
    medianPrice: Number(r.median_price),
    medianPpsf: Number(r.median_ppsf),
  }));

  // Latest variance snapshot for the selected scope
  const varianceResult = await query(
    `WITH latest_values AS (
       SELECT DISTINCT ON (property_id) property_id,
              COALESCE(total_taxable, total_appraised) AS taxable
       FROM property_values ORDER BY property_id, year DESC
     ),
     latest_avm AS (
       SELECT DISTINCT ON (property_id) property_id, estimate
       FROM avm_estimates ORDER BY property_id, estimate_date DESC
     )
     SELECT COUNT(*)::int AS homes,
            AVG((lv.taxable::float - la.estimate::float) / la.estimate::float * 100) AS avg_variance,
            COUNT(*) FILTER (
              WHERE lv.taxable::float > la.estimate::float
            )::int AS over_market
     FROM properties p
     JOIN latest_values lv ON lv.property_id = p.property_id
     JOIN latest_avm la ON la.property_id = p.property_id
     WHERE lv.taxable > 0 AND la.estimate > 0 ${countyFilter}`,
    params
  );
  const v = varianceResult.rows[0];
  const variance =
    v && v.homes > 0
      ? {
          homes: v.homes as number,
          avgVariancePct: Number(v.avg_variance),
          overMarketPct: Math.round((v.over_market / v.homes) * 100),
        }
      : null;

  return NextResponse.json({
    county: county || null,
    counties,
    yearly,
    growth,
    monthlySales,
    variance,
  });
}
