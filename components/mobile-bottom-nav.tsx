"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MobileBottomNav() {
  const pathname = usePathname();

  // Skrýt v administraci, na detailu nabídky i v článku (kde je vlastní sticky CTA lišta)
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const isOfferDetail =
    pathname.startsWith("/nabidky/") && pathname !== "/nabidky";
  const isArticleDetail =
    pathname.startsWith("/blog/") && pathname !== "/blog";

  if (isAdmin || isOfferDetail || isArticleDetail) {
    return null;
  }

  const isHome = pathname === "/";
  const isShops =
    pathname === "/nabidky" ||
    pathname === "/kategorie" ||
    pathname.startsWith("/kategorie/");
  const isCoupons = pathname === "/akce-a-kupony";
  const isSearch = pathname === "/hledani";

  return (
    <nav
      aria-label="Mobilní dolní navigace"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-40 flex items-center gap-2 md:hidden pointer-events-none"
    >
      {/* Main 3-tab floating translucent pill */}
      <div className="pointer-events-auto grid flex-1 grid-cols-3 items-center rounded-full border border-slate-200/90 bg-white/92 p-1 shadow-[0_8px_28px_rgba(11,18,32,0.14)] backdrop-blur-xl">
        <Link
          href="/"
          aria-current={isHome ? "page" : undefined}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1 text-[11px] transition-colors ${
            isHome
              ? "bg-green/15 font-bold text-green-dark"
              : "font-medium text-slate-600 hover:text-navy"
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={isHome ? 2.2 : 1.8}
            stroke="currentColor"
            aria-hidden="true"
            className="h-5 w-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"
            />
          </svg>
          <span>Domů</span>
        </Link>

        <Link
          href="/nabidky"
          aria-current={isShops ? "page" : undefined}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1 text-[11px] transition-colors ${
            isShops
              ? "bg-green/15 font-bold text-green-dark"
              : "font-medium text-slate-600 hover:text-navy"
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={isShops ? 2.2 : 1.8}
            stroke="currentColor"
            aria-hidden="true"
            className="h-5 w-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
            />
          </svg>
          <span>Obchody</span>
        </Link>

        <Link
          href="/akce-a-kupony"
          aria-current={isCoupons ? "page" : undefined}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1 text-[11px] transition-colors ${
            isCoupons
              ? "bg-green/15 font-bold text-green-dark"
              : "font-medium text-slate-600 hover:text-navy"
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={isCoupons ? 2.2 : 1.8}
            stroke="currentColor"
            aria-hidden="true"
            className="h-5 w-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3M3.375 5.25c-.621 0-1.125.504-1.125 1.125v3.026a2.999 2.999 0 0 1 0 5.198v3.026c0 .621.504 1.125 1.125 1.125h17.25c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 0 1 0-5.198V6.375c0-.621-.504-1.125-1.125-1.125H3.375Z"
            />
          </svg>
          <span>Kupóny</span>
        </Link>
      </div>

      {/* Dedicated floating Search button (otevře živý vyhledávací modal okamžitě) */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("ziskly:open-search"))}
        aria-label="Otevřít vyhledávání"
        className={`pointer-events-auto flex min-h-[54px] min-w-[66px] flex-col items-center justify-center gap-0.5 rounded-full border border-slate-200/90 px-3 py-1.5 text-[11px] shadow-[0_8px_28px_rgba(11,18,32,0.14)] backdrop-blur-xl transition-colors cursor-pointer ${
          isSearch
            ? "bg-navy font-bold text-green-light"
            : "bg-white/92 font-semibold text-navy hover:text-green-dark"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2.2}
          stroke="currentColor"
          aria-hidden="true"
          className="h-5 w-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
          />
        </svg>
        <span>Hledat</span>
      </button>
    </nav>
  );
}
