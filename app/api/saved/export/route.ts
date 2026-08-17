import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getCurrentUser, isAgent } from "@/lib/auth";
import { formatStreetAddress } from "@/lib/address";

/** Agent-tier CSV export of the tracked portfolio with live variance. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  if (!isAgent(user)) {
    return NextResponse.json(
      {
        error: "Portfolio CSV export is part of the Agent plan.",
        upgrade: true,
      },
      { status: 402 }
    );
  }

  const result = await query(
    `SELECT sp.property_id, p.situs_address, p.situs_city, p.situs_zip,
            p.county, p.subdivision, p.improvement_sqft, p.year_built,
            (SELECT pv.year FROM property_values pv WHERE pv.property_id = p.property_id
             ORDER BY pv.year DESC LIMIT 1) AS value_year,
            (SELECT COALESCE(pv.total_taxable, pv.total_appraised) FROM property_values pv
             WHERE pv.property_id = p.property_id ORDER BY pv.year DESC LIMIT 1) AS taxable,
            (SELECT a.estimate FROM avm_estimates a WHERE a.property_id = p.property_id
             ORDER BY a.estimate_date DESC LIMIT 1) AS estimate
     FROM saved_properties sp
     JOIN properties p ON p.property_id = sp.property_id
     WHERE sp.user_id = $1
     ORDER BY p.county, p.situs_address`,
    [user.id]
  );

  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const header = [
    "property_id",
    "address",
    "city",
    "zip",
    "county",
    "subdivision",
    "sqft",
    "year_built",
    "value_year",
    "taxable_value",
    "market_estimate",
    "variance_pct",
  ];
  const lines = [header.join(",")];

  for (const row of result.rows) {
    const taxable = Number(row.taxable) || null;
    const estimate = Number(row.estimate) || null;
    const variance =
      taxable && estimate
        ? (((taxable - estimate) / estimate) * 100).toFixed(2)
        : "";
    lines.push(
      [
        esc(row.property_id),
        esc(formatStreetAddress(row.situs_address)),
        esc(row.situs_city),
        esc(row.situs_zip),
        esc(row.county),
        esc(row.subdivision),
        esc(row.improvement_sqft),
        esc(row.year_built),
        esc(row.value_year),
        esc(taxable ?? ""),
        esc(estimate ?? ""),
        esc(variance),
      ].join(",")
    );
  }

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="propfight-portfolio.csv"`,
    },
  });
}
