"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fmtUSD,
  fmtUSDCompact,
  fmtPsf,
  fmtSignedPct,
} from "@/lib/format";
import TrendLine from "@/components/charts/TrendLine";
import SearchBox from "@/components/SearchBox";

interface Yearly {
  year: number;
  homes: number;
  medianTaxable: number;
  medianPpsf: number;
}

interface MonthlySale {
  month: string;
  sales: number;
  medianPrice: number;
  medianPpsf: number;
}

interface TrendsData {
  county: string | null;
  counties: { county: string; count: number }[];
  yearly: Yearly[];
  growth: { year: number; pct: number | null }[];
  monthlySales: MonthlySale[];
  variance: {
    homes: number;
    avgVariancePct: number;
    overMarketPct: number;
  } | null;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}

export default function TrendsPage() {
  const [county, setCounty] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("county") || "";
  });
  const [data, setData] = useState<TrendsData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback((c: string) => {
    setLoading(true);
    fetch(`/api/stats/trends${c ? `?county=${encodeURIComponent(c)}` : ""}`)
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(county);
  }, [county, load]);

  const yearly = data?.yearly || [];
  const latest = yearly[yearly.length - 1] || null;
  const first = yearly[0] || null;
  const totalGrowthPct =
    latest && first && first.medianTaxable > 0
      ? ((latest.medianTaxable - first.medianTaxable) / first.medianTaxable) *
        100
      : null;
  const lastGrowth = data?.growth?.filter((g) => g.pct !== null).slice(-1)[0];

  const scopeLabel = county ? `${county} County` : "All counties";

  return (
    <main className="flex-1">
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-extrabold tracking-tight text-ink">
              Market analysis & trends
            </h1>
            <p className="mt-3 text-lg text-body">
              How taxable values, assessed $/sqft, and actual sale prices are
              moving — county by county.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
              County
            </label>
            <select
              value={county}
              onChange={(e) => setCounty(e.target.value)}
              className="px-4 py-2.5 rounded-lg border border-line bg-surface text-ink text-sm font-medium focus:outline-none focus:ring-2 focus:ring-accent min-w-44"
            >
              <option value="">All counties</option>
              {(data?.counties || []).map((c) => (
                <option key={c.county} value={c.county}>
                  {c.county} ({c.count.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && !data ? (
          <div className="mt-16 flex justify-center">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* KPI row */}
            <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-surface border border-line rounded-xl p-5">
                <p className="text-sm text-body">Median taxable value</p>
                <p className="mt-1 text-2xl font-extrabold text-ink">
                  {latest ? fmtUSDCompact(latest.medianTaxable) : "--"}
                </p>
                <p className="text-xs text-muted mt-0.5">
                  {latest ? `${latest.year} · ${scopeLabel}` : scopeLabel}
                </p>
              </div>
              <div className="bg-surface border border-line rounded-xl p-5">
                <p className="text-sm text-body">Median assessed $/sqft</p>
                <p className="mt-1 text-2xl font-extrabold text-ink">
                  {latest ? fmtPsf(latest.medianPpsf) : "--"}
                </p>
                <p className="text-xs text-muted mt-0.5">
                  {latest ? String(latest.year) : ""}
                </p>
              </div>
              <div className="bg-surface border border-line rounded-xl p-5">
                <p className="text-sm text-body">Assessment growth (YoY)</p>
                <p
                  className={`mt-1 text-2xl font-extrabold ${
                    (lastGrowth?.pct ?? 0) > 0 ? "text-bad" : "text-good-text"
                  }`}
                >
                  {lastGrowth?.pct != null
                    ? fmtSignedPct(lastGrowth.pct)
                    : "--"}
                </p>
                <p className="text-xs text-muted mt-0.5">
                  {totalGrowthPct != null && first && latest
                    ? `${fmtSignedPct(totalGrowthPct, 0)} since ${first.year}`
                    : ""}
                </p>
              </div>
              <div className="bg-surface border border-line rounded-xl p-5">
                <p className="text-sm text-body">Taxed above market</p>
                <p className="mt-1 text-2xl font-extrabold text-ink">
                  {data?.variance ? `${data.variance.overMarketPct}%` : "--"}
                </p>
                <p className="text-xs text-muted mt-0.5">
                  {data?.variance
                    ? `avg variance ${fmtSignedPct(data.variance.avgVariancePct)}`
                    : "needs market estimates"}
                </p>
              </div>
            </div>

            {/* Median taxable value trend */}
            {yearly.length > 1 && (
              <div className="mt-8 bg-surface border border-line rounded-2xl shadow-sm p-6 sm:p-8">
                <h2 className="text-lg font-bold text-ink mb-1">
                  Median taxable value by year
                </h2>
                <p className="text-sm text-body mb-5">
                  {scopeLabel} · what the appraisal district taxes a typical
                  home on.
                </p>
                <TrendLine
                  data={yearly.map((d, i) => ({
                    label: String(d.year),
                    value: d.medianTaxable,
                    extra: [
                      `${d.homes.toLocaleString()} homes`,
                      ...(data?.growth[i]?.pct != null
                        ? [`${fmtSignedPct(data.growth[i].pct!)} vs. prior year`]
                        : []),
                    ],
                  }))}
                  format={fmtUSD}
                  formatTick={fmtUSDCompact}
                />
              </div>
            )}

            {/* Median assessed $/sqft trend */}
            {yearly.length > 1 && (
              <div className="mt-6 bg-surface border border-line rounded-2xl shadow-sm p-6 sm:p-8">
                <h2 className="text-lg font-bold text-ink mb-1">
                  Median assessed $/sqft by year
                </h2>
                <p className="text-sm text-body mb-5">
                  {scopeLabel} · normalized for home size — the number that
                  matters in an unequal-appraisal protest.
                </p>
                <TrendLine
                  data={yearly.map((d) => ({
                    label: String(d.year),
                    value: d.medianPpsf,
                    extra: [`${d.homes.toLocaleString()} homes`],
                  }))}
                  format={fmtPsf}
                  formatTick={(v) => `$${Math.round(v)}`}
                />
              </div>
            )}

            {/* Sold market trend */}
            {(data?.monthlySales?.length ?? 0) > 2 && (
              <div className="mt-6 bg-surface border border-line rounded-2xl shadow-sm p-6 sm:p-8">
                <h2 className="text-lg font-bold text-ink mb-1">
                  What homes actually sold for
                </h2>
                <p className="text-sm text-body mb-5">
                  Median sale price by month from recently sold comparable
                  listings{county ? ` in ${county} County zips` : ""} (last 24
                  months).
                </p>
                <TrendLine
                  data={data!.monthlySales.map((m) => ({
                    label: monthLabel(m.month),
                    value: m.medianPrice,
                    extra: [
                      `${m.sales} sales`,
                      `median ${fmtPsf(m.medianPpsf)}/sqft`,
                    ],
                  }))}
                  format={fmtUSD}
                  formatTick={fmtUSDCompact}
                  color="#eb6834"
                />
              </div>
            )}

            {(data?.monthlySales?.length ?? 0) <= 2 && (
              <div className="mt-6 bg-paper border border-line rounded-2xl p-6 text-sm text-muted">
                Sold-market trend needs recent sales data for this county —
                it appears automatically once the sales scraper has coverage
                here.
              </div>
            )}

            <p className="mt-6 text-[11px] text-muted">
              Medians are computed from the PropFight dataset (homes on record
              with the relevant figures) and refresh as new county and market
              data loads. Not an appraisal or a price index.
            </p>
          </>
        )}

        {/* CTA */}
        <div className="mt-12 bg-gradient-to-br from-brand to-brand-deep rounded-2xl px-6 py-10 sm:px-10 text-center shadow-lg">
          <h2 className="text-2xl font-extrabold tracking-tight text-white">
            See how your home compares to the trend
          </h2>
          <div className="mt-6 max-w-xl mx-auto">
            <SearchBox size="lg" />
          </div>
        </div>
      </div>
    </main>
  );
}
