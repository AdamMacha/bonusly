"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { OfferLogo } from "./offer-logo";

interface SearchOffer {
  slug: string;
  name: string;
  bonus?: string | null;
  promoCode?: string | null;
  logo?: string | null;
  rating?: number | null;
  cashbackAllowed?: boolean;
  userCashbackLabel?: string | null;
  category: { name: string };
}

interface SearchArticle {
  slug: string;
  title: string;
  category: { name: string };
}

interface SearchResults {
  offers: SearchOffer[];
  articles: SearchArticle[];
  totalOffers: number;
  totalArticles: number;
}

const QUICK_SEARCH_CHIPS = [
  "Answear",
  "Lelosi",
  "Bauer",
  "Lidl",
  "Čedok",
  "Banky",
  "Investice",
  "Pojištění",
];

const EMPTY_RESULTS: SearchResults = {
  offers: [],
  articles: [],
  totalOffers: 0,
  totalArticles: 0,
};

export function Search() {
  const [query, setQuery] = useState("");
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);

  const queryCacheRef = useRef<Map<string, SearchResults>>(new Map());
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Globální klávesová zkratka Cmd/Ctrl + K, Escape a custom event z mobilní navigace
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    const handleOpenSearch = () => setIsOpen(true);

    document.addEventListener("keydown", handleGlobalKeyDown);
    window.addEventListener("ziskly:open-search", handleOpenSearch);
    return () => {
      document.removeEventListener("keydown", handleGlobalKeyDown);
      window.removeEventListener("ziskly:open-search", handleOpenSearch);
    };
  }, [isOpen]);

  // Fokus na input a zamknutí scrollu pozadí při otevřeném modalu
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const trimmed = query.trim();

  // Živý našeptávač s okamžitým loading feedbackem, klientskou keší a AbortControllerem
  useEffect(() => {
    if (!isOpen) return;

    const cacheKey = trimmed.toLowerCase();
    const cached = queryCacheRef.current.get(cacheKey);
    if (cached) {
      setResults(cached);
      setLoadedQuery(trimmed);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }

    // Okamžitě zobrazíme loading kolečko + skeleton ještě během debounce (žádné „zamrznutí“)
    setLoading(true);
    setActiveIndex(-1);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const url = trimmed
          ? `/api/search?q=${encodeURIComponent(trimmed)}`
          : "/api/search";
        const res = await fetch(url, { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          const parsed: SearchResults = {
            offers: Array.isArray(data.offers) ? data.offers : [],
            articles: Array.isArray(data.articles) ? data.articles : [],
            totalOffers:
              typeof data.totalOffers === "number"
                ? data.totalOffers
                : Array.isArray(data.offers)
                  ? data.offers.length
                  : 0,
            totalArticles:
              typeof data.totalArticles === "number"
                ? data.totalArticles
                : Array.isArray(data.articles)
                  ? data.articles.length
                  : 0,
          };
          queryCacheRef.current.set(cacheKey, parsed);
          setResults(parsed);
          setLoadedQuery(trimmed);
        }
      } catch {
        // Ignore aborted fetch
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, trimmed ? 160 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, isOpen]);

  const flatItems = useMemo(() => {
    const items: Array<{ href: string; key: string }> = [];
    for (const o of results.offers) {
      items.push({ href: `/nabidky/${o.slug}`, key: `offer-${o.slug}` });
    }
    for (const a of results.articles) {
      items.push({ href: `/blog/${a.slug}`, key: `article-${a.slug}` });
    }
    return items;
  }, [results]);

  const closeSearch = useCallback(() => {
    setIsOpen(false);
    setQuery("");
    setActiveIndex(-1);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && flatItems[activeIndex]) {
      router.push(flatItems[activeIndex].href);
      closeSearch();
      return;
    }
    if (trimmed) {
      router.push(`/hledani?q=${encodeURIComponent(trimmed)}`);
      closeSearch();
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (flatItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? flatItems.length - 1 : prev - 1
      );
    }
  };

  // Udrží klávesnicí vybranou položku viditelnou v scroll kontejneru
  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-search-idx="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  // Zobrazíme skeleton vždy, když se načítá nový dotaz (nikdy staré výsledky pod novým nadpisem!)
  const isFetchingNewQuery = loading && loadedQuery !== trimmed;
  const hasResults = results.offers.length > 0 || results.articles.length > 0;
  const totalMatches = results.totalOffers + results.totalArticles;
  const hasMoreResults =
    Boolean(trimmed) &&
    (results.totalOffers > results.offers.length ||
      results.totalArticles > results.articles.length);

  return (
    <>
      {/* Moderní spouštěč vyhledávání v navigaci */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="group inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-slate-300 hover:bg-white/[0.11] hover:text-white hover:border-green/45 transition-all cursor-pointer whitespace-nowrap"
        aria-label="Hledat obchody, cashback a kódy"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
          aria-hidden="true"
          className="w-4 h-4 shrink-0 text-slate-300 group-hover:text-green transition-colors"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
          />
        </svg>
        <span className="hidden xl:inline text-xs font-medium text-slate-300 group-hover:text-white">
          Hledat obchod, kód…
        </span>
        <kbd className="hidden xl:inline-flex items-center rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-300">
          ⌘K
        </kbd>
      </button>

      {isOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Vyhledávání obchodů, cashbacku a článků"
            className="fixed inset-0 z-[100] flex items-start justify-center bg-navy/75 backdrop-blur-md px-3 sm:px-4 pt-12 sm:pt-20 animate-fade-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsOpen(false);
            }}
          >
            <div className="w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_70px_-15px_rgba(11,18,32,0.55)] ring-1 ring-white/20 overflow-hidden">
              {/* Horní lišta s vyhledávacím polem a okamžitým loading kolečkem */}
              <search>
                <form
                  onSubmit={handleSubmit}
                  className="relative flex items-center gap-3 px-4 sm:px-5 py-3.5 sm:py-4 bg-white"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center">
                    {loading ? (
                      <progress
                        aria-label="Vyhledávám"
                        className="ziskly-spinner"
                      />
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2.2}
                        stroke="currentColor"
                        aria-hidden="true"
                        className="w-5 h-5 text-green-dark"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                        />
                      </svg>
                    )}
                  </div>

                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleInputKeyDown}
                    placeholder="Hledejte obchod, značku, banku nebo kód (např. Answear, Lidl, Čedok)…"
                    className="w-full bg-transparent text-sm sm:text-base font-medium text-navy placeholder:text-slate-400 focus:outline-none focus-visible:outline-none"
                    aria-label="Vyhledávání obchodů a článků"
                    autoComplete="off"
                    spellCheck={false}
                  />

                  <div className="flex items-center gap-1.5 shrink-0">
                    {query && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery("");
                          inputRef.current?.focus();
                        }}
                        aria-label="Vymazat hledaný výraz"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-navy transition-colors cursor-pointer"
                      >
                        <svg
                          className="w-3.5 h-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.4}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      aria-label="Zavřít vyhledávání"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-navy transition-colors cursor-pointer"
                    >
                      <span className="hidden sm:inline font-mono">Esc</span>
                      <svg
                        className="w-3.5 h-3.5 sm:hidden"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  </div>
                </form>
              </search>

              {/* Tenký animovaný loading pruh nebo čistá dělicí linka */}
              {loading ? (
                <div className="ziskly-search-bar-loader" aria-hidden="true" />
              ) : (
                <div className="h-px bg-slate-200/80" />
              )}

              {/* Rychlé návrhy při prázdném poli */}
              {!trimmed && (
                <div className="px-4 sm:px-5 py-2.5 bg-slate-50/80 border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                    Často hledané:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {QUICK_SEARCH_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setQuery(chip);
                          inputRef.current?.focus();
                        }}
                        className="rounded-full border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-green/50 hover:bg-emerald-50/60 hover:text-navy transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Stavová hlavička sekce */}
              <div
                aria-live="polite"
                className="px-4 sm:px-5 py-2 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between gap-2"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {isFetchingNewQuery
                    ? `Vyhledávám „${trimmed || "nabídky"}“…`
                    : trimmed
                      ? `Výsledky pro „${trimmed}“ (${totalMatches})`
                      : "Nejoblíbenější partneři"}
                </span>
                {loading && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-green-dark">
                    <span className="h-1.5 w-1.5 rounded-full bg-green animate-ping" />
                    Načítám…
                  </span>
                )}
              </div>

              {/* Tělo výsledků / Loading skeleton */}
              <div
                ref={listRef}
                className="max-h-[58vh] min-h-[220px] overflow-y-auto py-2"
              >
                {isFetchingNewQuery ? (
                  <div className="px-3 sm:px-4 py-2 space-y-2">
                    <div className="flex items-center justify-center gap-2.5 py-2 text-xs font-semibold text-slate-500">
                      <progress
                        aria-label="Načítám výsledky"
                        className="ziskly-spinner"
                      />
                      <span>Prohledávám ověřené obchody, cashback a kupóny…</span>
                    </div>
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-3 animate-pulse"
                      >
                        <div className="h-9 w-16 rounded-lg bg-slate-200/80 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 w-1/3 rounded bg-slate-200/90" />
                          <div className="h-2.5 w-1/2 rounded bg-slate-200/60" />
                        </div>
                        <div className="h-5 w-20 rounded-full bg-slate-200/80 shrink-0" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    {results.offers.length > 0 && (
                      <div className="px-2 sm:px-3 space-y-1">
                        {results.offers.map((offer, idx) => {
                          const isActive = activeIndex === idx;
                          const hasCashback =
                            offer.cashbackAllowed && Boolean(offer.userCashbackLabel);

                          return (
                            <Link
                              key={offer.slug}
                              href={`/nabidky/${offer.slug}`}
                              data-search-idx={idx}
                              onClick={closeSearch}
                              onMouseEnter={() => setActiveIndex(idx)}
                              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all ${
                                isActive
                                  ? "bg-emerald-50/85 ring-1 ring-green/35 shadow-2xs"
                                  : "hover:bg-slate-50"
                              }`}
                            >
                              <OfferLogo
                                logo={offer.logo}
                                name={offer.name}
                                size="search"
                                alt={offer.name}
                                fallback="plain"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-bold text-navy group-hover:text-green-dark transition-colors truncate">
                                    {offer.name}
                                  </p>
                                  <span className="hidden sm:inline text-[11px] text-slate-400 truncate">
                                    · {offer.category.name}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 truncate mt-0.5">
                                  {offer.bonus || offer.category.name}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {offer.promoCode && (
                                  <span className="hidden sm:inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                                    {offer.promoCode}
                                  </span>
                                )}
                                {hasCashback && (
                                  <span className="inline-flex items-center rounded-full bg-navy px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                                    {offer.userCashbackLabel}
                                  </span>
                                )}
                                <svg
                                  className={`w-4 h-4 transition-transform ${
                                    isActive
                                      ? "text-green-dark translate-x-0.5"
                                      : "text-slate-300 group-hover:text-slate-500"
                                  }`}
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M9 5l7 7-7 7"
                                  />
                                </svg>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}

                    {results.articles.length > 0 && (
                      <div className="mt-3 pt-2 border-t border-slate-100 px-2 sm:px-3">
                        <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Články a návody
                        </div>
                        <div className="space-y-0.5">
                          {results.articles.map((article, aIdx) => {
                            const flatIdx = results.offers.length + aIdx;
                            const isActive = activeIndex === flatIdx;
                            return (
                              <Link
                                key={article.slug}
                                href={`/blog/${article.slug}`}
                                data-search-idx={flatIdx}
                                onClick={closeSearch}
                                onMouseEnter={() => setActiveIndex(flatIdx)}
                                className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 transition-colors ${
                                  isActive
                                    ? "bg-emerald-50/85 ring-1 ring-green/35"
                                    : "hover:bg-slate-50"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-semibold text-navy line-clamp-1">
                                    {article.title}
                                  </p>
                                  <span className="text-[11px] text-slate-400">
                                    {article.category.name}
                                  </span>
                                </div>
                                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                  Článek
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {!loading && !hasResults && trimmed && (
                      <div className="px-6 py-10 text-center">
                        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                            />
                          </svg>
                        </div>
                        <p className="text-sm font-bold text-navy">
                          Pro „{trimmed}“ jsme nic nenašli
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Zkuste zkrátit výraz nebo vyberte některý z oblíbených dotazů:
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                          {["Answear", "Lelosi", "Lidl", "Banky", "Investice"].map(
                            (tip) => (
                              <button
                                key={tip}
                                type="button"
                                onClick={() => {
                                  setQuery(tip);
                                  inputRef.current?.focus();
                                }}
                                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-navy hover:border-green hover:bg-emerald-50 transition-colors cursor-pointer"
                              >
                                {tip}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Moderní command-palette patička */}
              <div className="border-t border-slate-100 bg-slate-50/90 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
                <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 shadow-2xs">
                      ↑↓
                    </kbd>
                    výběr
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 shadow-2xs">
                      ↵
                    </kbd>
                    otevřít
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 shadow-2xs">
                      Esc
                    </kbd>
                    zavřít
                  </span>
                </div>

                {trimmed && hasResults ? (
                  <Link
                    href={`/hledani?q=${encodeURIComponent(trimmed)}`}
                    prefetch={false}
                    onClick={closeSearch}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-green-dark hover:text-green transition-colors"
                  >
                    {hasMoreResults
                      ? `Zobrazit všech ${totalMatches} výsledků →`
                      : "Otevřít stránku výsledků →"}
                  </Link>
                ) : (
                  <Link
                    href="/nabidky"
                    prefetch={false}
                    onClick={closeSearch}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-navy transition-colors"
                  >
                    Procházet celý katalog →
                  </Link>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
