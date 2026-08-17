import Link from "next/link";

export const metadata = {
  title: "How It Works",
  description:
    "How PropFight compares market estimates to appraisal district taxable values, and how to protest your property tax appraisal in Texas.",
};

export default function AboutPage() {
  return (
    <main className="flex-1">
      <article className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-4xl font-extrabold tracking-tight text-ink">
          How PropFight works
        </h1>

        <div className="mt-8 space-y-6 text-body text-lg leading-relaxed">
          <p>
            Two numbers define what you pay in property taxes: what the market
            thinks your home is worth, and what your county appraisal district
            says it&apos;s worth. When the county&apos;s number runs ahead of
            the market&apos;s, you pay taxes on value that isn&apos;t there.
            PropFight exists to make that gap visible — and actionable.
          </p>

          <h2 className="text-2xl font-bold text-ink pt-4">
            The variance check
          </h2>
          <p>
            For every property we cover, we pull the appraisal district&apos;s
            latest taxable value from public county records and pair it with a
            current automated market valuation (the same kind of estimate you
            see on Zillow or Redfin). The difference, expressed as a percent of
            the market estimate, is your <strong>variance</strong>:
          </p>
          <div className="bg-surface border border-line rounded-xl p-6 text-center text-ink font-semibold">
            variance = (taxable value − market estimate) ÷ market estimate
          </div>
          <p>
            A variance of <span className="text-bad font-semibold">+9%</span>{" "}
            means the county taxes your home as if it were worth 9% more than
            the market says. We then benchmark your gap against the average for
            your county and for every county in our dataset, so you know
            whether your number is normal or an outlier worth fighting.
          </p>

          <h2 className="text-2xl font-bold text-ink pt-4" id="protest">
            Your right to protest
          </h2>
          <p>
            Every Texas property owner has the right to protest their appraisal
            each year — for free, without a lawyer. The deadline is generally{" "}
            <strong>May 15</strong> (or 30 days after your appraisal notice is
            delivered, whichever is later). You file with your county appraisal
            district, then make your case informally with an appraiser or
            formally before the Appraisal Review Board (ARB).
          </p>
          <p>Two arguments consistently work:</p>
          <ul className="list-disc pl-6 space-y-3">
            <li>
              <strong className="text-ink">
                Unequal appraisal (Tax Code §41.43(b)(3)).
              </strong>{" "}
              If comparable homes are assessed at a lower value per square foot
              than yours, you&apos;re entitled to a reduction to the median of
              the comparables — even if your value matches the market.
              This is the strongest and most overlooked argument.
            </li>
            <li>
              <strong className="text-ink">Market value over-appraisal.</strong>{" "}
              If recent sales of similar homes show your appraised value is
              simply above market, the district must justify its number against
              real transactions.
            </li>
          </ul>
          <p>
            PropFight builds both cases for you: the comparable-assessment
            table for the equity argument, and the recent-sales evidence for
            the market argument, bundled into a printable packet you can hand
            to the ARB.
          </p>

          <h2 className="text-2xl font-bold text-ink pt-4">
            Where the data comes from
          </h2>
          <ul className="list-disc pl-6 space-y-3">
            <li>
              <strong className="text-ink">Appraisal records:</strong> scraped
              on a schedule from county appraisal district public data
              (property characteristics, values, exemptions, deed history).
            </li>
            <li>
              <strong className="text-ink">Market estimates:</strong>{" "}
              third-party automated valuation models (Zillow-style estimates),
              refreshed regularly. These are statistical estimates, not
              appraisals.
            </li>
            <li>
              <strong className="text-ink">Sales evidence:</strong> recently
              sold listings for comparable homes in your area over the last 18
              months.
            </li>
          </ul>

          <h2 className="text-2xl font-bold text-ink pt-4" id="faq">
            The honest caveats
          </h2>
          <p>
            Automated estimates can be wrong on unusual homes. Taxable value
            reflects exemptions and homestead caps, so a low variance can hide
            a high appraised value (we show both). And a protest is an
            argument, not a formula — the packet gives you the evidence, but
            outcomes depend on your hearing. PropFight is an information tool,
            not legal or tax advice.
          </p>
        </div>

        <div className="mt-12 bg-gradient-to-br from-brand to-brand-deep rounded-2xl p-8 text-center">
          <h2 className="text-xl font-extrabold text-white">
            See your home&apos;s variance
          </h2>
          <p className="mt-2 text-white/80 text-sm">
            The lookup is free and takes ten seconds.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block px-6 py-2.5 bg-white text-brand font-bold rounded-lg text-sm hover:bg-accent-wash transition-colors"
          >
            Look up an address
          </Link>
        </div>
      </article>
    </main>
  );
}
