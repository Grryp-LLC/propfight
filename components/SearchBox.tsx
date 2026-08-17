"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SearchBox({
  size = "lg",
  autoFocus = false,
}: {
  size?: "md" | "lg";
  autoFocus?: boolean;
}) {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!address.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/property/search?address=${encodeURIComponent(address.trim())}`
      );
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        if (data.results.length === 1) {
          router.push(`/property/${data.results[0].property_id}`);
        } else {
          router.push(`/search?address=${encodeURIComponent(address.trim())}`);
        }
      } else {
        setError(
          "No properties found. Try just the street name, or check the spelling."
        );
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const inputClasses =
    size === "lg"
      ? "px-5 py-4 text-base sm:text-lg rounded-xl"
      : "px-4 py-2.5 text-sm rounded-lg";
  const buttonClasses =
    size === "lg"
      ? "px-6 sm:px-8 py-4 text-base rounded-xl"
      : "px-4 py-2.5 text-sm rounded-lg";

  return (
    <div>
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Enter an address, e.g. 123 Santa Fe Dr"
          autoFocus={autoFocus}
          className={`flex-1 border border-line bg-surface text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent shadow-sm ${inputClasses}`}
        />
        <button
          type="submit"
          disabled={loading}
          className={`bg-brand text-white font-semibold hover:bg-brand-deep transition-colors disabled:opacity-50 shadow-sm ${buttonClasses}`}
        >
          {loading ? "Searching…" : "Look up home"}
        </button>
      </form>
      {error && <p className="mt-3 text-bad text-sm">{error}</p>}
    </div>
  );
}
