import { fmtSignedPct } from "@/lib/format";

export default function VarianceBadge({
  pct,
  size = "md",
}: {
  pct: number;
  size?: "sm" | "md" | "lg";
}) {
  const over = pct > 2;
  const under = pct < -2;
  const classes =
    size === "lg"
      ? "text-2xl px-4 py-1.5"
      : size === "sm"
        ? "text-xs px-2 py-0.5"
        : "text-sm px-2.5 py-1";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold tabular-nums ${classes} ${
        over
          ? "bg-bad-wash text-bad"
          : under
            ? "bg-good-wash text-good-text"
            : "bg-paper text-body"
      }`}
      title={
        over
          ? "Taxable value is above the market estimate"
          : under
            ? "Taxable value is below the market estimate"
            : "Taxable value is roughly at the market estimate"
      }
    >
      <span aria-hidden>{over ? "▲" : under ? "▼" : "◆"}</span>
      {fmtSignedPct(pct)}
    </span>
  );
}
