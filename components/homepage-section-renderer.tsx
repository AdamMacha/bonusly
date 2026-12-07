import Link from "next/link";
import { OfferLogo } from "@/components/offer-logo";
import { CopyCodeButton } from "@/components/copy-code-button";
import { DealRevealButton } from "@/components/deal-reveal-button";
import { formatPromoValidUntil } from "@/lib/date";
import { getSafePromoBadge, sanitizeCodeFromCopy } from "@/lib/promo-display";
import type { ResolvedHomepageSection } from "@/lib/homepage-sections";

function getGridColsClass(columns: number, sectionType: string): string {
  if (sectionType === "promo_cards") {
    if (columns === 3) return "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
    return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
  }
  if (sectionType === "spotlight_cards") {
    if (columns === 3) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
    return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
  }
  if (sectionType === "store_directory") {
    if (columns === 4) return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
    if (columns === 6) return "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";
    return "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";
  }
  // store_grid
  if (columns === 3) return "grid-cols-2 sm:grid-cols-3";
  if (columns === 4) return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
  if (columns === 5) return "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";
  return "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";
}

function getSectionBgClass(bgStyle: string): string {
  if (bgStyle === "slate") {
    return "bg-slate-50/90 border-b border-slate-200/70";
  }
  if (bgStyle === "sky") {
    return "bg-gradient-to-b from-sky-50/75 via-white to-white border-b border-slate-200/70";
  }
  return "bg-white border-b border-slate-200/70";
}

function getCompactBadge(offer: ResolvedHomepageSection["offers"][number]): {
  label: string;
  isCashback: boolean;
} {
  const isCashback = offer.cashbackAllowed && Boolean(offer.userCashbackLabel);
  if (isCashback) {
    return { label: offer.userCashbackLabel!, isCashback: true };
  }
  if (offer.slug === "raiffeisenbank") {
    return { label: "Bonus až 3 000 Kč", isCashback: false };
  }
  if (offer.slug === "revolut") {
    return { label: "Odměna 500 Kč", isCashback: false };
  }
  if (offer.slug === "blue-style") {
    return { label: "Last Minute až -64 %", isCashback: false };
  }
  if (offer.slug === "fischer" || offer.slug === "eximtours") {
    return { label: "First & Last Minute", isCashback: false };
  }
  if (offer.promoCode) {
    return { label: `Kód ${offer.promoCode}`, isCashback: false };
  }
  if (offer.bonus) {
    return { label: offer.bonus, isCashback: false };
  }
  if (offer._count.promos > 0) {
    return {
      label: `${offer._count.promos} ${offer._count.promos === 1 ? "akce" : offer._count.promos < 5 ? "akce" : "akcí"}`,
      isCashback: false,
    };
  }
  return { label: "Ověřený obchod", isCashback: false };
}

export function HomepageSectionRenderer({
  resolved,
  index,
}: {
  resolved: ResolvedHomepageSection;
  index: number;
}) {
  const { section, offers, promos } = resolved;

  const isEmpty =
    section.sectionType === "promo_cards"
      ? promos.length === 0
      : offers.length === 0;
  if (isEmpty) return null;

  const bgClass = getSectionBgClass(section.bgStyle);
  const deferredClass = index >= 3 ? "home-section-deferred" : "";
  const gridCols = getGridColsClass(section.columns, section.sectionType);

  return (
    <section className={`${bgClass} ${deferredClass}`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-9 lg:py-12">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            {section.badge && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/[0.06] border border-navy/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-navy/85 mb-1.5">
                {section.badge}
              </span>
            )}
            <h2 className="text-xl sm:text-2xl font-extrabold text-navy tracking-tight">
              {section.title}
            </h2>
            {section.subtitle && (
              <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                {section.subtitle}
              </p>
            )}
          </div>
          {section.ctaLabel && section.ctaHref && (
            <Link
              href={section.ctaHref}
              className="inline-flex items-center gap-1 text-sm font-semibold text-green-dark hover:text-green transition-colors whitespace-nowrap"
            >
              {section.ctaLabel}
            </Link>
          )}
        </div>

        {/* 1. PROMO CARDS (KupónMat-inspired ticket cards) */}
        {section.sectionType === "promo_cards" && (
          <div className={`grid ${gridCols} gap-4`}>
            {promos.map((promo) => {
              const safeBadge = getSafePromoBadge(promo.badge, promo.code);
              const validity = formatPromoValidUntil(promo.validUntil);
              return (
                <article
                  key={promo.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs hover:border-green/45 hover:shadow-md transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <Link
                        href={`/nabidky/${promo.offer.slug}`}
                        className="flex items-center gap-2 min-w-0 group"
                      >
                        <OfferLogo
                          logo={promo.offer.logo}
                          name={promo.offer.name}
                          size="search"
                        />
                        <span className="text-xs font-bold text-slate-700 group-hover:text-navy transition-colors truncate">
                          {promo.offer.name}
                        </span>
                      </Link>
                      {promo.code ? (
                        <span className="inline-flex shrink-0 items-center rounded-md bg-green/15 border border-green/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-green-dark">
                          Kód
                        </span>
                      ) : safeBadge ? (
                        <span className="inline-flex shrink-0 items-center rounded-md bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-800 max-w-[110px] truncate">
                          {safeBadge}
                        </span>
                      ) : null}
                    </div>

                    <h3 className="text-sm font-bold text-navy leading-snug line-clamp-2 min-h-[2.5rem]">
                      <Link
                        href={`/nabidky/${promo.offer.slug}`}
                        className="hover:text-green-dark transition-colors"
                      >
                        {sanitizeCodeFromCopy(promo.title, promo.code)}
                      </Link>
                    </h3>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {promo.offer.cashbackAllowed && promo.offer.userCashbackLabel && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          + {promo.offer.userCashbackLabel}
                        </span>
                      )}
                      {validity?.urgencyLabel ? (
                        <span className="inline-flex items-center rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                          {validity.urgencyLabel}
                        </span>
                      ) : validity && !validity.isLongTerm ? (
                        <span className="text-[11px] text-slate-400">
                          Do <time dateTime={validity.iso}>{validity.label}</time>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Dashed ticket divider */}
                  <div className="mt-3.5 pt-3 border-t border-dashed border-slate-200 flex items-center justify-between gap-2">
                    {promo.code ? (
                      <CopyCodeButton
                        code={promo.code}
                        offerSlug={promo.offer.slug}
                        offerName={promo.offer.name}
                        offerLogo={promo.offer.logo}
                        promoTitle={promo.title}
                        cashbackLabel={
                          promo.offer.cashbackAllowed
                            ? promo.offer.userCashbackLabel
                            : null
                        }
                        revealUrl={`/go/promo/${promo.trackingSlug}`}
                        revealId={`home-${section.key}-${promo.trackingSlug}`}
                        className="w-full"
                      />
                    ) : (
                      <>
                        <Link
                          href={`/nabidky/${promo.offer.slug}`}
                          className="text-xs font-semibold text-slate-500 hover:text-navy"
                        >
                          Detail →
                        </Link>
                        <DealRevealButton
                          offerSlug={promo.offer.slug}
                          offerName={promo.offer.name}
                          offerLogo={promo.offer.logo}
                          promoTitle={promo.title}
                          promoNote={promo.description}
                          cashbackLabel={
                            promo.offer.cashbackAllowed
                              ? promo.offer.userCashbackLabel
                              : null
                          }
                          revealUrl={`/go/promo/${promo.trackingSlug}`}
                          revealId={`home-${section.key}-${promo.trackingSlug}`}
                          label="Získat slevu"
                          hasCashback={promo.offer.cashbackAllowed}
                          gaLocation={`home_${section.key}`}
                          size="sm"
                        />
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* 2. COMPACT STORE GRID (KupónMat 6-col logo tiles — high density, super clean) */}
        {section.sectionType === "store_grid" && (
          <div className={`grid ${gridCols} gap-3`}>
            {offers.map((offer) => {
              const badge = getCompactBadge(offer);
              return (
                <Link
                  key={offer.id}
                  href={`/nabidky/${offer.slug}`}
                  className="group flex flex-col items-center justify-between rounded-xl border border-slate-200/90 bg-white px-3 py-3.5 text-center shadow-2xs hover:border-green/45 hover:shadow-md hover:-translate-y-0.5 transition-all"
                >
                  <div className="h-11 w-full flex items-center justify-center mb-2">
                    <OfferLogo logo={offer.logo} name={offer.name} size="card" />
                  </div>
                  <span className="text-xs font-bold text-navy group-hover:text-green-dark transition-colors line-clamp-1 w-full">
                    {offer.name}
                  </span>
                  <span
                    className={
                      badge.isCashback
                        ? "mt-2 inline-flex max-w-full items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[10px] font-bold text-amber-300 truncate"
                        : "mt-2 inline-flex max-w-full items-center rounded-full bg-green/15 px-2.5 py-0.5 text-[10px] font-bold text-green-dark truncate"
                    }
                  >
                    {badge.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}

        {/* 3. STORE PILLS (Compact wrapping SEO pills — KuponMat style) */}
        {section.sectionType === "store_pills" && (
          <div className="flex flex-wrap gap-2">
            {offers.map((offer) => {
              const hasCashback =
                offer.cashbackAllowed && Boolean(offer.userCashbackLabel);
              return (
                <Link
                  key={offer.id}
                  href={`/nabidky/${offer.slug}`}
                  className="group inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-navy shadow-2xs hover:border-green/50 hover:bg-emerald-50/40 hover:text-green-dark transition-all"
                >
                  <span>{offer.name}</span>
                  {hasCashback ? (
                    <span className="rounded-full bg-navy/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 group-hover:bg-green/15 group-hover:text-green-dark">
                      {offer.userCashbackLabel!.replace(/^Cashback\s+/i, "")}
                    </span>
                  ) : offer.promoCode ? (
                    <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      kód
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        )}

        {/* 4. STORE DIRECTORY (5-col dense clean white card — 100+ unique brands!) */}
        {section.sectionType === "store_directory" && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs">
            <div className={`grid ${gridCols} gap-x-5 gap-y-2.5`}>
              {offers.map((offer) => {
                const shortCb =
                  offer.cashbackAllowed && offer.userCashbackLabel
                    ? offer.userCashbackLabel.replace(/^Cashback\s+/i, "")
                    : null;
                return (
                  <Link
                    key={offer.id}
                    href={`/nabidky/${offer.slug}`}
                    className="group flex items-center justify-between gap-2 py-0.5 text-xs sm:text-[13px] text-slate-700 hover:text-green-dark transition-colors min-w-0"
                  >
                    <span className="font-medium group-hover:font-semibold truncate">
                      {offer.name}
                    </span>
                    {shortCb && (
                      <span className="shrink-0 text-[10px] font-bold text-emerald-700/80 group-hover:text-emerald-700 tabular-nums">
                        {shortCb}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. SPOTLIGHT CARDS (Rich 4-col cards with description & CTA) */}
        {section.sectionType === "spotlight_cards" && (
          <>
            <div className={`grid ${gridCols} gap-4`}>
              {offers.map((offer) => {
                const hasCashback =
                  offer.cashbackAllowed && Boolean(offer.userCashbackLabel);
                const badge = getCompactBadge(offer);
                return (
                  <article
                    key={offer.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:border-green/45 hover:shadow-md transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <Link
                          href={`/nabidky/${offer.slug}`}
                          className="flex items-center gap-2.5 min-w-0 group"
                        >
                          <OfferLogo
                            logo={offer.logo}
                            name={offer.name}
                            size="search"
                          />
                          <h3 className="text-sm font-extrabold text-navy group-hover:text-green-dark transition-colors truncate">
                            {offer.name}
                          </h3>
                        </Link>
                      </div>

                      <div className="mb-2.5">
                        {hasCashback ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300 shadow-xs">
                            <span aria-hidden="true">💰</span>{" "}
                            {offer.userCashbackLabel}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-green/15 px-2.5 py-0.5 text-[11px] font-bold text-green-dark">
                            {badge.label}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {offer.shortDescription}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <Link
                        href={`/nabidky/${offer.slug}`}
                        className="text-xs font-semibold text-slate-500 hover:text-navy transition-colors"
                      >
                        Recenze a tipy →
                      </Link>
                      <DealRevealButton
                        offerSlug={offer.slug}
                        offerName={offer.name}
                        offerLogo={offer.logo}
                        promoTitle={
                          offer.bonus
                            ? `${offer.name}: ${offer.bonus}`
                            : `Aktuální nabídka ${offer.name}`
                        }
                        promoNote={offer.bonusDescription}
                        cashbackLabel={
                          hasCashback ? offer.userCashbackLabel : null
                        }
                        revealUrl={`/go/${offer.trackingSlug}`}
                        revealId={`home-spotlight-${section.key}-${offer.slug}`}
                        label="Zobrazit nabídku"
                        categorySlug={offer.category.slug}
                        hasCashback={offer.cashbackAllowed}
                        gaLocation={`home_${section.key}`}
                        size="sm"
                      />
                    </div>
                  </article>
                );
              })}
            </div>

            {section.key === "travel-spotlight" && (
              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-500 mr-1">
                  Srovnání CK 2026:
                </span>
                <Link
                  href="/porovnani/cedok-vs-eximtours"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-navy hover:border-green/40 hover:text-green-dark transition-colors"
                >
                  Čedok vs. EXIM tours →
                </Link>
                <Link
                  href="/porovnani/cedok-vs-fischer"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-navy hover:border-green/40 hover:text-green-dark transition-colors"
                >
                  Čedok vs. FISCHER →
                </Link>
                <Link
                  href="/porovnani/cedok-vs-blue-style"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-navy hover:border-green/40 hover:text-green-dark transition-colors"
                >
                  Čedok vs. Blue Style →
                </Link>
                <Link
                  href="/porovnani/fischer-vs-blue-style"
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-navy hover:border-green/40 hover:text-green-dark transition-colors"
                >
                  FISCHER vs. Blue Style →
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
