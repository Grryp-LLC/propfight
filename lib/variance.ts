/**
 * Variance between the appraisal district's taxable/appraised figure and a
 * market (AVM) estimate such as a Zillow Zestimate.
 *
 * Positive variance = the county values the home ABOVE the market estimate
 * (the homeowner is likely over-assessed and has a protest opportunity).
 * Negative variance = the county values the home BELOW the market estimate.
 */

export interface AvmEstimate {
  source: string;
  estimate: number;
  estimate_date: string;
}

export interface VarianceResult {
  /** The market estimate used (best available source). */
  estimate: number;
  source: string;
  estimateDate: string;
  /** The appraisal district figure compared against. */
  taxable: number;
  /** taxable - estimate, in dollars. */
  varianceDollars: number;
  /** (taxable - estimate) / estimate * 100 */
  variancePct: number;
}

/** Source preference when a property has several estimates. */
const SOURCE_ORDER = ["zillow", "redfin", "manual"];

export function pickBestEstimate(
  estimates: AvmEstimate[]
): AvmEstimate | null {
  if (!estimates || estimates.length === 0) return null;
  const sorted = [...estimates].sort((a, b) => {
    const orderA = SOURCE_ORDER.indexOf(a.source);
    const orderB = SOURCE_ORDER.indexOf(b.source);
    const rankA = orderA === -1 ? SOURCE_ORDER.length : orderA;
    const rankB = orderB === -1 ? SOURCE_ORDER.length : orderB;
    if (rankA !== rankB) return rankA - rankB;
    return (
      new Date(b.estimate_date).getTime() - new Date(a.estimate_date).getTime()
    );
  });
  return sorted[0];
}

export function computeVariance(
  taxable: number,
  estimates: AvmEstimate[]
): VarianceResult | null {
  const best = pickBestEstimate(estimates);
  if (!best || !taxable || taxable <= 0) return null;
  const estimate = Number(best.estimate);
  if (!estimate || estimate <= 0) return null;

  const varianceDollars = taxable - estimate;
  const variancePct = (varianceDollars / estimate) * 100;

  return {
    estimate,
    source: best.source,
    estimateDate: best.estimate_date,
    taxable,
    varianceDollars,
    variancePct,
  };
}

export function sourceLabel(source: string): string {
  switch (source) {
    case "zillow":
      return "Zillow Estimate";
    case "redfin":
      return "Redfin Estimate";
    case "manual":
      return "Market Estimate";
    default:
      return "Market Estimate";
  }
}
