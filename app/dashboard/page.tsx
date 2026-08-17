"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fmtUSD } from "@/lib/format";
import SearchBox from "@/components/SearchBox";
import VarianceBadge from "@/components/VarianceBadge";

interface MeUser {
  id: number;
  email: string;
  name: string | null;
  plan: string;
  isPro: boolean;
  isAgent: boolean;
}

interface SavedRow {
  property_id: string;
  situs_address: string;
  situs_city: string | null;
  county: string | null;
  taxable: number | null;
  estimate: number | null;
  variancePct: number | null;
}

export default function DashboardPage() {
  const [user, setUser] = useState<MeUser | null>(null);
  const [saved, setSaved] = useState<SavedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSuccess, setShowSuccess] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (
      new URLSearchParams(window.location.search).get("checkout") === "success"
    ) {
      setShowSuccess(true);
    }
  }, []);

  useEffect(() => {
    async function load() {
      const meRes = await fetch("/api/auth/me");
      const me = await meRes.json();
      if (!me.user) {
        router.push("/login?next=/dashboard");
        return;
      }
      setUser(me.user);
      const savedRes = await fetch("/api/saved");
      if (savedRes.ok) {
        const data = await savedRes.json();
        setSaved(data.saved || []);
      }
      setLoading(false);
    }
    load().catch(() => setLoading(false));
  }, [router]);

  async function remove(propertyId: string) {
    await fetch(`/api/saved?propertyId=${encodeURIComponent(propertyId)}`, {
      method: "DELETE",
    });
    setSaved((prev) => prev.filter((s) => s.property_id !== propertyId));
  }

  const [bulkText, setBulkText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState("");

  async function bulkImport() {
    const addresses = bulkText
      .split("\n")
      .map((a) => a.trim())
      .filter(Boolean);
    if (addresses.length === 0) return;
    setBulkBusy(true);
    setBulkResult("");
    try {
      const res = await fetch("/api/saved/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addresses }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBulkResult(data.error || "Bulk import failed.");
        return;
      }
      setBulkResult(
        `Matched ${data.matchedCount} of ${data.matchedCount + data.unmatchedCount} addresses.` +
          (data.unmatchedCount > 0
            ? ` Not found: ${data.unmatched.slice(0, 5).join("; ")}${data.unmatchedCount > 5 ? "…" : ""}`
            : "")
      );
      setBulkText("");
      const savedRes = await fetch("/api/saved");
      if (savedRes.ok) setSaved((await savedRes.json()).saved || []);
    } finally {
      setBulkBusy(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const overAssessed = saved.filter(
    (s) => s.variancePct !== null && s.variancePct > 2
  );

  return (
    <main className="flex-1">
      <div className="max-w-6xl mx-auto px-4 py-10">
        {showSuccess && (
          <div className="mb-6 bg-good-wash border border-good/30 text-good-text rounded-xl px-5 py-4 text-sm font-medium">
            Welcome to Pro! Full reports and protest packets are now unlocked
            on every property.
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-ink">
              {user.name ? `Hi, ${user.name.split(" ")[0]}` : "Your dashboard"}
            </h1>
            <p className="mt-1 text-body">
              {saved.length > 0
                ? `Tracking ${saved.length} ${saved.length === 1 ? "property" : "properties"}${
                    overAssessed.length > 0
                      ? ` — ${overAssessed.length} potentially over-taxed`
                      : ""
                  }.`
                : "Track a property to watch its valuation and variance."}
            </p>
          </div>
          <span
            className={`self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${
              user.isPro
                ? "bg-accent-wash text-brand border border-accent-soft"
                : "bg-paper text-body border border-line"
            }`}
          >
            {user.isPro ? "Pro plan" : "Free plan"}
          </span>
        </div>

        {/* Quick add */}
        <div className="mt-8 bg-surface border border-line rounded-2xl p-6">
          <h2 className="text-sm font-bold text-ink mb-3">
            Add a property to track
          </h2>
          <SearchBox size="md" />

          {user.isAgent && (
            <div className="mt-5 pt-5 border-t border-line-soft">
              <h3 className="text-sm font-bold text-ink mb-1">
                Bulk import{" "}
                <span className="text-xs font-semibold text-brand uppercase tracking-wider ml-1">
                  Agent
                </span>
              </h3>
              <p className="text-xs text-muted mb-3">
                Paste up to 100 addresses, one per line — we&apos;ll match and
                track every one we find.
              </p>
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                rows={4}
                placeholder={"123 Santa Fe Dr\n456 Oak St\n789 Bethel Rd"}
                className="w-full px-4 py-3 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <div className="mt-2 flex items-center gap-3 flex-wrap">
                <button
                  onClick={bulkImport}
                  disabled={bulkBusy || !bulkText.trim()}
                  className="px-4 py-2 bg-brand text-white text-sm font-semibold rounded-lg hover:bg-brand-deep transition-colors disabled:opacity-50"
                >
                  {bulkBusy ? "Matching…" : "Import addresses"}
                </button>
                {bulkResult && (
                  <p className="text-xs text-body">{bulkResult}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Saved properties */}
        <div className="mt-6 bg-surface border border-line rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-bold text-ink">Tracked properties</h2>
            <div className="flex items-center gap-4">
              {user.isAgent && saved.length > 0 && (
                <a
                  href="/api/saved/export"
                  className="text-sm font-semibold text-brand hover:underline"
                >
                  Export CSV
                </a>
              )}
              {!user.isPro && saved.length >= 1 && (
                <Link
                  href="/pricing"
                  className="text-sm font-semibold text-brand hover:underline"
                >
                  Upgrade for unlimited →
                </Link>
              )}
            </div>
          </div>

          {saved.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-muted">
                Nothing tracked yet. Look up a home above and hit
                &ldquo;Track&rdquo;.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted border-b border-line bg-paper">
                    <th className="text-left py-3 px-6 font-medium">Property</th>
                    <th className="text-right py-3 px-4 font-medium">
                      Market est.
                    </th>
                    <th className="text-right py-3 px-4 font-medium">
                      Taxable
                    </th>
                    <th className="text-right py-3 px-4 font-medium">
                      Variance
                    </th>
                    <th className="py-3 px-4" />
                  </tr>
                </thead>
                <tbody>
                  {saved.map((row) => (
                    <tr
                      key={row.property_id}
                      className="border-b border-line-soft last:border-0 hover:bg-paper"
                    >
                      <td className="py-3.5 px-6">
                        <Link
                          href={`/property/${row.property_id}`}
                          className="font-semibold text-ink hover:text-brand"
                        >
                          {row.situs_address}
                        </Link>
                        <p className="text-xs text-muted">
                          {row.county ? `${row.county} County` : ""}
                        </p>
                      </td>
                      <td className="text-right py-3.5 px-4 tabular-nums">
                        {row.estimate ? fmtUSD(row.estimate) : "--"}
                      </td>
                      <td className="text-right py-3.5 px-4 tabular-nums">
                        {row.taxable ? fmtUSD(row.taxable) : "--"}
                      </td>
                      <td className="text-right py-3.5 px-4">
                        {row.variancePct !== null ? (
                          <VarianceBadge pct={row.variancePct} size="sm" />
                        ) : (
                          <span className="text-muted">--</span>
                        )}
                      </td>
                      <td className="text-right py-3.5 px-4">
                        <button
                          onClick={() => remove(row.property_id)}
                          className="text-xs text-muted hover:text-bad"
                          title="Stop tracking"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Upsell for free users */}
        {!user.isPro && (
          <div className="mt-6 bg-gradient-to-br from-brand to-brand-deep rounded-2xl p-8 text-center shadow-lg">
            <h2 className="text-xl font-extrabold text-white">
              Ready to actually fight the number?
            </h2>
            <p className="mt-2 text-white/80 text-sm max-w-lg mx-auto">
              Pro unlocks every comparable, the full sales evidence, and
              unlimited ARB-ready protest packets — for every property you
              track.
            </p>
            <Link
              href="/pricing"
              className="mt-5 inline-block px-6 py-2.5 bg-white text-brand font-bold rounded-lg text-sm hover:bg-accent-wash transition-colors"
            >
              See Pro plans
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
