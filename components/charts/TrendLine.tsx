"use client";

import { useState } from "react";

interface Point {
  label: string;
  value: number;
  /** Extra tooltip lines below the value. */
  extra?: string[];
}

interface Props {
  data: Point[];
  format: (v: number) => string;
  /** Compact tick formatter (defaults to format). */
  formatTick?: (v: number) => string;
  color?: string;
  /** Show the area wash under the line. */
  area?: boolean;
}

const W = 640;
const H = 220;
const PAD = { top: 20, right: 56, bottom: 26, left: 56 };

function niceTicks(min: number, max: number): number[] {
  if (max <= min) return [min];
  const rough = (max - min) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1e-9))));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough)!;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let t = start; t <= max + step * 0.01; t += step) ticks.push(t);
  return ticks;
}

/** Single-series line chart: 2px line, ≥8px ringed markers, hover crosshair. */
export default function TrendLine({
  data,
  format,
  formatTick,
  color = "#2a78d6",
  area = true,
}: Props) {
  const [hover, setHover] = useState<number | null>(null);
  if (data.length < 2) return null;

  const values = data.map((d) => d.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin || Math.abs(rawMax) || 1;
  const minV = Math.max(0, rawMin - span * 0.25);
  const maxV = rawMax + span * 0.15;
  const ticks = niceTicks(minV, maxV);
  const lo = Math.min(minV, ticks[0]);
  const hi = Math.max(maxV, ticks[ticks.length - 1]);

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const xFor = (i: number) =>
    PAD.left + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const yFor = (v: number) => PAD.top + plotH - ((v - lo) / (hi - lo)) * plotH;

  const path = data
    .map((d, i) => `${i === 0 ? "M" : "L"} ${xFor(i)} ${yFor(d.value)}`)
    .join(" ");
  const areaPath = `${path} L ${xFor(data.length - 1)} ${PAD.top + plotH} L ${xFor(0)} ${PAD.top + plotH} Z`;

  const tickFmt = formatTick ?? format;
  // Thin x labels so they never collide (~6 max)
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));

  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img">
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={yFor(t)}
              y2={yFor(t)}
              stroke="#e1e0d9"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={yFor(t) + 3.5}
              textAnchor="end"
              fontSize="11"
              fill="#898781"
            >
              {tickFmt(t)}
            </text>
          </g>
        ))}

        {area && <path d={areaPath} fill={color} opacity="0.1" />}
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* crosshair */}
        {hover !== null && (
          <line
            x1={xFor(hover)}
            x2={xFor(hover)}
            y1={PAD.top}
            y2={PAD.top + plotH}
            stroke="#c3c2b7"
            strokeWidth="1"
          />
        )}

        {data.map((d, i) => (
          <g key={d.label}>
            {/* marker with 2px surface ring */}
            <circle
              cx={xFor(i)}
              cy={yFor(d.value)}
              r={hover === i ? 5.5 : 4}
              fill={color}
              stroke="#fcfcfb"
              strokeWidth="2"
            />
            {i % labelEvery === 0 && (
              <text
                x={xFor(i)}
                y={H - 6}
                textAnchor="middle"
                fontSize="11"
                fill="#898781"
              >
                {d.label}
              </text>
            )}
            {/* hover hit column, wider than the mark */}
            <rect
              x={xFor(i) - plotW / (data.length - 1) / 2}
              y={PAD.top}
              width={plotW / (data.length - 1)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          </g>
        ))}

        {/* direct label on the endpoint (compact so it never clips) */}
        <text
          x={xFor(data.length - 1) + 8}
          y={yFor(data[data.length - 1].value) + 4}
          fontSize="11.5"
          fontWeight="700"
          fill="#101f33"
        >
          {tickFmt(data[data.length - 1].value)}
        </text>
      </svg>

      {hovered && hover !== null && (
        <div
          className="absolute z-20 bg-ink text-white text-xs rounded-lg px-3 py-2 shadow-lg pointer-events-none whitespace-nowrap -translate-x-1/2"
          style={{
            left: `${(xFor(hover) / W) * 100}%`,
            top: `${(Math.max(yFor(hovered.value) - 54, 2) / H) * 100}%`,
          }}
        >
          <p className="font-semibold">{hovered.label}</p>
          <p>{format(hovered.value)}</p>
          {hovered.extra?.map((line, i) => (
            <p key={i} className="text-white/70">
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
