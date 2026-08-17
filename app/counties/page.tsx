"use client";

import { useEffect, useState } from "react";
import { fmtUSDCompact, fmtSignedPct } from "@/lib/format";
import DivergingBars from "@/components/charts/DivergingBars";
import SearchBox from "@/components/SearchBox";

interface CountyStat {
  county: string;
  propertyCount: number;
  avgVariancePct: number;
  medianVariancePct: number;
  avgTaxable: number;
  avgEstimate: number;
  overAssessedCount: number;
}

interface StateStat {
  propertyCount: number;
  avgVariancePct: number;
  overAssessedCount: number;
}

export default function CountiesPage() {
  const [counties, setCounties] = useState<CountyStat[]>([]);
  const [state, setState] = useState<StateStat | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/stats/counties")
      .then((r) => r.json())
      .then((data) => {
        setCounties(data.counties || []);
        setState(data.state || null);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="flex-1">
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-extrabold tracking-tight text-ink">
            Which Texas counties tax furthest from market value?
          </h1>
          <p className="mt-4 text-lg text-body">
            For every county in our dataset, we compare each home&apos;s
            taxable value to its latest market estimate. Positive variance
            means the county is taxing above what the market says homes are
            worth.
          </p>
        </div>

        {loading ? (
          <div className="mt-16 flex justify-center">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : counties.length === 0 ? (
          <div className="mt-12 bg-surface border border-line rounded-2xl p-10 text-center text-muted">
            County statistics will appear once valuation data is loaded.
          </div>
        ) : (
          <>
            {/* Statewide summary */}
            {state && (
              <div className="mt-10 grid sm:grid-cols-3 gap-4">
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-sm text-body">Homes analyzed</p>
                  <p className="mt-1 text-2xl font-extrabold text-ink">
                    {state.propertyCount.toLocaleString()}
                  </p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-sm text-body">Average variance</p>
                  <p
                    className={`mt-1 text-2xl font-extrabold ${
                      state.avgVariancePct > 0 ? "text-bad" : "text-good-text"
                    }`}
                  >
                    {fmtSignedPct(state.avgVariancePct)}
                  </p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-sm text-body">Taxed above market</p>
                  <p className="mt-1 text-2xl font-extrabold text-ink">
                    {state.propertyCount > 0
                      ? `${Math.round((state.overAssessedCount / state.propertyCount) * 100)}%`
                      : "--"}
                  </p>
                </div>
              </div>
            )}

            {/* Chart */}
            <div className="mt-8 bg-surface border border-line rounded-2xl shadow-sm p-6 sm:p-8">
              <h2 className="text-lg font-bold text-ink mb-1">
                Average variance by county
              </h2>
              <p className="text-sm text-body mb-6">
                Taxable value vs. market estimate, averaged across each
                county&apos;s homes in our dataset.
              </p>
              <DivergingBars
                rows={counties.map((c) => ({
                  key: c.county,
                  label: `${c.county} County`,
                  sublabel: `${c.propertyCount.toLocaleString()} homes`,
                  value: c.avgVariancePct,
                  tooltip: [
                    `${c.county} County`,
                    `Median ${fmtSignedPct(c.medianVariancePct)} · ${c.propertyCount.toLocaleString()} homes`,
                    `${Math.round((c.overAssessedCount / c.propertyCount) * 100)}% taxed above market`,
                  ],
                }))}
                format={(v) => fmtSignedPct(v)}
                refLine={
                  state
                    ? {
                        value: state.avgVariancePct,
                        label: `Texas dataset average (${fmtSignedPct(state.avgVariancePct)})`,
                      }
                    : undefined
                }
              />
            </div>

            {/* Table */}
            <div className="mt-8 bg-surface border border-line rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-muted border-b border-line bg-paper">
                      <th className="text-left py-3 px-5 font-medium">County</th>
                      <th className="text-right py-3 px-4 font-medium">Homes</th>
                      <th className="text-right py-3 px-4 font-medium">
                        Avg variance
                      </th>
                      <th className="text-right py-3 px-4 font-medium">
                        Median variance
                      </th>
                      <th className="text-right py-3 px-4 font-medium">
                        Avg taxable
                      </th>
                      <th className="text-right py-3 px-4 font-medium">
                        Avg market est.
                      </th>
                      <th className="text-right py-3 px-4 font-medium">
                        Over market
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {counties.map((c) => (
                      <tr
                        key={c.county}
                        className="border-b border-line-soft last:border-0 hover:bg-paper"
                      >
                        <td className="py-3 px-5 font-semibold text-ink">
                          {c.county}
                        </td>
                        <td className="text-right py-3 px-4 tabular-nums">
                          {c.propertyCount.toLocaleString()}
                        </td>
                        <td
                          className={`text-right py-3 px-4 font-semibold tabular-nums ${
                            c.avgVariancePct > 0 ? "text-bad" : "text-good-text"
                          }`}
                        >
                          {fmtSignedPct(c.avgVariancePct)}
                        </td>
                        <td className="text-right py-3 px-4 tabular-nums">
                          {fmtSignedPct(c.medianVariancePct)}
                        </td>
                        <td className="text-right py-3 px-4 tabular-nums">
                          {fmtUSDCompact(c.avgTaxable)}
                        </td>
                        <td className="text-right py-3 px-4 tabular-nums">
                          {fmtUSDCompact(c.avgEstimate)}
                        </td>
                        <td className="text-right py-3 px-4 tabular-nums">
                          {Math.round(
                            (c.overAssessedCount / c.propertyCount) * 100
                          )}
                          %
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-5 py-3 text-[11px] text-muted border-t border-line-soft">
                Variance = (taxable value − market estimate) ÷ market estimate,
                using each home&apos;s latest county record and most recent
                automated valuation. Only homes with both figures are counted.
              </p>
            </div>
          </>
        )}

        {/* CTA */}
        <div className="mt-12 bg-gradient-to-br from-brand to-brand-deep rounded-2xl px-6 py-10 sm:px-10 text-center shadow-lg">
          <h2 className="text-2xl font-extrabold tracking-tight text-white">
            Where does your home land?
          </h2>
          <p className="mt-2 text-white/80 text-sm">
            Look it up — the variance check is free.
          </p>
          <div className="mt-6 max-w-xl mx-auto">
            <SearchBox size="lg" />
          </div>
        </div>
      </div>
    </main>
  );
}
