"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface WalletSummary {
  authenticated: boolean;
  balance: number;
  pending: number;
  total: number;
}

export function UserNav() {
  const pathname = usePathname();
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [checked, setChecked] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);

  const isNavigating = navigatingTo !== null && pathname !== navigatingTo;

  useEffect(() => {
    let active = true;
    fetch("/api/wallet/summary", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WalletSummary | null) => {
        if (!active) return;
        setWallet(data?.authenticated ? data : null);
        setChecked(true);
      })
      .catch(() => {
        if (active) setChecked(true);
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  if (!checked || !wallet) {
    return (
      <Link
        href="/prihlaseni"
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 hover:border-white/30 transition-all"
      >
        <svg
          aria-hidden="true"
          className="w-4 h-4 text-green"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
          />
        </svg>
        <span>Přihlásit se</span>
      </Link>
    );
  }

  const tooltip =
    wallet.pending > 0
      ? `Celkem v peněžence: ${wallet.total.toLocaleString("cs-CZ")} Kč (k výplatě ${wallet.balance.toLocaleString("cs-CZ")} Kč + čekající ${wallet.pending.toLocaleString("cs-CZ")} Kč)`
      : `K výplatě: ${wallet.balance.toLocaleString("cs-CZ")} Kč · Přejít do peněženky`;

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/dashboard"
        onClick={() => {
          if (pathname !== "/dashboard") {
            setNavigatingTo("/dashboard");
          }
        }}
        className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-xs sm:text-sm font-bold text-emerald-300 hover:bg-emerald-500/25 hover:border-emerald-400/50 transition-all shadow-xs"
        title={tooltip}
        aria-busy={isNavigating}
      >
        {isNavigating ? (
          <svg
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin text-emerald-300 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-90"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
        ) : (
          <span aria-hidden="true">💰</span>
        )}
        <span className="whitespace-nowrap">
          {isNavigating ? "Načítám…" : `${wallet.total.toLocaleString("cs-CZ")} Kč`}
        </span>
      </Link>
    </div>
  );
}
