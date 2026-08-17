import { NextRequest, NextResponse } from "next/server";
import { formatStreetAddress } from "@/lib/address";
import { query } from "@/lib/db";
import { getCurrentUser, isPro, hasPacketPurchase } from "@/lib/auth";
import { computeVariance, type AvmEstimate } from "@/lib/variance";
import {
  findComparables,
  calculateProtestValue,
  findMarketComparables,
  calculateMarketValueAnalysis,
  type Property,
  type Comparable,
  type MarketSale,
} from "@/lib/protest-analysis";

const FREE_COMP_PREVIEW = 3;

function maskAddress(address: string): string {
  // "1234 Santa Fe Dr" -> "12** Santa Fe Dr"
  return address.replace(/^(\d{1,2})\d*/, (_, keep) => `${keep}**`);
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();

  const propResult = await query(
    `SELECT p.*,
       (SELECT json_agg(row_to_json(v) ORDER BY v.year DESC)
        FROM (SELECT * FROM property_values WHERE property_id = p.property_id ORDER BY year DESC LIMIT 8) v
       ) AS values,
       (SELECT json_agg(row_to_json(s) ORDER BY s.sale_date DESC)
        FROM property_sales s WHERE s.property_id = p.property_id
       ) AS sales,
       (SELECT json_agg(row_to_json(e))
        FROM property_exemptions e WHERE e.property_id = p.property_id
       ) AS exemptions,
       (SELECT json_agg(row_to_json(a) ORDER BY a.estimate_date DESC)
        FROM (SELECT DISTINCT ON (source) source, estimate, estimate_date
              FROM avm_estimates WHERE property_id = p.property_id
              ORDER BY source, estimate_date DESC) a
       ) AS avm
     FROM properties p
     WHERE p.property_id = $1`,
    [id]
  );

  if (propResult.rows.length === 0) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const row = propResult.rows[0];
  const values = row.values || [];
  const latestValue = values[0] || null;

  const property = {
    property_id: row.property_id,
    geo_id: row.geo_id,
    owner_name: row.owner_name,
    situs_address: formatStreetAddress(row.situs_address),
    situs_city: row.situs_city,
    situs_zip: row.situs_zip,
    legal_description: row.legal_description,
    acres: row.acres,
    land_sqft: row.land_sqft,
    improvement_sqft: row.improvement_sqft,
    year_built: row.year_built,
    building_class: row.building_class,
    subdivision: row.subdivision,
    county: row.county || "Parker",
    values,
    sales: row.sales || [],
    exemptions: row.exemptions || [],
  };

  // ---- Entitlements ------------------------------------------------------
  const pro = isPro(user);
  const packetPurchased =
    user && !pro ? await hasPacketPurchase(user.id, id) : pro;
  const fullReport = pro || packetPurchased;

  let saved = false;
  if (user) {
    const savedResult = await query(
      "SELECT 1 FROM saved_properties WHERE user_id = $1 AND property_id = $2",
      [user.id, id]
    );
    saved = savedResult.rows.length > 0;
  }

  const access = {
    loggedIn: Boolean(user),
    isPro: pro,
    packetPurchased,
    fullReport,
  };

  // ---- Market estimate vs. taxable variance ------------------------------
  const taxable = latestValue
    ? Number(latestValue.total_taxable) ||
      Number(latestValue.total_appraised) ||
      0
    : 0;

  const avmEstimates: AvmEstimate[] = (row.avm || []).map(
    (a: { source: string; estimate: string; estimate_date: string }) => ({
      source: a.source,
      estimate: Number(a.estimate),
      estimate_date: a.estimate_date,
    })
  );
  const variance = computeVariance(taxable, avmEstimates);

  // County + statewide benchmarks from properties with both figures.
  let countyBenchmark = null;
  let stateBenchmark = null;
  const benchResult = await query(
    `WITH latest_values AS (
       SELECT DISTINCT ON (property_id)
         property_id, COALESCE(total_taxable, total_appraised) AS taxable
       FROM property_values ORDER BY property_id, year DESC
     ),
     latest_avm AS (
       SELECT DISTINCT ON (property_id) property_id, estimate
       FROM avm_estimates ORDER BY property_id, estimate_date DESC
     ),
     joined AS (
       SELECT p.county,
              (lv.taxable::float - la.estimate::float) / la.estimate::float * 100 AS variance_pct
       FROM properties p
       JOIN latest_values lv ON lv.property_id = p.property_id
       JOIN latest_avm la ON la.property_id = p.property_id
       WHERE lv.taxable > 0 AND la.estimate > 0
     )
     SELECT
       (SELECT AVG(variance_pct) FROM joined WHERE county = $1) AS county_avg,
       (SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY variance_pct)
        FROM joined WHERE county = $1) AS county_median,
       (SELECT COUNT(*)::int FROM joined WHERE county = $1) AS county_count,
       (SELECT COUNT(*) FILTER (WHERE variance_pct > 0)::int
        FROM joined WHERE county = $1) AS county_over,
       (SELECT AVG(variance_pct) FROM joined) AS state_avg,
       (SELECT COUNT(*)::int FROM joined) AS state_count`,
    [property.county]
  );
  const bench = benchResult.rows[0];
  if (bench && bench.county_count > 0) {
    countyBenchmark = {
      county: property.county,
      avgVariancePct: Number(bench.county_avg),
      medianVariancePct: Number(bench.county_median),
      propertyCount: bench.county_count,
      overAssessedCount: bench.county_over,
    };
  }
  if (bench && bench.state_count > 0) {
    stateBenchmark = {
      avgVariancePct: Number(bench.state_avg),
      propertyCount: bench.state_count,
    };
  }

  const valuation = {
    taxable: taxable > 0 ? taxable : null,
    variance,
    estimates: avmEstimates,
    countyBenchmark,
    stateBenchmark,
  };

  if (!latestValue) {
    return NextResponse.json({
      property,
      valuation,
      analysis: null,
      access,
      saved,
    });
  }

  // ---- Comparables / protest analysis ------------------------------------
  const subject: Property = {
    property_id: row.property_id,
    situs_address: formatStreetAddress(row.situs_address),
    situs_city: row.situs_city,
    subdivision: row.subdivision,
    improvement_sqft: row.improvement_sqft || 0,
    year_built: row.year_built,
    building_class: row.building_class,
    total_appraised: Number(latestValue.total_appraised) || 0,
    land_value: Number(latestValue.land_value) || 0,
    improvement_value: Number(latestValue.improvement_value) || 0,
  };

  const compsResult = await query(
    `SELECT p.property_id, p.situs_address, p.situs_city, p.subdivision,
            p.improvement_sqft, p.year_built, p.building_class,
            pv.land_value, pv.improvement_value, pv.total_appraised
     FROM properties p
     JOIN property_values pv ON p.property_id = pv.property_id AND pv.year = $1
     WHERE p.subdivision = $2
       AND p.property_id != $3
       AND p.improvement_sqft > 0
       AND pv.total_appraised > 0
     LIMIT 500`,
    [latestValue.year, row.subdivision, id]
  );

  const allProperties: Property[] = compsResult.rows.map(
    (r: Record<string, unknown>) => ({
      property_id: r.property_id as string,
      situs_address: formatStreetAddress(r.situs_address as string),
      situs_city: r.situs_city as string | null,
      subdivision: r.subdivision as string | null,
      improvement_sqft: r.improvement_sqft as number,
      year_built: r.year_built as number | null,
      building_class: r.building_class as string | null,
      total_appraised: Number(r.total_appraised),
      land_value: Number(r.land_value),
      improvement_value: Number(r.improvement_value),
    })
  );

  const comps = findComparables(subject, allProperties);
  const analysis =
    comps.length > 0 ? calculateProtestValue(subject, comps) : null;

  // Recent market sales for the market value argument
  const salesResult = await query(
    `SELECT id, address, city, zip, sale_price, sale_date, sqft,
            bedrooms, bathrooms, year_built
     FROM market_sales
     WHERE zip = $1
       AND sale_price > 0
       AND sqft > 0
       AND sale_date >= NOW() - INTERVAL '18 months'
     ORDER BY sale_date DESC
     LIMIT 200`,
    [row.situs_zip]
  );

  if (analysis && salesResult.rows.length > 0) {
    const marketSales = salesResult.rows.map((s: Record<string, unknown>) => ({
      id: s.id as number,
      address: s.address as string,
      city: s.city as string,
      zip: s.zip as string,
      sale_price: Number(s.sale_price),
      sale_date: s.sale_date as string,
      sqft: s.sqft as number,
      bedrooms: s.bedrooms as number | null,
      bathrooms: s.bathrooms as number | null,
      year_built: s.year_built as number | null,
    }));
    const marketComps = findMarketComparables(subject, marketSales);
    analysis.marketValue = calculateMarketValueAnalysis(subject, marketComps);
  }

  // ---- Gate the detailed report for non-entitled visitors ----------------
  let gatedAnalysis = analysis;
  if (analysis && !fullReport) {
    const previewComps: Comparable[] = analysis.comparables
      .slice(0, FREE_COMP_PREVIEW)
      .map((c) => ({
        ...c,
        property_id: "",
        situs_address: maskAddress(c.situs_address),
      }));
    const previewSales: MarketSale[] = (
      analysis.marketValue?.recentSales || []
    )
      .slice(0, FREE_COMP_PREVIEW)
      .map((s) => ({ ...s, address: maskAddress(s.address) }));

    gatedAnalysis = {
      ...analysis,
      comparables: previewComps,
      marketValue: analysis.marketValue
        ? { ...analysis.marketValue, recentSales: previewSales }
        : null,
    };
  }

  return NextResponse.json({
    property,
    valuation,
    analysis: gatedAnalysis,
    analysisMeta: analysis
      ? {
          totalComps: analysis.comparables.length,
          totalSales: analysis.marketValue?.recentSales.length ?? 0,
          locked: !fullReport,
        }
      : null,
    access,
    saved,
  });
}
