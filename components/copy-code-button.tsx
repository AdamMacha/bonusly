"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { OfferLogo } from "./offer-logo";
import { trackPromoCodeCopy } from "@/lib/analytics";

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getKodSearchParam(): string | null {
  return new URLSearchParams(window.location.search).get("kod");
}

function getServerKodSearchParam(): string | null {
  return null;
}

export interface CopyCodeButtonProps {
  code: string;
  offerSlug?: string;
  offerName?: string;
  offerLogo?: string | null;
  promoTitle?: string | null;
  promoNote?: string | null;
  cashbackLabel?: string | null;
  /** Affiliate redirect URL (/go/promo/[slug] nebo /go/[slug]) pro automatické uložení cookie při odhalení kódu */
  revealUrl?: string;
  /** Jednoznačný identifikátor kupónu pro automatické otevření modálu v novém tabu (?kod=...) */
  revealId?: string;
  size?: "sm" | "md";
  className?: string;
  /** Vypne Click-to-Reveal a zobrazí kód rovnou (výchozí: false = Tipli Click-to-Reveal) */
  alwaysRevealed?: boolean;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  }
}

export function CopyCodeButton({
  code,
  offerSlug,
  offerName,
  offerLogo,
  promoTitle,
  promoNote,
  cashbackLabel,
  revealUrl,
  revealId,
  size = "md",
  className = "",
  alwaysRevealed = false,
}: CopyCodeButtonProps) {
  const effectiveRevealUrl =
    revealUrl || (offerSlug ? `/go/${offerSlug}` : undefined);
  const effectiveRevealId =
    revealId || `${offerSlug || "promo"}-${code}`.toLowerCase().replace(/[^a-z0-9_-]+/g, "-");

  const useClickToReveal = !alwaysRevealed && Boolean(effectiveRevealUrl);

  const urlKod = useSyncExternalStore(
    subscribeToLocation,
    getKodSearchParam,
    getServerKodSearchParam
  );
  const isUrlMatch = useClickToReveal && urlKod === effectiveRevealId;

  const [manualRevealed, setManualRevealed] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [dismissedUrlModal, setDismissedUrlModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const revealed = !useClickToReveal || manualRevealed || isUrlMatch;
  const modalOpen = manualModalOpen || (isUrlMatch && !dismissedUrlModal);

  // Krátká náhledová koncovka kódu (poslední 2–3 znaky vykukující za odlepovacím rohem)
  const peekChars = code.length > 4 ? code.slice(-3) : code.slice(-2);

  // Synchronizace nativního <dialog> top-layer stavu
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
      setManualRevealed(true);
      setManualModalOpen(false);
      setDismissedUrlModal(true);
      // Vyčistit ?kod=... z URL po zavření modálu
      if (typeof window !== "undefined") {
        const current = new URL(window.location.href);
        if (current.searchParams.get("kod") === effectiveRevealId) {
          current.searchParams.delete("kod");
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

  const handleCopy = async () => {
    await copyTextToClipboard(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
    trackPromoCodeCopy({ promoCode: code, offerSlug });
  };

  /**
   * Tipli-style Click-to-Reveal + Affiliate Cookie Drop:
   * 1) Otevře aktuální stránku s ?kod=<id> v nové aktivní kartě (kde ihned vyskočí modál s odhaleným kódem).
   * 2) Původní kartu v pozadí přesměruje na /go/promo/... -> okamžitě zapíše affiliate cookie do prohlížeče!
   * 3) Pokud prohlížeč zablokuje novou kartu, plynule otevře modál přímo zde + zkopíruje kód.
   */
  const handleRevealClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const targetHref = e.currentTarget.getAttribute("href") || effectiveRevealUrl;
    if (!targetHref) return;
    e.preventDefault();
    trackPromoCodeCopy({ promoCode: code, offerSlug });
    void copyTextToClipboard(code);

    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("kod", effectiveRevealId);
      const openedTab = window.open(nextUrl.toString(), "_blank");

      if (openedTab) {
        // Původní tab na pozadí provede affiliate přesměrování a uloží cookie u partnera
        window.location.href = targetHref;
        return;
      }
    } catch {
      // Fallback níže
    }

    // Fallback při blokaci popupu: odhalit kód a otevřít modál přímo v aktuální kartě
    setManualRevealed(true);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
    setManualModalOpen(true);
  };

  // Pokud je kód už odhalený (nebo alwaysRevealed), zobrazí klasické zkopírovatelné tlačítko + možnost znovu otevřít modál
  if (revealed) {
    return (
      <>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Zkopírovat slevový kód ${code}`}
          className={`inline-flex items-center gap-2 rounded-xl border-2 border-dashed font-mono font-bold transition-all cursor-pointer active:scale-[0.98] ${
            copied
              ? "border-green bg-green/15 text-green-dark"
              : "border-green/50 bg-white text-navy hover:border-green hover:bg-green/5"
          } ${size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm"} ${className}`}
        >
          <span className="tracking-wider">{code}</span>
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-sans text-[11px] font-bold ${
              copied ? "bg-green text-navy" : "bg-slate-100 text-slate-700"
            }`}
          >
            {copied ? "Zkopírováno ✓" : "Kopírovat"}
          </span>
        </button>

        {/* Native Top-Layer Reveal Modal (<dialog>) */}
        {useClickToReveal && (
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
                aria-label="Zavřít okno s kupónem"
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

              {/* Brand header */}
              <div className="flex flex-col items-center text-center">
                {offerName && (
                  <div className="mb-3">
                    <OfferLogo logo={offerLogo} name={offerName} size="comparison" />
                  </div>
                )}

                <span className="inline-flex items-center gap-1 rounded-full bg-green/15 px-3 py-0.5 text-[11px] font-bold text-green-dark mb-2">
                  ✓ Ověřený slevový kód odhalen
                </span>

                <h2
                  id={titleId}
                  className="text-lg sm:text-xl font-extrabold text-navy leading-snug text-balance"
                >
                  {promoTitle || (offerName ? `Slevový kód pro ${offerName}` : "Váš slevový kód")}
                </h2>

                {promoNote && (
                  <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{promoNote}</p>
                )}
              </div>

              {/* Big Copyable Code Box */}
              <div className="mt-5 rounded-2xl border-2 border-dashed border-green bg-emerald-50/60 p-4 text-center">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Vložte tento kód v košíku e-shopu
                </span>
                <div className="font-mono text-2xl sm:text-3xl font-black tracking-widest text-navy select-all">
                  {code}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  autoFocus
                  className={`mt-3 w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-all cursor-pointer ${
                    copied
                      ? "bg-navy text-green-light"
                      : "bg-green text-navy hover:bg-green-light shadow-sm"
                  }`}
                >
                  {copied ? "✓ Kód zkopírován do schránky" : "📋 Zkopírovat kód"}
                </button>
              </div>

              {/* Primary CTA to Merchant */}
              {effectiveRevealUrl && (
                <a
                  href={effectiveRevealUrl}
                  target="_blank"
                  rel="nofollow sponsored noopener"
                  className="mt-3.5 w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white hover:bg-navy-light transition-colors"
                >
                  <span>
                    Pokračovat do obchodu{offerName ? ` ${offerName}` : ""}
                  </span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}

              {/* High-converting Cashback / +50 Kč Sign-up Upsell */}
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
                        ? "Přihlaste se do ZISKLY před nákupem a získejte i +50 Kč za registraci."
                        : "Založte si zdarma peněženku ZISKLY a sbírejte cashback z 930+ obchodů."}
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

  // Výchozí stav před kliknutím: Tipli-style 3D odlepovací nálepka "Zobrazit kód" s 3D přehnutým rohem
  const svgGradId = `${titleId.replace(/[^a-zA-Z0-9_-]/g, "")}-peel`;
  const isSm = size === "sm";

  return (
    <a
      href={effectiveRevealUrl}
      rel="nofollow sponsored noopener"
      onClick={handleRevealClick}
      aria-label={`Zobrazit slevový kód${offerName ? ` pro ${offerName}` : ""}`}
      className={`group relative inline-flex items-center justify-end overflow-hidden rounded-xl border-[1.5px] border-dashed border-slate-300 bg-white font-sans shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)] transition-all hover:border-green hover:shadow-md active:scale-[0.985] cursor-pointer select-none ${
        isSm ? "h-[40px] min-w-[176px] text-xs" : "h-[46px] min-w-[208px] text-sm"
      } ${className}`}
    >
      {/* Vykukující konec kódu na bílém "podkladu" pod odlepeným rohem */}
      <span
        aria-hidden="true"
        className={`relative z-0 flex h-full items-center justify-end font-mono font-extrabold tracking-wider text-navy transition-colors ${
          isSm ? "pr-3 pl-2 text-[12px]" : "pr-3.5 pl-2.5 text-[13px]"
        }`}
      >
        {peekChars}
      </span>

      {/* Horní 3D odlepovací vrstva (zelená nálepka + zakřivený 3D přehnutý roh se stínem) */}
      <span
        className={`pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center transition-[right] duration-200 ease-out ${
          isSm ? "right-[44px] group-hover:right-[50px]" : "right-[52px] group-hover:right-[58px]"
        }`}
      >
        {/* Hlavní tělo 3D zelené nálepky se šikmým odlepeným okrajem (nahoře o 10 px vlevo oproti spodku — přesně jako Tipli) */}
        <span
          className={`relative flex h-full w-full items-center justify-center gap-1.5 rounded-l-[10px] bg-gradient-to-b from-[#2CE06E] via-[#20C95E] to-[#15AE4E] font-extrabold text-navy shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] ${
            isSm ? "pl-3 pr-6" : "pl-4 pr-7"
          }`}
          style={{
            clipPath: "polygon(0 0, calc(100% - 10px) 0, 100% 100%, 0 100%)",
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
            className={isSm ? "h-3.5 w-3.5 shrink-0 opacity-90" : "h-4 w-4 shrink-0 opacity-90"}
          >
            <path
              fillRule="evenodd"
              d="M4.5 2A2.5 2.5 0 0 0 2 4.5v2.879a2.5 2.5 0 0 0 .732 1.767l7.5 7.5a2.5 2.5 0 0 0 3.536 0l2.878-2.878a2.5 2.5 0 0 0 0-3.536l-7.5-7.5A2.5 2.5 0 0 0 7.38 2H4.5ZM5 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
              clipRule="evenodd"
            />
          </svg>
          <span className="whitespace-nowrap">Zobrazit kód</span>
        </span>

        {/* 3D přehnutý odlepený roh (přesná geometrie 30x46 -> hrana ohybu (20,0)->(30,46) lícuje na pixel s clipPath) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 30 46"
          preserveAspectRatio="none"
          className="absolute top-0 right-0 h-full w-[30px] overflow-visible"
        >
          <defs>
            <linearGradient id={svgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#148F42" />
              <stop offset="55%" stopColor="#0E6F32" />
              <stop offset="100%" stopColor="#095224" />
            </linearGradient>
            <linearGradient id={`${svgGradId}-paper`} x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#0B1220" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#0B1220" stopOpacity="0" />
            </linearGradient>
            <filter id={`${svgGradId}-shadow`} x="-50%" y="-20%" width="200%" height="150%">
              <feDropShadow dx="-2.2" dy="1.5" stdDeviation="2.2" floodColor="#0B1220" floodOpacity="0.3" />
            </filter>
          </defs>
          {/* Jemný stín vržený doprava na bílý podklad s vykukujícím kódem */}
          <path
            d="M20 0 L26 0 L36 46 L30 46 Z"
            fill={`url(#${svgGradId}-paper)`}
          />
          {/* Zakřivený 3D přehnutý cíp nálepky se zaoblenou špičkou (tmavší rub nálepky) */}
          <path
            d="M20 0 L6 23.5 C3.5 27.6 4.8 32.2 9.2 35 L30 46 Z"
            fill={`url(#${svgGradId})`}
            filter={`url(#${svgGradId}-shadow)`}
          />
          {/* Jemný světelný odlesk na hraně ohybu pro plastický 3D efekt */}
          <path
            d="M20 0 L30 46"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="0.9"
            fill="none"
          />
        </svg>
      </span>
    </a>
  );
}
