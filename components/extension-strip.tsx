import Link from "next/link";
import { CHROME_WEB_STORE_URL } from "@/lib/extension-config";

interface ExtensionStripProps {
  /** Název konkrétní nabídky pro personalizovaný text (např. „Fielmann.cz“). */
  offerName?: string;
  /** Štítek cashbacku / odměny, pokud nabídka podporuje cashback (např. „Cashback 3,5 %“). */
  cashbackLabel?: string | null;
  /** Přizpůsobí tón textu, když nabídka nemá cashback, jen slevové kódy/akce. */
  mode?: "cashback" | "coupons" | "general";
  /** Kompaktní varianta pro užší sloupce (např. detail článku). */
  compact?: boolean;
  className?: string;
}

export function ExtensionStrip({
  offerName,
  cashbackLabel,
  mode = "general",
  compact = false,
  className = "",
}: ExtensionStripProps) {
  const hasCashback = mode === "cashback" && Boolean(cashbackLabel);
  const normalizedCashback = cashbackLabel
    ? /^cashback|^ziskly/i.test(cashbackLabel)
      ? cashbackLabel
      : `cashback ${cashbackLabel}`
    : null;

  return (
    <aside
      aria-label="Rozšíření ZISKLY Asistent v Chrome Web Store"
      className={`rounded-2xl border border-emerald-200/90 bg-gradient-to-r from-emerald-50/80 via-white to-slate-50 shadow-xs ${
        compact ? "p-4" : "px-4 py-3.5 sm:px-5 sm:py-4"
      } ${className}`}
    >
      <div
        className={`flex flex-col ${
          compact ? "gap-3" : "sm:flex-row sm:items-center sm:justify-between gap-3.5"
        }`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy text-green shadow-xs"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              className="h-4.5 w-4.5"
            >
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="4" />
              <path d="M21.17 8H12" />
              <path d="M3.95 6.06 8.54 14" />
              <path d="M10.88 21.94 15.46 14" />
            </svg>
          </span>

          <div className="min-w-0 text-sm leading-snug">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-green/15 border border-green/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-green-dark">
                Oficiálně v Chrome Web Store
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Chrome · Edge · Brave · Zdarma
              </span>
            </div>

            {offerName && hasCashback && normalizedCashback ? (
              <p className="text-slate-700 text-xs sm:text-sm">
                Nechcete u <strong className="text-navy">{offerName}</strong> přijít o{" "}
                <strong className="text-green-dark">{normalizedCashback}</strong>?{" "}
                <strong className="text-navy">ZISKLY Asistent</strong> vás upozorní přímo na
                e-shopu jedním kliknutím.
              </p>
            ) : offerName && mode === "coupons" ? (
              <p className="text-slate-700 text-xs sm:text-sm">
                Přidejte si zdarma <strong className="text-navy">ZISKLY Asistenta</strong> — při
                návštěvě <strong className="text-navy">{offerName}</strong> vám připomene aktuální
                slevové kódy a akce přímo v prohlížeči.
              </p>
            ) : (
              <p className="text-slate-700 text-xs sm:text-sm">
                Už nikdy nezapomeňte na cashback ani kupón. Přidejte si{" "}
                <strong className="text-navy">ZISKLY Asistenta</strong> a nechávejte si odměny
                hlídat automaticky v 900+ e-shopech.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 pl-12 sm:pl-0">
          <a
            href={CHROME_WEB_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-extrabold text-white hover:bg-navy-light transition-colors whitespace-nowrap shadow-xs"
          >
            Přidat do Chrome
            <span aria-hidden="true" className="text-green-light">
              →
            </span>
          </a>
          <Link
            href="/rozsireni"
            className="text-xs font-semibold text-slate-600 hover:text-navy underline underline-offset-2 whitespace-nowrap transition-colors"
          >
            Více info
          </Link>
        </div>
      </div>
    </aside>
  );
}

interface ExtensionSidebarCardProps {
  offerName: string;
  cashbackLabel?: string | null;
  mode: "cashback" | "coupons";
  customTitle?: string;
  customDescription?: string;
}

export function ExtensionSidebarCard({
  offerName,
  cashbackLabel,
  mode,
  customTitle,
  customDescription,
}: ExtensionSidebarCardProps) {
  const hasCashback = mode === "cashback" && Boolean(cashbackLabel);
  const normalizedCashback = cashbackLabel
    ? /^cashback|^ziskly/i.test(cashbackLabel)
      ? cashbackLabel
      : `cashback ${cashbackLabel}`
    : null;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy via-navy-light to-[#0F2420] border border-green/35 p-4 text-white shadow-md">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 h-24 w-24 rounded-full bg-green/20 blur-2xl"
      />
      <div className="relative">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green/20 border border-green/35 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-green-light">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="4" />
              <path d="M21.17 8H12" />
              <path d="M3.95 6.06 8.54 14" />
              <path d="M10.88 21.94 15.46 14" />
            </svg>
            Chrome Web Store
          </span>
          <span className="text-[10px] font-semibold text-slate-300">Zdarma</span>
        </div>

        <h2 className="text-sm font-extrabold text-white leading-snug">
          {customTitle ||
            (hasCashback
              ? `Nepropásněte odměnu u ${offerName}`
              : `Hlídejte si slevy na ${offerName}`)}
        </h2>

        <p className="mt-1 text-xs text-slate-300 leading-relaxed">
          {customDescription ? (
            customDescription
          ) : hasCashback && normalizedCashback ? (
            <>
              <strong className="text-white">ZISKLY Asistent</strong> vám připomene{" "}
              <strong className="text-amber-300">{normalizedCashback}</strong> přímo v e-shopu 1
              kliknutím.
            </>
          ) : (
            <>
              <strong className="text-white">ZISKLY Asistent</strong> připomene ověřené kódy a akce
              přímo v prohlížeči.
            </>
          )}
        </p>

        <div className="mt-3 flex items-center gap-2.5">
          <a
            href={CHROME_WEB_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-navy hover:bg-green-light transition-colors shadow-xs whitespace-nowrap"
          >
            Přidat do Chrome
            <span aria-hidden="true">→</span>
          </a>
          <Link
            href="/rozsireni"
            className="shrink-0 text-[11px] font-semibold text-slate-300 hover:text-white underline underline-offset-2 transition-colors"
          >
            Info
          </Link>
        </div>
        <p className="mt-2 text-[10px] text-slate-400">
          Funguje v Chrome, Edge i Brave · Žádné sledování historie
        </p>
      </div>
    </div>
  );
}
