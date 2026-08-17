"use client";

import Link from "next/link";
import { useState } from "react";

interface Props {
  loggedIn: boolean;
  propertyId: string;
  /** e.g. "17 more comparable properties" */
  lockedSummary: string;
}

/**
 * Upsell banner rendered where the full report is gated: upgrade to Pro or
 * buy a one-time protest packet for this property.
 */
export default function UpsellGate({
  loggedIn,
  propertyId,
  lockedSummary,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function startCheckout(kind: "pro" | "packet") {
    setBusy(kind);
    setError("");
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          kind === "pro"
            ? { plan: "pro_monthly" }
            : { product: "packet", propertyId }
        ),
      });
      const data = await res.json();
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
    <div className="relative rounded-xl border-2 border-dashed border-accent-soft bg-accent-wash p-6 sm:p-8 text-center">
      <div className="mx-auto w-10 h-10 rounded-full bg-surface border border-line flex items-center justify-center mb-3">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
          <rect x="3" y="8" width="12" height="7" rx="1.5" stroke="#1c5cab" strokeWidth="1.6" />
          <path d="M6 8V6a3 3 0 1 1 6 0v2" stroke="#1c5cab" strokeWidth="1.6" />
        </svg>
      </div>
      <p className="font-bold text-ink">
        Unlock {lockedSummary}
      </p>
      <p className="mt-1 text-sm text-body max-w-md mx-auto">
        Get every comparable with full addresses, the complete sales evidence,
        and a ready-to-file protest packet.
      </p>

      {loggedIn ? (
        <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => startCheckout("pro")}
            disabled={busy !== null}
            className="px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:bg-brand-deep transition-colors disabled:opacity-50"
          >
            {busy === "pro" ? "Redirecting…" : "Go Pro — $9/mo"}
          </button>
          <button
            onClick={() => startCheckout("packet")}
            disabled={busy !== null}
            className="px-5 py-2.5 bg-surface border border-line text-ink text-sm font-semibold rounded-lg hover:border-brand transition-colors disabled:opacity-50"
          >
            {busy === "packet"
              ? "Redirecting…"
              : "One-time packet for this home — $29"}
          </button>
        </div>
      ) : (
        <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={`/signup?next=/property/${propertyId}`}
            className="px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:bg-brand-deep transition-colors"
          >
            Create a free account
          </Link>
          <Link
            href="/pricing"
            className="px-5 py-2.5 bg-surface border border-line text-ink text-sm font-semibold rounded-lg hover:border-brand transition-colors"
          >
            See pricing
          </Link>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      <p className="mt-3 text-xs text-muted">
        Pro is $9/month or $79/year — cancel anytime.
      </p>
    </div>
  );
}
