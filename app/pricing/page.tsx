"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

const FEATURES_TABLE: {
  label: string;
  free: string | boolean;
  pro: string | boolean;
  agent: string | boolean;
}[] = [
  { label: "Address lookup & taxable value", free: true, pro: true, agent: true },
  { label: "Market estimate vs. taxable variance", free: true, pro: true, agent: true },
  { label: "County & Texas benchmark comparison", free: true, pro: true, agent: true },
  { label: "Comparable assessments", free: "3 preview comps", pro: "All comps", agent: "All comps" },
  { label: "Recent sales evidence", free: "3 preview sales", pro: "Full history", agent: "Full history" },
  { label: "Protest packet (ARB-ready)", free: false, pro: "Unlimited", agent: "Unlimited" },
  { label: "Tracked properties", free: "1", pro: "Unlimited", agent: "Unlimited" },
  { label: "New-value & deadline email alerts", free: false, pro: true, agent: true },
  { label: "Bulk import (paste 100 addresses)", free: false, pro: false, agent: true },
  { label: "Portfolio CSV export", free: false, pro: false, agent: true },
];

export default function PricingPage() {
  const [interval, setInterval] = useState<"month" | "year">("year");
  const [busy, setBusy] = useState<"pro" | "agent" | null>(null);
  const [error, setError] = useState("");
  const router = useRouter();

  async function subscribe(tier: "pro" | "agent") {
    setBusy(tier);
    setError("");
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: `${tier}_${interval === "month" ? "monthly" : "annual"}`,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        router.push("/signup?next=/pricing");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error || "Checkout is unavailable right now.");
    } catch {
      setError("Checkout is unavailable right now.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="flex-1">
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="text-center">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-ink">
            Pay less in property taxes.
            <br />
            Pay almost nothing to do it.
          </h1>
          <p className="mt-4 text-lg text-body max-w-2xl mx-auto">
            Protest firms take 30–50% of your savings. PropFight gives you the
            same evidence for the price of a lunch.
          </p>

          {/* Interval toggle */}
          <div className="mt-8 inline-flex items-center bg-surface border border-line rounded-full p-1">
            <button
              onClick={() => setInterval("month")}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
                interval === "month"
                  ? "bg-brand text-white"
                  : "text-body hover:text-ink"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setInterval("year")}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
                interval === "year"
                  ? "bg-brand text-white"
                  : "text-body hover:text-ink"
              }`}
            >
              Annual{" "}
              <span
                className={
                  interval === "year" ? "text-white/80" : "text-good-text"
                }
              >
                — save 27%
              </span>
            </button>
          </div>
        </div>

        {/* Plan cards */}
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5 max-w-6xl mx-auto items-stretch">
          {/* Free */}
          <div className="bg-surface border border-line rounded-2xl p-7 flex flex-col">
            <p className="text-sm font-bold uppercase tracking-wider text-muted">
              Free
            </p>
            <p className="mt-3 text-4xl font-extrabold text-ink">$0</p>
            <p className="mt-1 text-sm text-body">forever</p>
            <ul className="mt-6 space-y-2.5 text-sm text-body flex-1">
              <li>✓ Unlimited variance lookups</li>
              <li>✓ County & state benchmarks</li>
              <li>✓ 3-comp preview per property</li>
              <li>✓ Track 1 property</li>
            </ul>
            <Link
              href="/signup"
              className="mt-7 block text-center px-5 py-3 border border-line rounded-lg text-sm font-semibold text-ink hover:border-brand transition-colors"
            >
              Create free account
            </Link>
          </div>

          {/* Pro */}
          <div className="bg-surface rounded-2xl p-7 flex flex-col ring-2 ring-accent shadow-lg relative">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-accent text-white text-xs font-bold px-3 py-1 rounded-full">
              Most popular
            </span>
            <p className="text-sm font-bold uppercase tracking-wider text-brand">
              Pro
            </p>
            <p className="mt-3 text-4xl font-extrabold text-ink">
              {interval === "month" ? "$9" : "$79"}
              <span className="text-lg font-semibold text-body">
                /{interval === "month" ? "mo" : "yr"}
              </span>
            </p>
            <p className="mt-1 text-sm text-body">
              {interval === "month"
                ? "billed monthly, cancel anytime"
                : "≈ $6.58/mo, billed yearly"}
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-body flex-1">
              <li>✓ Everything in Free</li>
              <li>✓ Every comp with full addresses</li>
              <li>✓ Complete sales evidence</li>
              <li>
                ✓ <strong className="text-ink">Unlimited protest packets</strong>
              </li>
              <li>✓ Unlimited tracked properties</li>
              <li>✓ Priority data refresh for tracked homes</li>
            </ul>
            <button
              onClick={() => subscribe("pro")}
              disabled={busy !== null}
              className="mt-7 px-5 py-3 bg-brand text-white rounded-lg text-sm font-semibold hover:bg-brand-deep transition-colors disabled:opacity-50"
            >
              {busy === "pro" ? "Redirecting…" : "Get Pro"}
            </button>
          </div>

          {/* Agent */}
          <div className="bg-surface border border-line rounded-2xl p-7 flex flex-col">
            <p className="text-sm font-bold uppercase tracking-wider text-muted">
              Agent
            </p>
            <p className="mt-3 text-4xl font-extrabold text-ink">
              {interval === "month" ? "$29" : "$249"}
              <span className="text-lg font-semibold text-body">
                /{interval === "month" ? "mo" : "yr"}
              </span>
            </p>
            <p className="mt-1 text-sm text-body">
              for investors, agents & landlords
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-body flex-1">
              <li>✓ Everything in Pro</li>
              <li>
                ✓ <strong className="text-ink">Bulk import</strong> — paste 100
                addresses at once
              </li>
              <li>✓ Portfolio CSV export with variance</li>
              <li>✓ Client-ready packets for every property</li>
            </ul>
            <button
              onClick={() => subscribe("agent")}
              disabled={busy !== null}
              className="mt-7 px-5 py-3 border border-brand text-brand rounded-lg text-sm font-semibold hover:bg-accent-wash transition-colors disabled:opacity-50"
            >
              {busy === "agent" ? "Redirecting…" : "Get Agent"}
            </button>
          </div>

          {/* One-time packet */}
          <div className="bg-surface border border-line rounded-2xl p-7 flex flex-col">
            <p className="text-sm font-bold uppercase tracking-wider text-muted">
              Single packet
            </p>
            <p className="mt-3 text-4xl font-extrabold text-ink">$29</p>
            <p className="mt-1 text-sm text-body">one home, one time</p>
            <ul className="mt-6 space-y-2.5 text-sm text-body flex-1">
              <li>✓ Full report for one property</li>
              <li>✓ Every comp + sales evidence</li>
              <li>✓ ARB-ready protest packet</li>
              <li>✓ Yours forever — no subscription</li>
            </ul>
            <p className="mt-7 text-center text-xs text-muted">
              Buy it from any property report page
            </p>
            <Link
              href="/"
              className="mt-2 block text-center px-5 py-3 border border-line rounded-lg text-sm font-semibold text-ink hover:border-brand transition-colors"
            >
              Look up a home
            </Link>
          </div>
        </div>

        {error && (
          <p className="mt-6 text-center text-sm text-bad">{error}</p>
        )}

        {/* Comparison table */}
        <div className="mt-16 max-w-3xl mx-auto">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink text-center mb-6">
            What&apos;s in each plan
          </h2>
          <div className="bg-surface border border-line rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-paper text-ink">
                  <th className="text-left py-3 px-5 font-semibold">Feature</th>
                  <th className="text-center py-3 px-3 font-semibold w-28">
                    Free
                  </th>
                  <th className="text-center py-3 px-3 font-semibold w-28 text-brand">
                    Pro
                  </th>
                  <th className="text-center py-3 px-3 font-semibold w-28">
                    Agent
                  </th>
                </tr>
              </thead>
              <tbody>
                {FEATURES_TABLE.map((row) => {
                  const cell = (v: string | boolean) =>
                    v === true ? (
                      <span className="text-good-text font-bold">✓</span>
                    ) : v === false ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <span className="text-xs font-medium text-ink">{v}</span>
                    );
                  return (
                    <tr
                      key={row.label}
                      className="border-b border-line-soft last:border-0"
                    >
                      <td className="py-3 px-5 text-body">{row.label}</td>
                      <td className="py-3 px-3 text-center">{cell(row.free)}</td>
                      <td className="py-3 px-3 text-center">{cell(row.pro)}</td>
                      <td className="py-3 px-3 text-center">{cell(row.agent)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ROI callout */}
        <div className="mt-16 max-w-3xl mx-auto bg-good-wash border border-good/20 rounded-2xl p-8 text-center">
          <h2 className="text-xl font-extrabold text-ink">
            The math is heavily in your favor
          </h2>
          <p className="mt-3 text-body leading-relaxed">
            A typical successful protest trims $30,000–$50,000 off an assessed
            value — roughly{" "}
            <strong className="text-good-text">$750–$1,250 per year</strong> at
            a 2.5% effective rate, every year going forward. Pro costs $79 a
            year. A protest firm charging 40% of first-year savings would take
            $300–$500 for the same outcome.
          </p>
        </div>
      </div>
    </main>
  );
}
