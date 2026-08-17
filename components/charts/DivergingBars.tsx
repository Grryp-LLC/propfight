"use client";

import { useState } from "react";

export interface DivergingRow {
  key: string;
  label: string;
  sublabel?: string;
  /** Percent value; positive = taxed above market (red), negative = below (blue). */
  value: number;
  emphasis?: boolean;
  tooltip?: string[];
}

interface Props {
  rows: DivergingRow[];
  /** Formats the value label at the bar tip. */
  format: (value: number) => string;
  /** Optional vertical reference line, e.g. the state average. */
  refLine?: { value: number; label: string };
  /** Hide the over/under legend (when a parent renders its own). */
  hideLegend?: boolean;
}

const OVER = "#e34948"; // diverging warm pole: taxed above market
const UNDER = "#2a78d6"; // diverging cool pole: taxed below market

/**
 * Horizontal diverging bar list around a zero baseline. Rendered with divs
 * (not SVG) so text stays crisp and the layout is responsive for free.
 */
export default function DivergingBars({
  rows,
  format,
  refLine,
  hideLegend,
}: Props) {
  const [hovered, setHovered] = useState<string | null>(null);

  const maxAbs = Math.max(
    1,
    ...rows.map((r) => Math.abs(r.value)),
    refLine ? Math.abs(refLine.value) : 0
  );
  const domain = maxAbs * 1.25; // headroom for tip labels

  // Position (as % of track width) for a value in [-domain, +domain]
  const pos = (v: number) => 50 + (v / domain) * 50;

  return (
    <div>
      {!hideLegend && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mb-4 text-xs text-body">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: OVER }}
            />
            Taxed above market estimate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: UNDER }}
            />
            Taxed below market estimate
          </span>
        </div>
      )}

      <div className="space-y-1">
        {rows.map((row) => {
          const over = row.value >= 0;
          const start = pos(Math.min(0, row.value));
          const width = Math.abs(pos(row.value) - pos(0));
          const isHovered = hovered === row.key;
          return (
            <div
              key={row.key}
              className={`group flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors ${
                isHovered ? "bg-paper" : ""
              }`}
              onMouseEnter={() => setHovered(row.key)}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="w-32 sm:w-44 shrink-0 text-right">
                <p
                  className={`text-sm leading-tight truncate ${
                    row.emphasis ? "font-bold text-ink" : "text-body"
                  }`}
                  title={row.label}
                >
                  {row.label}
                </p>
                {row.sublabel && (
                  <p className="text-[11px] text-muted leading-tight truncate">
                    {row.sublabel}
                  </p>
                )}
              </div>

              <div className="relative flex-1 h-7">
                {/* zero baseline */}
                <div
                  className="absolute top-0 bottom-0 w-px bg-line"
                  style={{ left: "50%" }}
                />
                {refLine && (
                  <div
                    className="absolute top-0 bottom-0 w-px bg-muted"
                    style={{ left: `${pos(refLine.value)}%` }}
                  />
                )}
                {/* bar: square at baseline, 4px rounded at the data end */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 h-5"
                  style={{
                    left: `${start}%`,
                    width: `${Math.max(width, 0.4)}%`,
                    backgroundColor: over ? OVER : UNDER,
                    borderRadius: over ? "0 4px 4px 0" : "4px 0 0 4px",
                  }}
                />
                {/* value label at the bar tip */}
                <span
                  className="absolute top-1/2 -translate-y-1/2 text-xs font-semibold text-ink whitespace-nowrap"
                  style={
                    over
                      ? { left: `calc(${pos(row.value)}% + 6px)` }
                      : { right: `calc(${100 - pos(row.value)}% + 6px)` }
                  }
                >
                  {format(row.value)}
                </span>

                {/* tooltip */}
                {isHovered && row.tooltip && row.tooltip.length > 0 && (
                  <div
                    className="absolute z-20 bottom-full mb-1.5 -translate-x-1/2 bg-ink text-white text-xs rounded-lg px-3 py-2 shadow-lg pointer-events-none whitespace-nowrap"
                    style={{ left: `${pos(row.value / 2)}%` }}
                  >
                    {row.tooltip.map((line, i) => (
                      <p key={i} className={i === 0 ? "font-semibold" : ""}>
                        {line}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {refLine && (
        <p className="mt-3 text-[11px] text-muted flex items-center gap-1.5 pl-2">
          <span className="inline-block w-3 h-px bg-muted align-middle" />
          {refLine.label}
        </p>
      )}
    </div>
  );
}
