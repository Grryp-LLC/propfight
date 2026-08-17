"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { formatCityState } from "@/lib/address";
import { fmtUSD, fmtPsf, fmtSignedPct } from "@/lib/format";
import { sourceLabel } from "@/lib/variance";
import VarianceBadge from "@/components/VarianceBadge";
import UpsellGate from "@/components/UpsellGate";
import DivergingBars from "@/components/charts/DivergingBars";
import HistoryChart from "@/components/charts/HistoryChart";

interface PropertyValue {
  year: number;
  land_value: string;
  improvement_value: string;
  total_appraised: string;
  market_value: string | null;
  total_taxable: string | null;
}

interface Sale {
  id: number;
  grantor: string | null;
  grantee: string | null;
  sale_date: string | null;
  sale_price: string | null;
  deed_vol: string | null;
  deed_page: string | null;
}

interface PropertyData {
  property_id: string;
  geo_id: string | null;
  owner_name: string | null;
  situs_address: string;
  situs_city: string | null;
  situs_zip: string | null;
  acres: string | null;
  land_sqft: number | null;
  improvement_sqft: number | null;
  year_built: number | null;
  building_class: string | null;
  subdivision: string | null;
  county: string;
  values: PropertyValue[];
  sales: Sale[];
}

interface Variance {
  estimate: number;
  source: string;
  estimateDate: string;
  taxable: number;
  varianceDollars: number;
  variancePct: number;
}

interface Benchmark {
  county?: string;
  avgVariancePct: number;
  medianVariancePct?: number;
  propertyCount: number;
  overAssessedCount?: number;
}

interface Valuation {
  taxable: number | null;
  variance: Variance | null;
  estimates: { source: string; estimate: number; estimate_date: string }[];
  countyBenchmark: Benchmark | null;
  stateBenchmark: Benchmark | null;
}

interface Comparable {
  property_id: string;
  situs_address: string;
  improvement_sqft: number;
  year_built: number | null;
  total_appraised: number;
  assessed_per_sqft: number;
}

interface MarketSaleRow {
  id: number;
  address: string;
  sale_price: number;
  sale_date: string;
  sqft: number;
  price_per_sqft: number;
}

interface Analysis {
  subjectPPSF: number;
  medianCompPPSF: number;
  suggestedValue: number;
  potentialReduction: number;
  estimatedTaxSavings: number;
  isOverappraised: boolean;
  comparables: Comparable[];
  marketValue: {
    medianSalePPSF: number;
    suggestedMarketValue: number;
    potentialReduction: number;
    estimatedTaxSavings: number;
    isOverMarketValue: boolean;
    recentSales: MarketSaleRow[];
  } | null;
}

interface Access {
  loggedIn: boolean;
  isPro: boolean;
  packetPurchased: boolean;
  fullReport: boolean;
}

interface AnalysisMeta {
  totalComps: number;
  totalSales: number;
  locked: boolean;
}

export default function PropertyPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [property, setProperty] = useState<PropertyData | null>(null);
  const [valuation, setValuation] = useState<Valuation | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [meta, setMeta] = useState<AnalysisMeta | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [banner, setBanner] = useState<"success" | "locked" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    if (search.get("checkout") === "success") setBanner("success");
    else if (search.get("packet") === "locked") setBanner("locked");
  }, []);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/property/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Property not found");
        return r.json();
      })
      .then((data) => {
        setProperty(data.property);
        setValuation(data.valuation);
        setAnalysis(data.analysis);
        setMeta(data.analysisMeta);
        setAccess(data.access);
        setSaved(data.saved);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function toggleSave() {
    if (!access?.loggedIn) {
      router.push(`/signup?next=/property/${id}`);
      return;
    }
    setSaveBusy(true);
    setSaveNote("");
    try {
      if (saved) {
        await fetch(`/api/saved?propertyId=${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        setSaved(false);
      } else {
        const res = await fetch("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ propertyId: id }),
        });
        if (res.ok) {
          setSaved(true);
        } else {
          const data = await res.json();
          setSaveNote(data.error || "Could not save this property.");
        }
      }
    } finally {
      setSaveBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-muted text-sm">Building the report…</p>
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="text-center">
          <p className="text-bad mb-4">{error || "Property not found"}</p>
          <Link href="/" className="text-brand underline">
            Back to search
          </Link>
        </div>
      </div>
    );
  }

  const latestValue = property.values?.[0] || null;
  const variance = valuation?.variance || null;
  const county = property.county || "Parker";

  const benchmarkRows = variance
    ? [
        {
          key: "you",
          label: "This home",
          value: variance.variancePct,
          emphasis: true,
          tooltip: [
            "This home",
            `Taxable ${fmtUSD(variance.taxable)} vs. est. ${fmtUSD(variance.estimate)}`,
          ],
        },
        ...(valuation?.countyBenchmark
          ? [
              {
                key: "county",
                label: `${county} County avg`,
                sublabel: `${valuation.countyBenchmark.propertyCount.toLocaleString()} homes`,
                value: valuation.countyBenchmark.avgVariancePct,
                tooltip: [
                  `${county} County average`,
                  `${valuation.countyBenchmark.propertyCount.toLocaleString()} homes with both figures`,
                ],
              },
            ]
          : []),
        ...(valuation?.stateBenchmark
          ? [
              {
                key: "state",
                label: "Texas avg",
                sublabel: `${valuation.stateBenchmark.propertyCount.toLocaleString()} homes in dataset`,
                value: valuation.stateBenchmark.avgVariancePct,
                tooltip: [
                  "Texas average (PropFight dataset)",
                  `${valuation.stateBenchmark.propertyCount.toLocaleString()} homes with both figures`,
                ],
              },
            ]
          : []),
      ]
    : [];

  const historySeries = (property.values || [])
    .slice()
    .reverse()
    .map((v) => ({
      year: v.year,
      value: Number(v.total_taxable) || Number(v.total_appraised) || 0,
    }))
    .filter((d) => d.value > 0);

  return (
    <main className="flex-1">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Banners */}
        {banner === "success" && (
          <div className="mb-6 bg-good-wash border border-good/30 text-good-text rounded-xl px-5 py-4 text-sm font-medium">
            Payment received — your full report and protest packet are
            unlocked. Thank you!
          </div>
        )}
        {banner === "locked" && (
          <div className="mb-6 bg-warn-wash border border-warn/30 text-ink rounded-xl px-5 py-4 text-sm font-medium">
            The protest packet is part of Pro (or a one-time packet purchase).
            Unlock it below.
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                {property.situs_address}
              </h1>
              {variance && <VarianceBadge pct={variance.variancePct} />}
            </div>
            <p className="text-body mt-1">
              {formatCityState(property.situs_city)}
              {property.situs_zip ? ` ${property.situs_zip}` : ""} ·{" "}
              {county} County
            </p>
            <p className="text-xs text-muted mt-1">
              Property ID {property.property_id}
              {property.subdivision ? ` · ${property.subdivision}` : ""}
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-1">
            <button
              onClick={toggleSave}
              disabled={saveBusy}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors disabled:opacity-50 ${
                saved
                  ? "bg-accent-wash border-accent-soft text-brand"
                  : "bg-surface border-line text-ink hover:border-brand"
              }`}
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill={saved ? "#1c5cab" : "none"} aria-hidden>
                <path
                  d="M4 2h8a1 1 0 011 1v11l-5-3-5 3V3a1 1 0 011-1z"
                  stroke="#1c5cab"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
              {saved ? "Tracking" : "Track this home"}
            </button>
            {saveNote && (
              <p className="text-xs text-bad max-w-55 text-right">{saveNote}</p>
            )}
          </div>
        </div>

        {/* Verdict: market vs taxable */}
        <div className="bg-surface border border-line rounded-2xl shadow-sm p-6 sm:p-8 mb-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Market estimate vs. county taxable value
          </h2>

          {variance ? (
            <>
              <div className="mt-5 grid sm:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm text-body">
                    {sourceLabel(variance.source)}
                  </p>
                  <p className="mt-1 text-3xl sm:text-4xl font-extrabold text-ink">
                    {fmtUSD(variance.estimate)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    as of{" "}
                    {new Date(variance.estimateDate).toLocaleDateString(
                      "en-US",
                      { month: "short", year: "numeric" }
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-body">County taxable value</p>
                  <p className="mt-1 text-3xl sm:text-4xl font-extrabold text-ink">
                    {fmtUSD(variance.taxable)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {latestValue?.year} · {county} County Appraisal District
                  </p>
                </div>
                <div>
                  <p className="text-sm text-body">The gap</p>
                  <p
                    className={`mt-1 text-3xl sm:text-4xl font-extrabold ${
                      variance.variancePct > 2
                        ? "text-bad"
                        : variance.variancePct < -2
                          ? "text-good-text"
                          : "text-ink"
                    }`}
                  >
                    {fmtSignedPct(variance.variancePct)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {variance.varianceDollars >= 0 ? "+" : "−"}
                    {fmtUSD(Math.abs(variance.varianceDollars))} vs. market
                    estimate
                  </p>
                </div>
              </div>

              <p className="mt-6 text-sm text-body leading-relaxed max-w-3xl">
                {variance.variancePct > 2 ? (
                  <>
                    The county is taxing this home{" "}
                    <strong className="text-bad">
                      {fmtSignedPct(variance.variancePct)} above
                    </strong>{" "}
                    its market estimate
                    {valuation?.countyBenchmark
                      ? ` — while the average ${county} County home sits at ${fmtSignedPct(valuation.countyBenchmark.avgVariancePct)}`
                      : ""}
                    . That gap is the core of a protest case.
                  </>
                ) : variance.variancePct < -2 ? (
                  <>
                    The county is taxing this home{" "}
                    <strong className="text-good-text">below</strong> its market
                    estimate. Protesting is unlikely to help — and could draw
                    attention to the low assessment.
                  </>
                ) : (
                  <>
                    The taxable value is roughly in line with the market
                    estimate. A protest would need strong comparable evidence
                    to move the number.
                  </>
                )}
              </p>

              {benchmarkRows.length > 1 && (
                <div className="mt-8 pt-6 border-t border-line-soft">
                  <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
                    <h3 className="text-sm font-bold text-ink">
                      How the gap compares
                    </h3>
                    <Link
                      href={`/trends?county=${encodeURIComponent(county)}`}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      {county} County market trends →
                    </Link>
                  </div>
                  <DivergingBars
                    rows={benchmarkRows}
                    format={(v) => fmtSignedPct(v)}
                  />
                  <p className="mt-3 text-[11px] text-muted">
                    Variance = (taxable value − market estimate) ÷ market
                    estimate, using each home&apos;s latest figures in the
                    PropFight dataset.
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="mt-4">
              <p className="text-body">
                No market estimate is on file for this property yet.
                {valuation?.taxable
                  ? ` The county's current taxable value is ${fmtUSD(valuation.taxable)}.`
                  : ""}{" "}
                Estimates refresh on our next data pass — track the home and
                we&apos;ll have it on your dashboard.
              </p>
            </div>
          )}
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            {
              label: "Taxable value",
              value: valuation?.taxable ? fmtUSD(valuation.taxable) : "N/A",
              sub: latestValue ? `${latestValue.year}` : undefined,
            },
            {
              label: "Assessed $/sq ft",
              value:
                latestValue && property.improvement_sqft
                  ? fmtPsf(
                      Number(latestValue.total_appraised) /
                        property.improvement_sqft
                    )
                  : "N/A",
            },
            {
              label: "Living area",
              value: property.improvement_sqft
                ? `${property.improvement_sqft.toLocaleString()} sqft`
                : "N/A",
            },
            {
              label: "Year built",
              value: property.year_built ? String(property.year_built) : "N/A",
            },
          ].map((tile) => (
            <div
              key={tile.label}
              className="bg-surface border border-line rounded-xl p-5"
            >
              <p className="text-sm text-body">{tile.label}</p>
              <p className="mt-1 text-xl sm:text-2xl font-extrabold text-ink">
                {tile.value}
              </p>
              {tile.sub && <p className="text-xs text-muted mt-0.5">{tile.sub}</p>}
            </div>
          ))}
        </div>

        {/* History chart */}
        {historySeries.length > 1 && (
          <div className="bg-surface border border-line rounded-2xl shadow-sm p-6 sm:p-8 mb-6">
            <h2 className="text-lg font-bold text-ink mb-1">
              Taxable value over time
            </h2>
            <p className="text-sm text-body mb-5">
              {variance
                ? "How the county's number has moved against today's market estimate."
                : "How the county's number has moved year over year."}
            </p>
            <HistoryChart
              series={historySeries}
              estimate={
                variance
                  ? {
                      value: variance.estimate,
                      label: sourceLabel(variance.source),
                    }
                  : null
              }
            />
          </div>
        )}

        {/* Value breakdown + details */}
        <div className="grid md:grid-cols-2 gap-6 mb-6">
          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-lg font-bold text-ink mb-4">Value breakdown</h2>
            {latestValue ? (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-body">Land value</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {fmtUSD(Number(latestValue.land_value))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-body">Improvement value</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {fmtUSD(Number(latestValue.improvement_value))}
                  </span>
                </div>
                <div className="border-t border-line pt-3 flex justify-between">
                  <span className="font-bold text-ink">Total appraised</span>
                  <span className="font-extrabold text-ink tabular-nums">
                    {fmtUSD(Number(latestValue.total_appraised))}
                  </span>
                </div>
                {latestValue.total_taxable && (
                  <div className="flex justify-between">
                    <span className="text-body">Taxable (after exemptions)</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {fmtUSD(Number(latestValue.total_taxable))}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted text-sm">No value data available.</p>
            )}
          </div>

          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-lg font-bold text-ink mb-4">Property details</h2>
            <div className="space-y-3 text-sm">
              {[
                ["Subdivision", property.subdivision ?? "N/A"],
                [
                  "Acres",
                  property.acres ? Number(property.acres).toFixed(2) : "N/A",
                ],
                [
                  "Land sq ft",
                  property.land_sqft?.toLocaleString() ?? "N/A",
                ],
                ["Building class", property.building_class ?? "N/A"],
                ["Owner", property.owner_name ?? "N/A"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <span className="text-body">{label}</span>
                  <span className="font-semibold text-ink text-right">
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Protest analysis */}
        {analysis && (
          <>
            <div className="bg-surface border-2 border-accent-soft rounded-2xl shadow-sm p-6 sm:p-8 mb-6">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink">
                    Unequal appraisal analysis
                  </h2>
                  <p className="text-sm text-body mt-1">
                    Texas Tax Code §41.43(b)(3): you can protest if similar
                    homes are assessed lower per square foot.
                  </p>
                </div>
                {access?.fullReport && (
                  <a
                    href={`/api/property/${id}/protest-packet`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:bg-brand-deep transition-colors"
                  >
                    Download protest packet
                  </a>
                )}
              </div>

              <div className="mt-6 grid sm:grid-cols-3 gap-6">
                <div className="text-center bg-paper rounded-xl p-5">
                  <p className="text-sm text-body mb-1">Your assessed $/sqft</p>
                  <p
                    className={`text-3xl font-extrabold ${
                      analysis.isOverappraised ? "text-bad" : "text-ink"
                    }`}
                  >
                    {fmtPsf(analysis.subjectPPSF)}
                  </p>
                </div>
                <div className="text-center bg-paper rounded-xl p-5">
                  <p className="text-sm text-body mb-1">Median comp $/sqft</p>
                  <p className="text-3xl font-extrabold text-ink">
                    {fmtPsf(analysis.medianCompPPSF)}
                  </p>
                </div>
                <div className="text-center bg-paper rounded-xl p-5">
                  <p className="text-sm text-body mb-1">Suggested value</p>
                  <p className="text-3xl font-extrabold text-ink">
                    {fmtUSD(analysis.suggestedValue)}
                  </p>
                </div>
              </div>

              {analysis.isOverappraised && analysis.potentialReduction > 0 ? (
                <div className="mt-6 bg-good-wash border border-good/20 rounded-xl p-6 text-center">
                  <p className="text-sm text-body mb-1">
                    Potential tax savings if reduced
                  </p>
                  <p className="text-4xl font-extrabold text-good-text">
                    {fmtUSD(analysis.estimatedTaxSavings)}
                    <span className="text-lg font-medium text-body">/year</span>
                  </p>
                  <p className="text-xs text-muted mt-2">
                    {fmtUSD(analysis.potentialReduction)} reduction at a ~2.5%
                    effective tax rate
                  </p>
                </div>
              ) : (
                <div className="mt-6 bg-paper rounded-xl p-5 text-center">
                  <p className="text-sm font-semibold text-body">
                    This home appears fairly assessed against its comparable
                    properties.
                  </p>
                </div>
              )}
            </div>

            {/* Comparables */}
            <div className="bg-surface border border-line rounded-2xl shadow-sm p-6 mb-6">
              <h2 className="text-lg font-bold text-ink mb-4">
                Comparable assessments
                {meta && (
                  <span className="ml-2 text-sm font-medium text-muted">
                    {meta.locked
                      ? `showing ${analysis.comparables.length} of ${meta.totalComps}`
                      : `${analysis.comparables.length} comps`}
                  </span>
                )}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="text-left py-2 font-medium">Address</th>
                      <th className="text-right py-2 font-medium">Sq ft</th>
                      <th className="text-right py-2 font-medium">Built</th>
                      <th className="text-right py-2 font-medium">Assessed</th>
                      <th className="text-right py-2 font-medium">$/sqft</th>
                      <th className="text-right py-2 font-medium">vs. yours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.comparables.map((comp, i) => {
                      const diff = comp.assessed_per_sqft - analysis.subjectPPSF;
                      return (
                        <tr
                          key={comp.property_id || i}
                          className="border-b border-line-soft last:border-0 hover:bg-paper"
                        >
                          <td className="py-2.5">
                            {comp.property_id ? (
                              <Link
                                href={`/property/${comp.property_id}`}
                                className="text-brand hover:underline"
                              >
                                {comp.situs_address}
                              </Link>
                            ) : (
                              <span className="text-body">
                                {comp.situs_address}
                              </span>
                            )}
                          </td>
                          <td className="text-right py-2.5 tabular-nums">
                            {comp.improvement_sqft.toLocaleString()}
                          </td>
                          <td className="text-right py-2.5 tabular-nums">
                            {comp.year_built ?? "--"}
                          </td>
                          <td className="text-right py-2.5 tabular-nums">
                            {fmtUSD(comp.total_appraised)}
                          </td>
                          <td className="text-right py-2.5 font-semibold tabular-nums">
                            {fmtPsf(comp.assessed_per_sqft)}
                          </td>
                          <td
                            className={`text-right py-2.5 font-semibold tabular-nums ${
                              diff < 0 ? "text-good-text" : "text-bad"
                            }`}
                          >
                            {diff < 0 ? "" : "+"}
                            {fmtPsf(diff)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {meta?.locked && (
                <div className="mt-5">
                  <UpsellGate
                    loggedIn={Boolean(access?.loggedIn)}
                    propertyId={id}
                    lockedSummary={`all ${meta.totalComps} comps + the protest packet`}
                  />
                </div>
              )}
            </div>

            {/* Market sales */}
            {analysis.marketValue && (
              <div className="bg-surface border border-line rounded-2xl shadow-sm p-6 mb-6">
                <h2 className="text-lg font-bold text-ink mb-1">
                  Recent sales evidence
                </h2>
                <p className="text-sm text-body mb-4">
                  Comparable homes sold nearby in the last 18 months
                  {meta?.locked && meta.totalSales > 0
                    ? ` — showing ${analysis.marketValue.recentSales.length} of ${meta.totalSales}`
                    : ""}
                  .
                </p>

                <div className="grid sm:grid-cols-3 gap-4 mb-5">
                  <div className="bg-paper rounded-xl p-4 text-center">
                    <p className="text-xs text-body mb-1">Median sale $/sqft</p>
                    <p className="text-2xl font-extrabold text-ink">
                      {fmtPsf(analysis.marketValue.medianSalePPSF)}
                    </p>
                  </div>
                  <div className="bg-paper rounded-xl p-4 text-center">
                    <p className="text-xs text-body mb-1">
                      Sale-implied market value
                    </p>
                    <p className="text-2xl font-extrabold text-ink">
                      {fmtUSD(analysis.marketValue.suggestedMarketValue)}
                    </p>
                  </div>
                  <div className="bg-paper rounded-xl p-4 text-center">
                    <p className="text-xs text-body mb-1">
                      Potential yearly savings
                    </p>
                    <p className="text-2xl font-extrabold text-good-text">
                      {analysis.marketValue.isOverMarketValue
                        ? fmtUSD(analysis.marketValue.estimatedTaxSavings)
                        : "$0"}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-muted">
                        <th className="text-left py-2 font-medium">Address</th>
                        <th className="text-right py-2 font-medium">
                          Sale price
                        </th>
                        <th className="text-right py-2 font-medium">Date</th>
                        <th className="text-right py-2 font-medium">Sq ft</th>
                        <th className="text-right py-2 font-medium">$/sqft</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.marketValue.recentSales.map((sale) => (
                        <tr
                          key={sale.id}
                          className="border-b border-line-soft last:border-0 hover:bg-paper"
                        >
                          <td className="py-2.5">{sale.address}</td>
                          <td className="text-right py-2.5 tabular-nums">
                            {fmtUSD(sale.sale_price)}
                          </td>
                          <td className="text-right py-2.5 tabular-nums">
                            {sale.sale_date
                              ? new Date(sale.sale_date).toLocaleDateString()
                              : "--"}
                          </td>
                          <td className="text-right py-2.5 tabular-nums">
                            {sale.sqft?.toLocaleString()}
                          </td>
                          <td className="text-right py-2.5 font-semibold tabular-nums">
                            {fmtPsf(sale.price_per_sqft)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {!analysis && (
          <div className="bg-surface border border-line rounded-xl p-8 text-center mb-6">
            <p className="text-muted">
              Not enough comparable properties found for a protest analysis
              yet. This can happen while data for the area is still loading.
            </p>
          </div>
        )}

        {/* Sale history */}
        {property.sales && property.sales.length > 0 && (
          <div className="bg-surface border border-line rounded-xl p-6">
            <h2 className="text-lg font-bold text-ink mb-4">Sale history</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="text-left py-2 font-medium">Date</th>
                    <th className="text-left py-2 font-medium">Grantor</th>
                    <th className="text-left py-2 font-medium">Grantee</th>
                    <th className="text-right py-2 font-medium">Price</th>
                    <th className="text-right py-2 font-medium">Deed</th>
                  </tr>
                </thead>
                <tbody>
                  {property.sales.map((sale, i) => (
                    <tr
                      key={i}
                      className="border-b border-line-soft last:border-0"
                    >
                      <td className="py-2.5">
                        {sale.sale_date
                          ? new Date(sale.sale_date).toLocaleDateString()
                          : "--"}
                      </td>
                      <td className="py-2.5">{sale.grantor ?? "--"}</td>
                      <td className="py-2.5">{sale.grantee ?? "--"}</td>
                      <td className="text-right py-2.5 tabular-nums">
                        {sale.sale_price
                          ? fmtUSD(Number(sale.sale_price))
                          : "--"}
                      </td>
                      <td className="text-right py-2.5 text-muted">
                        {sale.deed_vol && sale.deed_page
                          ? `Vol ${sale.deed_vol} / Pg ${sale.deed_page}`
                          : "--"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
