"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const DISMISS_KEY = "ziskly_xmas_banner_2026_closed";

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

  // Nezobrazovat v administraci; od 25. 12. do 31. 1. přepnout na Povánoční výprodeje
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const now = new Date();
  const month = now.getMonth();
  const day = now.getDate();
  const isDecember = month === 11;
  const isPostChristmas = (month === 11 && day >= 25) || month === 0;

  if (isAdmin || (!isDecember && !isPostChristmas) || dismissed) {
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
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-2 pr-9 sm:pr-12">
        <Link
          href={isPostChristmas ? "/blog/povanocni-a-zimni-vyprodeje-2026-cashback-navod" : "/nabidky"}
          className="group flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-0.5 sm:gap-x-1.5 text-center transition-colors"
        >
          {/* Mobil: čistý kompaktní 1. řádek (titulek + +50 Kč pilulka bez zalamování) */}
          <span className="inline-flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 text-xs sm:text-[13px] font-medium text-slate-100 group-hover:text-white">
            <span aria-hidden="true">{isPostChristmas ? "🔥" : "🎄"}</span>
            <strong className="font-bold text-green whitespace-nowrap">
              {isPostChristmas ? "Povánoční výprodeje:" : "Vánoční nákupy:"}
            </strong>
            <span className="whitespace-nowrap">
              {isPostChristmas ? (
                <>
                  až <strong className="text-amber-300 font-bold">-70 %</strong> + cashback
                </>
              ) : (
                <>
                  Cashback až <strong className="text-amber-300 font-bold">5,5 %</strong>
                </>
              )}
            </span>
            <span className="sm:hidden inline-flex shrink-0 whitespace-nowrap items-center rounded-full bg-green/15 border border-green/30 px-2 py-0.5 text-[10px] font-bold text-green">
              +50 Kč →
            </span>
          </span>

          {/* Mobil: 2. jemný řádek | Desktop: navazuje na stejný řádek */}
          <span className="text-[11px] sm:text-[13px] text-slate-300 group-hover:text-white leading-snug">
            <span className="hidden sm:inline">na </span>
            <strong className="font-semibold text-white">
              {isPostChristmas
                ? "Vivantis, Gorenje, Sportisimo, LG, Lidl"
                : "Samsung, Adidas, LEGO, Pandora, Vivantis"}
            </strong>{" "}
            a dalších 950+ obchodů
          </span>

          <span className="hidden md:inline text-slate-500">·</span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-green/15 border border-green/30 px-2.5 py-0.5 text-[11px] font-bold text-green group-hover:bg-green/25 transition-colors whitespace-nowrap">
            +50 Kč vstupní bonus →
          </span>
        </Link>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Zavřít sezónní oznámení"
        className="absolute right-1.5 sm:right-4 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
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
