import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import AmbientBackground from "@/components/AmbientBackground";

const FEATURES = [
  {
    title: "Market vs. taxable variance",
    body: "We line up your home's Zillow-style market estimate against the appraisal district's taxable figure and show the gap in dollars and percent.",
    icon: "M3 17l5-6 4 3 6-8",
  },
  {
    title: "County & state benchmarks",
    body: "See whether your variance is normal for your county — and how your county compares to the rest of Texas.",
    icon: "M4 19V9m6 10V5m6 14v-7",
  },
  {
    title: "Comparable properties",
    body: "Assessed $/sqft for similar homes in your subdivision — the core evidence for an unequal-appraisal protest.",
    icon: "M3 10l7-6 7 6v9H3v-9",
  },
  {
    title: "Recent sales evidence",
    body: "Actual sold prices for comparable homes near you over the last 18 months, to argue market value directly.",
    icon: "M12 7v5l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0",
  },
  {
    title: "Ready-to-file protest packet",
    body: "A clean, printable packet citing Texas Tax Code §41.43(b)(3) with your comps and suggested value — built in one click.",
    icon: "M7 3h7l4 4v14H7V3m7 0v4h4",
  },
  {
    title: "Portfolio tracking",
    body: "Save every property you own or manage, and watch valuations and variances in one dashboard, year over year.",
    icon: "M4 5h16v4H4V5m0 6h16v8H4v-8",
  },
];

const FAQS = [
  {
    q: "Where does the data come from?",
    a: "Appraised and taxable values come from county appraisal district public records. Market estimates are third-party automated valuations (e.g. Zillow or Redfin estimates) refreshed on a schedule. Neither is an appraisal — they're the two numbers everyone argues about, side by side.",
  },
  {
    q: "What does the variance actually tell me?",
    a: "If the county's taxable value is well above the market estimate, you may be over-assessed and have a strong case to protest. If it's below, protesting could be counterproductive. The county and state averages tell you whether your gap is unusual.",
  },
  {
    q: "Is protesting really worth it?",
    a: "The majority of Texas protests that go to an informal or formal hearing produce a reduction. On a typical home, knocking $30–50k off the assessed value saves several hundred dollars a year, every year.",
  },
  {
    q: "Do I need a lawyer or a tax agent?",
    a: "No. Texas homeowners can protest for free on their own. PropFight gives you the same kind of comp-based evidence packet the paid firms bring — without handing over 30–50% of your savings.",
  },
  {
    q: "Which counties are covered?",
    a: "Parker County is fully covered today, with more Texas counties rolling out. County-level benchmark data is available across our whole dataset — check the County Rankings page.",
  },
];

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <AmbientBackground />
        <div className="relative max-w-6xl mx-auto px-4 pt-16 sm:pt-24 pb-24 text-center">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand bg-accent-wash border border-accent-soft rounded-full px-3 py-1">
            Texas property tax intelligence
          </p>
          <h1 className="mt-5 text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-ink leading-[1.05]">
            The market says one number.
            <br />
            The county taxes you on{" "}
            <span className="text-bad">another</span>.
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-body max-w-2xl mx-auto">
            PropFight compares your home&apos;s market estimate to the appraisal
            district&apos;s taxable value, benchmarks the gap against your
            county and the state — and arms you to protest if you&apos;re
            paying too much.
          </p>

          <div className="mt-10 max-w-xl mx-auto">
            <SearchBox size="lg" />
            <p className="mt-3 text-xs text-muted">
              Free lookup · No account needed to see your variance
            </p>
          </div>
        </div>
      </section>

      {/* Example variance strip */}
      <section className="max-w-6xl mx-auto px-4 pb-16">
        <div className="bg-surface border border-line rounded-2xl shadow-sm p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted mb-5 text-center">
            What a report shows — example home
          </p>
          <div className="grid sm:grid-cols-3 gap-6 text-center">
            <div>
              <p className="text-sm text-body">Market estimate</p>
              <p className="mt-1 text-3xl font-extrabold text-ink">$412,000</p>
              <p className="mt-1 text-xs text-muted">Zillow-style AVM</p>
            </div>
            <div>
              <p className="text-sm text-body">County taxable value</p>
              <p className="mt-1 text-3xl font-extrabold text-ink">$448,500</p>
              <p className="mt-1 text-xs text-muted">Appraisal district</p>
            </div>
            <div>
              <p className="text-sm text-body">Variance</p>
              <p className="mt-1 text-3xl font-extrabold text-bad">+8.9%</p>
              <p className="mt-1 text-xs text-muted">
                vs. county avg +2.1% · potential protest case
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-surface border-y border-line py-16">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-3xl font-extrabold tracking-tight text-center text-ink">
            Three steps to a fair tax bill
          </h2>
          <div className="mt-12 grid md:grid-cols-3 gap-8">
            {[
              {
                step: "1",
                title: "Look up any home",
                body: "Search by address. We pull the county's appraisal record and the latest market estimate for the property.",
              },
              {
                step: "2",
                title: "See the gap",
                body: "Get the variance between market and taxable value, benchmarked against your county's and the state's averages.",
              },
              {
                step: "3",
                title: "Protest with evidence",
                body: "Download a hearing-ready packet: comparable assessments, recent sales, and a suggested value under Texas Tax Code §41.43.",
              },
            ].map((item) => (
              <div key={item.step} className="relative">
                <div className="w-11 h-11 rounded-xl bg-brand text-white flex items-center justify-center text-lg font-extrabold shadow-sm">
                  {item.step}
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">{item.title}</h3>
                <p className="mt-2 text-body leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-extrabold tracking-tight text-center text-ink">
          Everything you need to argue with the county
        </h2>
        <p className="mt-3 text-center text-body max-w-2xl mx-auto">
          Built for homeowners, landlords, and agents who want the numbers —
          not a firm that keeps half the savings.
        </p>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="bg-surface border border-line rounded-xl p-6 hover:shadow-md hover:border-accent-soft transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-accent-wash flex items-center justify-center">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d={f.icon}
                    stroke="#1c5cab"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h3 className="mt-4 font-bold text-ink">{f.title}</h3>
              <p className="mt-2 text-sm text-body leading-relaxed">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing teaser */}
      <section className="bg-ink py-16">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-white">
            Simple pricing, serious savings
          </h2>
          <p className="mt-3 text-white/70 max-w-xl mx-auto">
            The free lookup shows your variance. Pro unlocks the full evidence
            and the protest packet for every property you track.
          </p>
          <div className="mt-10 grid sm:grid-cols-3 gap-5 max-w-4xl mx-auto text-left">
            {[
              {
                name: "Free",
                price: "$0",
                detail: "Variance check, county benchmarks, 1 saved property",
              },
              {
                name: "Pro",
                price: "$9/mo",
                detail:
                  "Full comps, sales evidence, unlimited packets & tracking",
                highlight: true,
              },
              {
                name: "Single packet",
                price: "$29",
                detail: "One-time protest packet for one property",
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`rounded-xl p-6 ${
                  tier.highlight
                    ? "bg-surface text-ink ring-2 ring-accent"
                    : "bg-white/5 text-white border border-white/10"
                }`}
              >
                <p className={`text-sm font-semibold ${tier.highlight ? "text-brand" : "text-white/70"}`}>
                  {tier.name}
                </p>
                <p className="mt-1 text-2xl font-extrabold">{tier.price}</p>
                <p className={`mt-2 text-sm ${tier.highlight ? "text-body" : "text-white/60"}`}>
                  {tier.detail}
                </p>
              </div>
            ))}
          </div>
          <Link
            href="/pricing"
            className="mt-8 inline-block px-6 py-3 bg-accent text-white font-semibold rounded-lg hover:bg-brand transition-colors"
          >
            Compare plans
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 py-16" id="faq">
        <h2 className="text-3xl font-extrabold tracking-tight text-center text-ink">
          Questions, answered
        </h2>
        <div className="mt-10 space-y-3">
          {FAQS.map((faq) => (
            <details
              key={faq.q}
              className="group bg-surface border border-line rounded-xl px-5 py-4"
            >
              <summary className="flex items-center justify-between cursor-pointer list-none font-semibold text-ink">
                {faq.q}
                <span className="ml-4 text-muted group-open:rotate-45 transition-transform text-xl leading-none">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm text-body leading-relaxed">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <div className="bg-gradient-to-br from-brand to-brand-deep rounded-2xl px-6 py-12 sm:px-12 text-center shadow-lg">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Find out what the county thinks your home is worth
          </h2>
          <p className="mt-3 text-white/80">
            It takes ten seconds, and the lookup is free.
          </p>
          <div className="mt-8 max-w-xl mx-auto">
            <SearchBox size="lg" />
          </div>
        </div>
      </section>
    </main>
  );
}
