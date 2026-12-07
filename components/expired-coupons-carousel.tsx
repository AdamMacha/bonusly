"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { trackAffiliateClick, trackPromoCodeCopy } from "@/lib/analytics";

export interface ExpiredCouponCardItem {
  id: string;
  title: string;
  description: string | null;
  code: string | null;
  /** Velká tlumená hodnota v hlavičce karty, např. "25 %", "200 Kč", "DOPRAVA", "KÓD" */
  displayValue: string;
  /** Formátované datum ukončení pro sekci Podmínky, např. "26. 11. 2026" */
  expiredDateLabel: string | null;
}

interface ExpiredCouponsCarouselProps {
  offerSlug: string;
  offerName: string;
  offerTrackingSlug: string;
  categorySlug: string;
  hasCashback: boolean;
  items: ExpiredCouponCardItem[];
  /** Skutečný celkový počet starších kódů/akcí v databázi */
  totalCount: number;
  hasCodeItems: boolean;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      return true;
    } catch {
      return false;
    }
  }
}

function getCountSuffix(count: number, hasCodeItems: boolean): string {
  if (hasCodeItems) {
    if (count === 1) return "1 slevový kód";
    if (count >= 2 && count <= 4) return `${count} slevové kódy`;
    return `${count.toLocaleString("cs-CZ")} slevových kódů`;
  }
  if (count === 1) return "1 ukončená akce";
  if (count >= 2 && count <= 4) return `${count} ukončené akce`;
  return `${count.toLocaleString("cs-CZ")} ukončených akcí`;
}

export function ExpiredCouponsCarousel({
  offerSlug,
  offerName,
  offerTrackingSlug,
  categorySlug,
  hasCashback,
  items,
  totalCount,
  hasCodeItems,
}: ExpiredCouponsCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const prevBtnRef = useRef<HTMLButtonElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(items.length > 2);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openTermsId, setOpenTermsId] = useState<string | null>(null);
  const lastSettledIdxRef = useRef<number>(0);

  const syncScrollState = useCallback(
    (announce = false) => {
      const track = trackRef.current;
      if (!track) return;

      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const nextPrev = track.scrollLeft > 8;
      const nextNext = track.scrollLeft < maxScroll - 8;

      // Přesměrování fokusu podle WCAG, pokud právě fokusované tlačítko přestane být aktivní
      if (!nextPrev && document.activeElement === prevBtnRef.current && nextNext) {
        nextBtnRef.current?.focus();
      } else if (!nextNext && document.activeElement === nextBtnRef.current && nextPrev) {
        prevBtnRef.current?.focus();
      }

      setCanScrollPrev(nextPrev);
      setCanScrollNext(nextNext);

      if (announce && track.children.length > 0) {
        const children = Array.from(track.children) as HTMLElement[];
        let nearestIdx = 0;
        let smallestDist = Number.POSITIVE_INFINITY;
        for (let i = 0; i < children.length; i++) {
          const dist = Math.abs(children[i].offsetLeft - track.scrollLeft);
          if (dist < smallestDist) {
            smallestDist = dist;
            nearestIdx = i;
          }
        }
        if (nearestIdx !== lastSettledIdxRef.current) {
          lastSettledIdxRef.current = nearestIdx;
          setStatusAnnouncement(`Kupón ${nearestIdx + 1} z ${items.length}`);
        }
      }
    },
    [items.length]
  );

  useEffect(() => {
    syncScrollState(false);
    const track = trackRef.current;
    if (!track) return;

    let rafId = 0;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const supportsScrollEnd = "onscrollend" in window;

    const handleScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => syncScrollState(false));

      if (!supportsScrollEnd) {
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(() => syncScrollState(true), 140);
      }
    };

    const handleScrollEnd = () => {
      syncScrollState(true);
    };

    const handleResize = () => syncScrollState(false);

    track.addEventListener("scroll", handleScroll, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener("scrollend", handleScrollEnd);
    }
    window.addEventListener("resize", handleResize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (settleTimer) clearTimeout(settleTimer);
      track.removeEventListener("scroll", handleScroll);
      if (supportsScrollEnd) {
        track.removeEventListener("scrollend", handleScrollEnd);
      }
      window.removeEventListener("resize", handleResize);
    };
  }, [syncScrollState]);

  const scrollByStep = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 16 : 280;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({
      left: direction * step,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  const handleCopyCode = async (item: ExpiredCouponCardItem) => {
    if (!item.code) return;
    await copyToClipboard(item.code);
    setCopiedId(item.id);
    trackPromoCodeCopy({ promoCode: item.code, offerSlug });
    setTimeout(() => {
      setCopiedId((prev) => (prev === item.id ? null : prev));
    }, 2200);
  };

  if (items.length === 0) return null;

  const shopUrl = `/go/${offerTrackingSlug}`;

  return (
    <section
      className="mt-10"
      aria-roledescription="carousel"
      aria-labelledby="expired-promos-heading"
    >
      {/* Header + carousel arrows (Tipli-style) */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2
              id="expired-promos-heading"
              className="text-lg sm:text-xl font-extrabold text-navy tracking-tight"
            >
              {hasCodeItems
                ? "Starší slevové kódy k vyzkoušení"
                : "Starší akce a nabídky k vyzkoušení"}
            </h2>
            <span className="text-sm font-medium text-slate-500">
              {getCountSuffix(totalCount, hasCodeItems)}
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 leading-relaxed max-w-2xl">
            Tyto kupóny už oficiálně vypršely, ale některé obchody je nechávají dál funkční.
            Můžete je proto vyzkoušet – možná budou stále platit.
          </p>
        </div>

        {/* Navigation controls */}
        {items.length > 1 && (
          <div className="flex items-center gap-2 shrink-0 pt-0.5">
            <button
              ref={prevBtnRef}
              type="button"
              onClick={() => scrollByStep(-1)}
              disabled={!canScrollPrev}
              aria-label="Předchozí starší kupóny"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
                className="h-5 w-5"
              >
                <path
                  fillRule="evenodd"
                  d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
            <button
              ref={nextBtnRef}
              type="button"
              onClick={() => scrollByStep(1)}
              disabled={!canScrollNext}
              aria-label="Další starší kupóny"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
                className="h-5 w-5"
              >
                <path
                  fillRule="evenodd"
                  d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Horizontal scroll-snap track with subtle right fade mask */}
      <div className="relative">
        <div
          ref={trackRef}
          role="group"
          aria-label={`Starší kupóny pro ${offerName}`}
          className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory overscroll-x-contain touch-manipulation [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, idx) => {
            const isCopied = copiedId === item.id;
            const isTermsOpen = openTermsId === item.id;
            const compactValue = item.displayValue.length <= 5;

            return (
              <article
                key={item.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} z ${items.length}`}
                className="w-[248px] sm:w-[262px] shrink-0 snap-start rounded-[24px] border border-slate-200/90 bg-white p-3.5 shadow-xs hover:border-slate-300 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Diagonal-striped muted grey header box */}
                  <div className="relative h-28 rounded-[16px] border border-slate-200/70 bg-[repeating-linear-gradient(-45deg,#f1f5f9_0px,#f1f5f9_8px,#f8fafc_8px,#f8fafc_16px)] p-3 flex flex-col justify-between overflow-hidden">
                    <div className="flex justify-end">
                      {item.code ? (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(item)}
                          title="Kliknutím zkopírujete kód"
                          aria-label={`Zkopírovat starší slevový kód ${item.code}`}
                          className={`inline-flex items-center gap-1.5 rounded-lg border border-dashed px-2.5 py-1 font-mono text-xs font-bold transition-all cursor-pointer active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green ${
                            isCopied
                              ? "border-green bg-emerald-50 text-green-dark"
                              : "border-slate-300 bg-white/95 text-slate-700 hover:border-green hover:text-navy"
                          }`}
                        >
                          <span className="truncate max-w-[138px]">
                            {isCopied ? "Zkopírováno ✓" : item.code}
                          </span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center rounded-lg border border-dashed border-slate-300/80 bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Ukončeno
                        </span>
                      )}
                    </div>

                    <div className="mt-auto">
                      <span
                        className={`block font-black tracking-tight text-slate-400/95 leading-none ${
                          compactValue ? "text-4xl" : "text-2xl sm:text-[26px]"
                        }`}
                      >
                        {item.displayValue}
                      </span>
                    </div>
                  </div>

                  {/* Description / Title */}
                  <h3 className="mt-3 text-sm font-semibold text-slate-700 leading-snug line-clamp-3 min-h-[3.75rem]">
                    {item.title}
                  </h3>
                </div>

                <div className="mt-3">
                  {/* Affiliate shop link */}
                  <a
                    href={shopUrl}
                    target="_blank"
                    rel="nofollow sponsored noopener"
                    onClick={() =>
                      trackAffiliateClick({
                        offerSlug,
                        linkUrl: shopUrl,
                        offerCategory: categorySlug,
                        hasCashback,
                        ctaLocation: "offer_expired_carousel",
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-navy hover:text-green-dark hover:underline underline-offset-2 transition-colors"
                  >
                    <span>Přejít do obchodu</span>
                    <span aria-hidden="true">→</span>
                  </a>

                  {/* Dashed footer with Podmínky toggle */}
                  <div className="mt-3 pt-2.5 border-t border-dashed border-slate-200">
                    <button
                      type="button"
                      onClick={() => setOpenTermsId(isTermsOpen ? null : item.id)}
                      aria-expanded={isTermsOpen}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-navy transition-colors cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-slate-400"
                      >
                        <path
                          fillRule="evenodd"
                          d="M15 8A7 7 0 1 1 1 8a7 7 0 0 1 14 0ZM9 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM6.75 8a.75.75 0 0 0 0 1.5h.75v1.75a.75.75 0 0 0 1.5 0v-2.5A.75.75 0 0 0 8.25 8h-1.5Z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span>Podmínky</span>
                    </button>

                    {isTermsOpen && (
                      <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 text-[11px] text-slate-600 leading-relaxed space-y-1">
                        <p>
                          {item.code
                            ? `Kód „${item.code}“ zadejte v nákupním košíku na ${offerName}.`
                            : `Akce u partnera ${offerName} nevyžadovala slevový kód.`}
                        </p>
                        {item.description && item.description !== item.title && (
                          <p>{item.description}</p>
                        )}
                        {item.expiredDateLabel && (
                          <p className="text-slate-500">
                            Oficiální platnost skončila dne{" "}
                            <strong className="text-slate-700">{item.expiredDateLabel}</strong>.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Right fade hint when scrollable further */}
        {canScrollNext && (
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute top-0 right-0 bottom-2 w-12 bg-gradient-to-l from-white via-white/75 to-transparent"
          />
        )}
      </div>

      {/* Screen-reader polite status announcement */}
      <p className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </p>
    </section>
  );
}
