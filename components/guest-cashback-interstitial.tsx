"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { fetchClientAuthState, getCachedAuthState } from "@/lib/client-session";
import { trackEvent } from "@/lib/analytics";
import { detectAiSourceFromBrowser, getStoredAiSource } from "@/lib/ai-attribution";

interface GatePayload {
  offerName: string;
  cashbackLabel: string;
  goUrl: string;
  fromDualTab: boolean;
}

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getLocationSearch(): string {
  return window.location.search;
}

function getServerLocationSearch(): string {
  return "";
}

function parseUrlGatePayload(search: string): GatePayload | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  if (params.get("odmena") !== "1") return null;
  const goUrl = params.get("go") || "";
  if (!goUrl.startsWith("/go/")) return null;
  const offerName = params.get("obchod") || "vybraném obchodě";
  const cashbackLabel = params.get("cb") || "cashback";
  return {
    offerName,
    cashbackLabel,
    goUrl,
    fromDualTab: true,
  };
}

function stripGateQueryParams() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("odmena")) return;
  url.searchParams.delete("odmena");
  url.searchParams.delete("obchod");
  url.searchParams.delete("cb");
  url.searchParams.delete("go");
  window.history.replaceState({}, "", url.pathname + url.search + url.hash);
}

/**
 * Tipli-style Guest Click-Out Loss-Aversion Modal + Zero-Cashback Affiliate Capture:
 * - Přihlášeným uživatelům se NIKDY nezobrazuje (jdou rovnou na /go/... se svým userId).
 * - Nepřihlášený uživatel klikne na primární CTA u obchodu s povoleným cashbackem:
 *   1) Původní karta na pozadí se okamžitě přesměruje na /go/... (affiliate cookie uložena!).
 *   2) V popředí se otevře nová karta s varováním "Pozor! Můžete přijít o X % zpět (+50 Kč)".
 *   3) "Chci získat odměnu" -> 1-klik registrace s callbackUrl zpět na /go/... už se SubID uživatele.
 *   4) "Přejít bez odměny" -> zavře popup a uživatel rovnou nakoupí v otevřené kartě e-shopu
 *      (ZISKLY zachytí 100 % affiliate provize bez výplaty cashbacku).
 */
export function GuestCashbackInterstitial() {
  const search = useSyncExternalStore(
    subscribeToLocation,
    getLocationSearch,
    getServerLocationSearch
  );
  const urlPayload = parseUrlGatePayload(search);

  const [fallbackPayload, setFallbackPayload] = useState<GatePayload | null>(null);
  const [dismissedUrlGate, setDismissedUrlGate] = useState(false);
  const isAuthRef = useRef<boolean | null>(getCachedAuthState());
  const actionTakenRef = useRef(false);
  const activePayloadRef = useRef<GatePayload | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const activePayload = fallbackPayload || (dismissedUrlGate ? null : urlPayload);
  const modalOpen = Boolean(activePayload);

  useEffect(() => {
    activePayloadRef.current = activePayload;
  }, [activePayload]);

  // Jednorázové zjištění přihlášení na pozadí (zero SSR cost)
  useEffect(() => {
    fetchClientAuthState().then((auth) => {
      isAuthRef.current = auth;
    });
  }, []);

  // Globální delegovaný posluchač pro primární cashback CTA s data-cashback-gate="true"
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      // Ignorovat modifikátory (Cmd/Ctrl/Shift/střední tlačítko)
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }

      // Pokud je uživatel přihlášený (nebo stav ještě neznáme — v tom případě neblokovat), nezasahovat
      if (isAuthRef.current !== false) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>('a[data-cashback-gate="true"]');
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/go/")) return;

      const offerName = anchor.dataset.offerName || "tomto obchodě";
      const cashbackLabel = anchor.dataset.cashbackLabel || "cashback";
      const offerSlug = anchor.dataset.gaOffer;

      // Návštěvníky z ChatGPT a dalších AI vyhledávačů nezdržujeme modálem před odchodem do obchodu —
      // chtějí uplatnit kód/nabídku ihned, čímž zachytíme affiliate cookie na 1 klik (100 % provize).
      const aiSource =
        detectAiSourceFromBrowser(window.location.search, document.referrer) ||
        getStoredAiSource();
      if (aiSource) {
        trackEvent("guest_cashback_gate_bypassed", {
          offer_slug: offerSlug,
          ai_source: aiSource,
          cta_location: anchor.dataset.gaLocation,
        });
        return;
      }

      e.preventDefault();
      actionTakenRef.current = false;

      let openedTab: Window | null = null;
      try {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set("odmena", "1");
        nextUrl.searchParams.set("obchod", offerName);
        nextUrl.searchParams.set("cb", cashbackLabel);
        nextUrl.searchParams.set("go", href);

        openedTab = window.open(nextUrl.toString(), "_blank");
      } catch {
        openedTab = null;
      }

      trackEvent("guest_cashback_gate_shown", {
        offer_slug: offerSlug,
        cashback_label: cashbackLabel,
        cta_location: anchor.dataset.gaLocation,
        dual_tab: Boolean(openedTab),
      });

      if (openedTab) {
        // Původní tab na pozadí okamžitě zapíše affiliate cookie a otevře e-shop
        window.location.href = href;
        return;
      }

      // Fallback při zablokovaném popupu: otevřít modál přímo v aktuální kartě
      setFallbackPayload({
        offerName,
        cashbackLabel,
        goUrl: href,
        fromDualTab: false,
      });
    };

    document.addEventListener("click", handleDocumentClick);
    return () => document.removeEventListener("click", handleDocumentClick);
  }, []);

  // Synchronizace nativního <dialog> top-layer stavu
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modalOpen && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Fallback
      }
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  // Safari fallback pro light-dismiss kliknutím mimo dialog + cleanup URL
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !modalOpen) return;

    const handleClose = () => {
      const latestPayload = activePayloadRef.current;
      if (!actionTakenRef.current && latestPayload) {
        trackEvent("guest_cashback_gate_dismiss", {
          offer_name: latestPayload.offerName,
          from_dual_tab: latestPayload.fromDualTab,
        });
      }
      actionTakenRef.current = false;
      dialog.returnValue = "";
      setFallbackPayload(null);
      setDismissedUrlGate(true);
      stripGateQueryParams();
    };

    const handleBackdropClick = (e: MouseEvent) => {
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
    dialog.addEventListener("click", handleBackdropClick);
    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("click", handleBackdropClick);
    };
  }, [modalOpen]);

  if (!activePayload) return null;

  const loginHref = `/prihlaseni?callbackUrl=${encodeURIComponent(activePayload.goUrl)}`;

  const handleContinueWithoutReward = () => {
    actionTakenRef.current = true;
    trackEvent("guest_cashback_gate_skip", {
      offer_name: activePayload.offerName,
      go_url: activePayload.goUrl,
      from_dual_tab: activePayload.fromDualTab,
    });

    if (activePayload.fromDualTab) {
      stripGateQueryParams();
      dialogRef.current?.close();
      // Pokud byla tato karta otevřena skriptem, zavření přepne uživatele rovnou na již otevřený e-shop s cookie
      window.close();
      // Pokud prohlížeč window.close() nepovolí, otevřeme cílový affiliate odkaz přímo
      setTimeout(() => {
        if (!window.closed) {
          window.location.href = activePayload.goUrl;
        }
      }, 120);
      return;
    }

    dialogRef.current?.close();
    // V in-app prohlížečích (např. ChatGPT / Safari) může být window.open zablokované;
    // v takovém případě musíme přesměrovat přímo v aktuální kartě, jinak uživatel nikam neodejde.
    const opened = window.open(activePayload.goUrl, "_blank", "noopener");
    if (!opened) {
      window.location.href = activePayload.goUrl;
    }
  };

  return (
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
          aria-label="Zavřít upozornění"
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

        <div className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300/80 px-3 py-1 text-xs font-extrabold text-amber-900 mb-3">
            <span aria-hidden="true">⚠️</span>
            Pozor! Můžete přijít o odměnu
          </span>

          <h2
            id={titleId}
            className="text-xl sm:text-2xl font-extrabold text-navy leading-snug text-balance"
          >
            Získejte{" "}
            <span className="text-green-dark">{activePayload.cashbackLabel}</span> zpět z nákupu v{" "}
            {activePayload.offerName}
          </h2>

          <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
            {activePayload.fromDualTab
              ? `Obchod ${activePayload.offerName} jsme pro vás právě otevřeli v předchozí záložce. Bez přihlášení ale nevíme, komu odměnu připsat.`
              : `Nejste přihlášeni do ZISKLY peněženky — bez přihlášení vám nemůžeme připsat cashback z tohoto nákupu.`}
          </p>
        </div>

        {/* Reward Summary Box */}
        <div className="mt-5 rounded-2xl bg-gradient-to-br from-navy to-emerald-950 p-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Po přihlášení zdarma (20 s)
              </p>
              <p className="mt-0.5 text-base font-extrabold text-white">
                💰 {activePayload.cashbackLabel} + 50 Kč bonus
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-green/20 border border-green/40 px-2.5 py-1 text-[11px] font-bold text-green-light">
              1 klik Googlem
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-300 leading-relaxed">
            Po přihlášení vás ihned přesměrujeme do obchodu {activePayload.offerName} se zapnutým
            měřením odměny.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          <Link
            href={loginHref}
            autoFocus
            onClick={() => {
              actionTakenRef.current = true;
              trackEvent("guest_cashback_gate_signup_click", {
                offer_name: activePayload.offerName,
                cashback_label: activePayload.cashbackLabel,
                from_dual_tab: activePayload.fromDualTab,
              });
              dialogRef.current?.close();
            }}
            className="w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-green px-5 py-3 text-sm sm:text-base font-extrabold text-navy shadow-md shadow-green/25 hover:bg-green-light transition-all"
          >
            <span>Chci získat odměnu (+50 Kč)</span>
            <span aria-hidden="true">→</span>
          </Link>

          <button
            type="button"
            onClick={handleContinueWithoutReward}
            className="w-full inline-flex min-h-[40px] items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-navy transition-colors cursor-pointer"
          >
            Přejít do {activePayload.offerName} bez odměny
          </button>
        </div>
      </div>
    </dialog>
  );
}
