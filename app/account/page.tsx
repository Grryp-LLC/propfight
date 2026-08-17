"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface MeUser {
  id: number;
  email: string;
  name: string | null;
  plan: string;
  isPro: boolean;
  subscription_status: string | null;
  current_period_end: string | null;
}

export default function AccountPage() {
  const [user, setUser] = useState<MeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.user) {
          router.push("/login?next=/account");
          return;
        }
        setUser(data.user);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  async function openPortal() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error || "Billing portal unavailable.");
    } catch {
      setError("Billing portal unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  if (loading || !user) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="flex-1">
      <div className="max-w-2xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">
          Account
        </h1>

        <div className="mt-8 bg-surface border border-line rounded-2xl divide-y divide-line-soft">
          <div className="px-6 py-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Profile
            </p>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-body">Name</span>
                <span className="font-semibold text-ink">
                  {user.name || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-body">Email</span>
                <span className="font-semibold text-ink">{user.email}</span>
              </div>
            </div>
          </div>

          <div className="px-6 py-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Plan
            </p>
            <div className="mt-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-bold text-ink">
                  {user.isPro ? "PropFight Pro" : "Free plan"}
                </p>
                <p className="text-sm text-body mt-0.5">
                  {user.isPro
                    ? user.current_period_end
                      ? `Renews ${new Date(user.current_period_end).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`
                      : "Active subscription"
                    : "Variance checks and 1 tracked property"}
                </p>
                {user.subscription_status === "past_due" && (
                  <p className="text-sm text-bad mt-1 font-medium">
                    Payment past due — update your card in the billing portal.
                  </p>
                )}
              </div>
              {user.isPro ? (
                <button
                  onClick={openPortal}
                  disabled={busy}
                  className="shrink-0 px-4 py-2.5 border border-line rounded-lg text-sm font-semibold text-ink hover:border-brand transition-colors disabled:opacity-50"
                >
                  {busy ? "Opening…" : "Manage billing"}
                </button>
              ) : (
                <Link
                  href="/pricing"
                  className="shrink-0 px-4 py-2.5 bg-brand text-white rounded-lg text-sm font-semibold hover:bg-brand-deep transition-colors"
                >
                  Upgrade
                </Link>
              )}
            </div>
            {error && <p className="mt-3 text-sm text-bad">{error}</p>}
          </div>

          <div className="px-6 py-5 flex items-center justify-between">
            <div>
              <p className="font-semibold text-ink text-sm">Log out</p>
              <p className="text-xs text-muted mt-0.5">
                Sign out of PropFight on this device
              </p>
            </div>
            <button
              onClick={logout}
              className="px-4 py-2.5 border border-line rounded-lg text-sm font-semibold text-body hover:text-bad hover:border-bad/40 transition-colors"
            >
              Log out
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
