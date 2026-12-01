"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const DISMISS_KEY = "bonusly_xmas_banner_2026_closed";

export function ChristmasBanner() {
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  // Nezobrazovat v administraci ani mimo prosinec
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const isDecember = new Date().getMonth() === 11;

  if (isAdmin || !isDecember || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="relative bg-gradient-to-r from-emerald-950 via-navy to-emerald-950 border-b border-green/25 text-white">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-1.5 sm:py-2 pr-9 sm:pr-12 flex items-center justify-center text-center">
        <Link
          href="/nabidky"
          className="group inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-[13px] font-medium text-slate-100 hover:text-white transition-colors"
        >
          <span aria-hidden="true">🎄</span>
          <strong className="font-bold text-green">Vánoce:</strong>
          <span>
            Cashback až <strong className="text-amber-300 font-bold">5,5 %</strong>{" "}
            <span className="hidden sm:inline">na </span>
            <span className="underline decoration-white/30 underline-offset-2 group-hover:decoration-green">
              Vivantis, BAMBULE, AliExpress &amp; Douglas
            </span>
          </span>
          <span className="hidden md:inline text-slate-400">·</span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-green/15 border border-green/30 px-2 py-0.5 text-[11px] font-bold text-green">
            +50 Kč vstupní bonus →
          </span>
        </Link>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Zavřít vánoční oznámení"
        className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          className="w-4 h-4"
        >
          <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
        </svg>
      </button>
    </div>
  );
}
