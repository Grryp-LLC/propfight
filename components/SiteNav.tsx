"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

interface MeUser {
  id: number;
  email: string;
  name: string | null;
  plan: string;
  isPro: boolean;
}

export default function SiteNav() {
  const [user, setUser] = useState<MeUser | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoaded(true));
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  const links = [
    { href: "/trends", label: "Market Trends" },
    { href: "/counties", label: "County Rankings" },
    { href: "/pricing", label: "Pricing" },
    { href: "/about", label: "How It Works" },
  ];

  return (
    <nav className="sticky top-0 z-40 bg-surface/90 backdrop-blur border-b border-line">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-ink">
          Prop<span className="text-brand">Fight</span>
        </Link>

        <div className="hidden md:flex items-center gap-6">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`text-sm font-medium transition-colors ${
                pathname === l.href
                  ? "text-brand"
                  : "text-body hover:text-ink"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {!loaded ? (
            <div className="w-24 h-9" />
          ) : user ? (
            <>
              {!user.isPro && (
                <Link
                  href="/pricing"
                  className="text-sm font-semibold text-brand hover:text-brand-deep"
                >
                  Upgrade
                </Link>
              )}
              <Link
                href="/dashboard"
                className="text-sm font-medium text-body hover:text-ink"
              >
                Dashboard
              </Link>
              <Link
                href="/account"
                className="w-9 h-9 rounded-full bg-accent-wash border border-accent-soft flex items-center justify-center text-sm font-bold text-brand"
                title={user.email}
              >
                {(user.name || user.email).charAt(0).toUpperCase()}
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-body hover:text-ink"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="px-4 py-2 bg-brand text-white text-sm font-semibold rounded-lg hover:bg-brand-deep transition-colors"
              >
                Check my home
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          className="md:hidden p-2 -mr-2 text-ink"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
            {menuOpen ? (
              <path d="M4 4l14 14M18 4L4 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-line bg-surface px-4 py-4 space-y-3">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setMenuOpen(false)}
              className="block text-sm font-medium text-body"
            >
              {l.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-line space-y-3">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="block text-sm font-medium text-body"
                >
                  Dashboard
                </Link>
                <Link
                  href="/account"
                  onClick={() => setMenuOpen(false)}
                  className="block text-sm font-medium text-body"
                >
                  Account
                </Link>
                <button
                  onClick={handleLogout}
                  className="block text-sm font-medium text-muted"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="block text-sm font-medium text-body"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMenuOpen(false)}
                  className="block text-sm font-semibold text-brand"
                >
                  Create free account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
