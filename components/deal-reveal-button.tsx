"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { OfferLogo } from "./offer-logo";
import { trackAffiliateClick } from "@/lib/analytics";

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getAkceSearchParam(): string | null {
  return new URLSearchParams(window.location.search).get("akce");
}

function getServerAkceSearchParam(): string | null {
  return null;
}

export interface DealRevealButtonProps {
  offerSlug: string;
  offerName: string;
  offerLogo?: string | null;
  promoTitle?: string | null;
  promoNote?: string | null;
  cashbackLabel?: string | null;
  /** Affiliate redirect URL (/go/promo/[slug] nebo /go/[slug]) pro automatický cookie drop */
  revealUrl: string;
  /** Jednoznačný identifikátor akce pro otevření modálu v novém tabu (?akce=...) */
  revealId: string;
  label?: string;
  categorySlug?: string;
  hasCashback?: boolean;
  gaLocation?: string;
  size?: "sm" | "md";
  variant?: "primary" | "subtle";
  className?: string;
}

export function DealRevealButton({
  offerSlug,
  offerName,
  offerLogo,
  promoTitle,
  promoNote,
  cashbackLabel,
  revealUrl,
  revealId,
  label = "Získat slevu",
  categorySlug,
  hasCashback,
  gaLocation = "deal_reveal",
  size = "md",
  variant = "primary",
  className = "",
}: DealRevealButtonProps) {
  const effectiveRevealId = revealId.toLowerCase().replace(/[^a-z0-9_-]+/g, "-");

  const urlAkce = useSyncExternalStore(
    subscribeToLocation,
    getAkceSearchParam,
    getServerAkceSearchParam
  );
  const isUrlMatch = urlAkce === effectiveRevealId;

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [dismissedUrlModal, setDismissedUrlModal] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const modalOpen = manualModalOpen || (isUrlMatch && !dismissedUrlModal);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modalOpen && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Fallback pokud dialog není připojen v DOM
      }
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  // Safari fallback pro light-dismiss kliknutím mimo dialog (modern-web-guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !modalOpen) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setManualModalOpen(false);
      setDismissedUrlModal(true);
      if (typeof window !== "undefined") {
        const current = new URL(window.location.href);
        if (current.searchParams.get("akce") === effectiveRevealId) {
          current.searchParams.delete("akce");
          window.history.replaceState({}, "", current.pathname + current.search + current.hash);
        }
      }
    };

    const handleBackdropPointerDown = (e: MouseEvent) => {
      if ("closedBy" in HTMLDialogElement.prototype) return;
      const r = dialog.getBoundingClientRect();
      const isOutside =
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom;
      if (isOutside) {
        dialog.close();
      }
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("click", handleBackdropPointerDown);
    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("click", handleBackdropPointerDown);
    };
  }, [modalOpen, effectiveRevealId]);

  /**
   * Tipli-style Deal-Reveal + Affiliate Cookie Drop (pro akce a partnery bez kódu):
   * 1) Otevře aktuální stránku s ?akce=<id> v nové aktivní kartě (vyskočí modál "Kód není potřeba").
   * 2) Původní kartu v pozadí přesměruje na /go/... -> zaloguje klik a zapíše affiliate cookie!
   * 3) Pokud prohlížeč zablokuje novou kartu, otevře modál rovnou zde.
   */
  const handleRevealClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    trackAffiliateClick({
      offerSlug,
      linkUrl: revealUrl,
      offerCategory: categorySlug,
      hasCashback,
      ctaLocation: gaLocation,
    });

    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("akce", effectiveRevealId);
      const openedTab = window.open(nextUrl.toString(), "_blank");

      if (openedTab) {
        window.location.href = revealUrl;
        return;
      }
    } catch {
      // Fallback níže
    }

    setManualModalOpen(true);
  };

  const buttonClasses =
    variant === "subtle"
      ? `inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-navy hover:border-green hover:bg-green/5 hover:text-green-dark transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
          size === "sm" ? "min-h-[36px] px-3 py-1.5 text-xs" : "min-h-[42px] px-4 py-2 text-sm"
        }`
      : `inline-flex items-center justify-center gap-1.5 rounded-xl bg-green font-extrabold text-navy shadow-sm shadow-green/20 hover:bg-green-light hover:shadow-md transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
          size === "sm" ? "min-h-[38px] px-3.5 py-1.5 text-xs" : "min-h-[44px] px-5 py-2.5 text-sm"
        }`;

  return (
    <>
      <a
        href={revealUrl}
        rel="nofollow sponsored noopener"
        onClick={handleRevealClick}
        className={`${buttonClasses} ${className}`}
      >
        <span>{label}</span>
        <svg
          aria-hidden="true"
          className={size === "sm" ? "w-3.5 h-3.5 shrink-0" : "w-4 h-4 shrink-0"}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
          />
        </svg>
      </a>

      {/* Native Top-Layer Deal-Reveal Modal (<dialog>) */}
      {modalOpen && (
        <dialog
          ref={dialogRef}
          {...({ closedby: "any" } as Record<string, string>)}
          aria-labelledby={titleId}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-slate-200 bg-white p-0 text-left shadow-2xl"
        >
          <div className="relative p-6 sm:p-7">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Zavřít okno s nabídkou"
              className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-navy transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
                className="h-5 w-5"
              >
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>

            {/* Brand Header */}
            <div className="flex flex-col items-center text-center">
              <div className="mb-3">
                <OfferLogo logo={offerLogo} name={offerName} size="comparison" />
              </div>

              <span className="inline-flex items-center gap-1 rounded-full bg-green/15 px-3 py-0.5 text-[11px] font-bold text-green-dark mb-2">
                ✓ Sleva aktivována · Kód není potřeba
              </span>

              <h2
                id={titleId}
                className="text-lg sm:text-xl font-extrabold text-navy leading-snug text-balance"
              >
                {promoTitle || `Aktuální akce a výhody u ${offerName}`}
              </h2>

              {promoNote && (
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{promoNote}</p>
              )}
            </div>

            {/* Clean Truthful No-Code-Needed Box */}
            <div className="mt-5 rounded-2xl border-2 border-dashed border-green/60 bg-emerald-50/50 p-4 text-center">
              <p className="text-xs font-extrabold uppercase tracking-wider text-green-dark">
                Kód v košíku není nutný
              </p>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                Otevřeli jsme pro vás ověřenou nabídku přímo na{" "}
                <strong className="text-navy">{offerName}</strong>. Akční ceny a výhody se uplatní
                automaticky bez zadávání kupónu.
              </p>
            </div>

            {/* Primary CTA to Merchant */}
            <a
              href={revealUrl}
              target="_blank"
              rel="nofollow sponsored noopener"
              autoFocus
              className="mt-4 w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-green px-4 py-3 text-sm font-extrabold text-navy shadow-sm hover:bg-green-light transition-colors"
            >
              <span>Pokračovat do obchodu {offerName}</span>
              <span aria-hidden="true">↗</span>
            </a>

            {/* Cashback / +50 Kč Sign-up Upsell */}
            <div className="mt-4 rounded-2xl bg-gradient-to-r from-navy to-emerald-950 p-3.5 text-white">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-300">
                    {cashbackLabel
                      ? `💰 Navíc ${cashbackLabel} zpět!`
                      : "🎁 Získejte +50 Kč vstupní bonus"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                    {cashbackLabel
                      ? "Přihlaste se do BONUSLY před nákupem a získejte i +50 Kč za registraci."
                      : "Založte si zdarma peněženku BONUSLY a sbírejte cashback ze 440+ obchodů."}
                  </p>
                </div>
                <Link
                  href="/prihlaseni"
                  onClick={() => dialogRef.current?.close()}
                  className="shrink-0 rounded-lg bg-amber-300 px-3 py-1.5 text-[11px] font-extrabold text-navy hover:bg-amber-200 transition-colors"
                >
                  +50 Kč →
                </Link>
              </div>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
