"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { formatCityState } from "@/lib/address";
import SearchBox from "@/components/SearchBox";

interface PropertyResult {
  property_id: string;
  situs_address: string;
  situs_city: string | null;
  situs_zip: string | null;
  owner_name: string | null;
  improvement_sqft: number | null;
  year_built: number | null;
}

function SearchResults() {
  const searchParams = useSearchParams();
  const address = searchParams.get("address") || "";
  const [results, setResults] = useState<PropertyResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!address) return;
    setLoading(true);
    fetch(`/api/property/search?address=${encodeURIComponent(address)}`)
      .then((r) => r.json())
      .then((data) => {
        setResults(data.results || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [address]);

  return (
    <main className="flex-1">
      <div className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">
          Search results
        </h1>
        <p className="text-body mt-1 mb-6">
          Matches for &ldquo;{address}&rdquo;
        </p>

        <div className="max-w-xl mb-8">
          <SearchBox size="md" />
        </div>

        {loading ? (
          <div className="bg-surface border border-line rounded-2xl p-12 text-center">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : results.length === 0 ? (
          <div className="bg-surface border border-line rounded-2xl p-12 text-center">
            <p className="text-muted mb-2">
              No properties found matching your search.
            </p>
            <p className="text-sm text-muted">
              Try just the street name, without the city or ZIP.
            </p>
          </div>
        ) : (
          <div className="bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-paper text-muted">
                    <th className="text-left py-3 px-5 font-medium">Address</th>
                    <th className="text-left py-3 px-4 font-medium">Owner</th>
                    <th className="text-right py-3 px-4 font-medium">Sq ft</th>
                    <th className="text-right py-3 px-4 font-medium">Built</th>
                    <th className="text-right py-3 px-4 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {results.map((prop) => (
                    <tr
                      key={prop.property_id}
                      className="border-b border-line-soft last:border-0 hover:bg-paper"
                    >
                      <td className="py-3.5 px-5">
                        <Link
                          href={`/property/${prop.property_id}`}
                          className="font-semibold text-ink hover:text-brand"
                        >
                          {prop.situs_address}
                        </Link>
                        <div className="text-xs text-muted">
                          {formatCityState(prop.situs_city)}
                          {prop.situs_zip ? ` ${prop.situs_zip}` : ""}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-body">
                        {prop.owner_name ?? "--"}
                      </td>
                      <td className="text-right py-3.5 px-4 tabular-nums">
                        {prop.improvement_sqft?.toLocaleString() ?? "--"}
                      </td>
                      <td className="text-right py-3.5 px-4 tabular-nums">
                        {prop.year_built ?? "--"}
                      </td>
                      <td className="text-right py-3.5 px-4">
                        <Link
                          href={`/property/${prop.property_id}`}
                          className="text-brand hover:underline font-semibold"
                        >
                          View report →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-32">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SearchResults />
    </Suspense>
  );
}
