"use client";

import { useState } from "react";
import { fmtUSD, fmtUSDCompact } from "@/lib/format";

interface YearValue {
  year: number;
  value: number;
}

interface Props {
  /** Taxable/appraised value by year, ascending. */
  series: YearValue[];
  /** Current market (AVM) estimate drawn as a reference line. */
  estimate?: { value: number; label: string } | null;
}

const BAR = "#2a78d6"; // series slot 1
const REF = "#eb6834"; // series slot 2

const W = 640;
const H = 240;
const PAD = { top: 24, right: 12, bottom: 28, left: 52 };

/** Column path with a 4px rounded top and square base. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return [
    `M ${x} ${y + h}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + w - r} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + r}`,
    `L ${x + w} ${y + h}`,
    "Z",
  ].join(" ");
}

function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const rough = max / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough)!;
  const ticks: number[] = [];
  for (let t = 0; t <= max + step * 0.01; t += step) ticks.push(t);
  return ticks;
}

export default function HistoryChart({ series, estimate }: Props) {
  const [hover, setHover] = useState<number | null>(null);

  if (series.length === 0) return null;

  const maxValue =
    Math.max(...series.map((d) => d.value), estimate?.value ?? 0) * 1.12;
  const ticks = niceTicks(maxValue);
  const domainMax = Math.max(maxValue, ticks[ticks.length - 1]);

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const yFor = (v: number) => PAD.top + plotH - (v / domainMax) * plotH;

  const band = plotW / series.length;
  const barW = Math.min(24, band * 0.5);

  const hovered = hover !== null ? series[hover] : null;

  return (
    <div>
      {/* legend: two encodings on the plot */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mb-3 text-xs text-body">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: BAR }} />
          County taxable value
        </span>
        {estimate && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-4 h-0.5 rounded-full"
              style={{ backgroundColor: REF }}
            />
            {estimate.label}
          </span>
        )}
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto"
          role="img"
          aria-label="Taxable value by year"
        >
          {/* gridlines + y ticks */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={yFor(t)}
                y2={yFor(t)}
                stroke={t === 0 ? "#c3c2b7" : "#e1e0d9"}
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={yFor(t) + 3.5}
                textAnchor="end"
                fontSize="11"
                fill="#898781"
              >
                {t === 0 ? "0" : fmtUSDCompact(t)}
              </text>
            </g>
          ))}

          {/* columns */}
          {series.map((d, i) => {
            const cx = PAD.left + band * i + band / 2;
            const x = cx - barW / 2;
            const y = yFor(d.value);
            const isLast = i === series.length - 1;
            return (
              <g key={d.year}>
                <path
                  d={columnPath(x, y, barW, PAD.top + plotH - y)}
                  fill={BAR}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
                {/* direct label on the latest column only */}
                {isLast && (
                  <text
                    x={cx}
                    y={y - 7}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="700"
                    fill="#101f33"
                  >
                    {fmtUSDCompact(d.value)}
                  </text>
                )}
                <text
                  x={cx}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#898781"
                >
                  {d.year}
                </text>
                {/* hover hit target, wider than the mark */}
                <rect
                  x={PAD.left + band * i}
                  y={PAD.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                />
              </g>
            );
          })}

          {/* market estimate reference line */}
          {estimate && (
            <g>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={yFor(estimate.value)}
                y2={yFor(estimate.value)}
                stroke={REF}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text
                x={W - PAD.right}
                y={yFor(estimate.value) - 6}
                textAnchor="end"
                fontSize="11"
                fontWeight="600"
                fill="#52514e"
              >
                {fmtUSDCompact(estimate.value)}
              </text>
            </g>
          )}
        </svg>

        {/* tooltip */}
        {hovered && hover !== null && (
          <div
            className="absolute z-20 bg-ink text-white text-xs rounded-lg px-3 py-2 shadow-lg pointer-events-none whitespace-nowrap -translate-x-1/2"
            style={{
              left: `${((PAD.left + band * hover + band / 2) / W) * 100}%`,
              top: `${(Math.max(yFor(hovered.value) - 44, 2) / H) * 100}%`,
            }}
          >
            <p className="font-semibold">{hovered.year}</p>
            <p>{fmtUSD(hovered.value)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
