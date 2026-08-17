import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid md:grid-cols-4 gap-8">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-ink">
              Prop<span className="text-brand">Fight</span>
            </p>
            <p className="mt-2 text-sm text-muted leading-relaxed">
              See what the market says your home is worth, what the county
              taxes you on, and what to do about the gap.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink mb-3">Product</p>
            <ul className="space-y-2 text-sm text-body">
              <li><Link href="/" className="hover:text-ink">Home lookup</Link></li>
              <li><Link href="/counties" className="hover:text-ink">County rankings</Link></li>
              <li><Link href="/pricing" className="hover:text-ink">Pricing</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink mb-3">Learn</p>
            <ul className="space-y-2 text-sm text-body">
              <li><Link href="/about" className="hover:text-ink">How it works</Link></li>
              <li><Link href="/about#protest" className="hover:text-ink">Protesting in Texas</Link></li>
              <li><Link href="/about#faq" className="hover:text-ink">FAQ</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink mb-3">Account</p>
            <ul className="space-y-2 text-sm text-body">
              <li><Link href="/signup" className="hover:text-ink">Create account</Link></li>
              <li><Link href="/login" className="hover:text-ink">Log in</Link></li>
              <li><Link href="/dashboard" className="hover:text-ink">Dashboard</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-line text-xs text-muted leading-relaxed">
          <p>
            PropFight is not affiliated with any appraisal district, Zillow, or
            Redfin. Appraisal data is sourced from public county records; market
            estimates are third-party automated valuations and are not
            appraisals. &copy; {new Date().getFullYear()} PropFight. For
            informational purposes only &mdash; not legal, tax, or financial
            advice.
          </p>
        </div>
      </div>
    </footer>
  );
}
