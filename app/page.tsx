import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Hero } from "@/components/hero";
import { MobileHomeView } from "@/components/mobile-home-view";
import { OfferGrid } from "@/components/offer-grid";
import { CategoryGrid } from "@/components/category-grid";
import { ArticleGrid } from "@/components/article-grid";
import { TrustBadges } from "@/components/trust-badges";
import { NewsletterForm } from "@/components/newsletter-form";
import { CopyCodeButton } from "@/components/copy-code-button";
import { DealRevealButton } from "@/components/deal-reveal-button";
import { CtaButton } from "@/components/cta-button";
import { OfferLogo } from "@/components/offer-logo";
import { JsonLd } from "@/components/json-ld";
import {
  buildCanonical,
  CURATED_COMPARISONS,
  getBaseUrl,
  SOCIAL_LINKS,
} from "@/lib/seo";
import { formatPromoValidUntil } from "@/lib/date";

export const revalidate = 3600;

const canonical = buildCanonical("/");

export const metadata: Metadata = {
  title: {
    absolute: "BONUSLY — Ověřené bonusy, slevové kódy a cashback 2026",
  },
  description:
    "Porovnáváme přes 450 ověřených nabídek a 190+ akcí a kupónů v ČR: Zalando, AliExpress, Raiffeisenbank až 3 000 Kč, LG, eObuv, Douglas, ČSOB i cashback z nákupů.",
  alternates: { canonical },
  openGraph: {
    type: "website",
    url: canonical,
    title: "BONUSLY — Ověřené bonusy, slevové kódy a cashback 2026",
    description:
      "Porovnáváme přes 450 ověřených nabídek a 190+ akcí a kupónů v ČR: Zalando, AliExpress, Raiffeisenbank až 3 000 Kč, LG, eObuv, Douglas, ČSOB a cashback z nákupů.",
    images: [{ url: `${canonical}opengraph-image`, width: 1200, height: 630, alt: "BONUSLY" }],
  },
};

export default async function Home() {
  const now = new Date();
  const [topOffers, categories, rawActivePromos, latestArticles, heroArticles] =
    await Promise.all([
      prisma.offer.findMany({
        where: { active: true },
        include: { category: true },
        take: 80,
        orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
      }),
      prisma.category.findMany({
        include: { _count: { select: { offers: { where: { active: true } } } } },
        orderBy: { order: "asc" },
      }),
      prisma.offerPromo.findMany({
        where: {
          active: true,
          offer: { active: true },
          OR: [{ validUntil: null }, { validUntil: { gte: now } }],
        },
        include: {
          offer: {
            select: {
              slug: true,
              name: true,
              logo: true,
              priority: true,
              featured: true,
              cashbackAllowed: true,
              userCashbackLabel: true,
            },
          },
        },
        orderBy: [{ offer: { priority: "desc" } }, { order: "asc" }],
        take: 60,
      }),
      prisma.article.findMany({
        where: { draft: false },
        include: { category: true, author: true },
        take: 3,
        orderBy: { publishedAt: "desc" },
      }),
      prisma.article.findMany({
        where: { draft: false },
        include: { category: true, author: true, offer: true },
        take: 12,
        orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
      }),
    ]);

  const topBrands = topOffers.slice(0, 12);
  const featuredOffers = topOffers.slice(0, 9);

  const TRAVEL_SPOTLIGHT_SLUGS = ["cedok", "blue-style", "fischer", "tui"] as const;
  const travelSpotlightOffers = TRAVEL_SPOTLIGHT_SLUGS.map((slug) =>
    topOffers.find((o) => o.slug === slug)
  ).filter((o): o is (typeof topOffers)[number] => Boolean(o));

  // Max 1 promo na značku na homepage, přednost mají největší značky (priority) a platné slevové kódy
  const seenBrands = new Set<string>();
  const activePromos: typeof rawActivePromos = [];
  const sortedCandidates = [...rawActivePromos].sort((a, b) => {
    if (b.offer.priority !== a.offer.priority) {
      return b.offer.priority - a.offer.priority;
    }
    const aHasCode = a.code ? 1 : 0;
    const bHasCode = b.code ? 1 : 0;
    if (bHasCode !== aHasCode) return bHasCode - aHasCode;
    return Number(b.offer.featured) - Number(a.offer.featured) || a.order - b.order;
  });
  for (const promo of sortedCandidates) {
    if (seenBrands.has(promo.offer.slug)) continue;
    seenBrands.add(promo.offer.slug);
    activePromos.push(promo);
    if (activePromos.length >= 6) break;
  }

  const totalOfferCount = categories.reduce((sum, c) => sum + c._count.offers, 0);

  const explicitlyFeatured = heroArticles.filter((a) => a.featured);
  const carouselArticles =
    explicitlyFeatured.length > 0 ? explicitlyFeatured : heroArticles.slice(0, 5);

  const baseUrl = getBaseUrl();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "BONUSLY",
          url: baseUrl,
          description:
            "Porovnáváme ověřené bankovní bonusy, investice, pojištění, slevové kódy a možnosti extra příjmu v ČR.",
          creator: {
            "@type": "Organization",
            name: "Technologio",
            url: "https://www.technologio.eu/",
          },
          potentialAction: {
            "@type": "SearchAction",
            target: `${baseUrl}/hledani?q={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "BONUSLY",
          url: baseUrl,
          logo: `${baseUrl}/logo.png`,
          identifier: { "@type": "PropertyValue", name: "IČO", value: "19421915" },
          address: {
            "@type": "PostalAddress",
            streetAddress: "U smaltovny 1375/25",
            addressLocality: "Praha 7 – Holešovice",
            postalCode: "170 00",
            addressCountry: "CZ",
          },
          sameAs: SOCIAL_LINKS,
          contactPoint: {
            "@type": "ContactPoint",
            email: "info@bonusly.cz",
            contactType: "customer support",
            areaServed: "CZ",
            availableLanguage: "Czech",
          },
        }}
      />

      {/* Mobilní zobrazení inspirované přehlednými cashback aplikacemi (desktop beze změny) */}
      <MobileHomeView
        offers={topOffers.map((o) => ({
          slug: o.slug,
          name: o.name,
          logo: o.logo,
          cashbackLabel: o.cashbackAllowed ? o.userCashbackLabel : null,
          bonus: o.bonus,
          promoCode: o.promoCode,
          categorySlug: o.category.slug,
        }))}
        categories={categories
          .filter((c) => c._count.offers > 0)
          .map((c) => ({
            slug: c.slug,
            name: c.name,
            count: c._count.offers,
          }))}
        totalOfferCount={totalOfferCount}
      />

      {/* Desktop Hero (na mobilu nahrazeno kompaktním MobileHomeView výše) */}
      <div className="hidden md:block">
        <Hero articles={carouselArticles} totalOfferCount={totalOfferCount} />
      </div>

      {/* Top Trusted Brands Showcase Strip (desktop — na mobilu je již 2sloupcová mřížka výše) */}
      {topBrands.length > 0 && (
        <section className="hidden md:block bg-white border-b border-slate-200/70">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-9 lg:py-11">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/5 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-navy/80 mb-1.5">
                  ✓ Ověření partneři
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-navy tracking-tight">
                  Nakupujte a šetřete u předních značek
                </h2>
              </div>
              <Link
                href="/nabidky"
                className="inline-flex items-center gap-1 text-sm font-semibold text-green-dark hover:text-green transition-colors whitespace-nowrap"
              >
                Všech {totalOfferCount} partnerů →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {topBrands.map((brand) => {
                const isCashback = brand.cashbackAllowed && Boolean(brand.userCashbackLabel);
                const shortBadge = isCashback
                  ? brand.userCashbackLabel!
                  : brand.slug === "raiffeisenbank"
                    ? "Bonus až 3 000 Kč"
                    : brand.slug === "revolut"
                      ? "Odměna 500 Kč"
                      : brand.slug === "blue-style"
                        ? "Last Minute až -64 %"
                        : brand.slug === "fischer"
                          ? "First & Last Minute"
                          : brand.bonus;

                return (
                  <Link
                    key={brand.id}
                    href={`/nabidky/${brand.slug}`}
                    className="group flex flex-col items-center justify-between rounded-xl border border-slate-200/90 bg-white px-3 py-4 text-center shadow-2xs hover:border-green/45 hover:shadow-md hover:-translate-y-0.5 transition-all"
                  >
                    <div className="h-11 w-full flex items-center justify-center mb-2.5">
                      <OfferLogo logo={brand.logo} name={brand.name} size="card" />
                    </div>
                    <span className="text-xs font-bold text-navy group-hover:text-green-dark transition-colors line-clamp-1 w-full">
                      {brand.name}
                    </span>
                    <span
                      className={
                        isCashback
                          ? "mt-2 inline-flex max-w-full items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[10px] font-bold text-amber-300 truncate"
                          : "mt-2 inline-flex max-w-full items-center rounded-full bg-green/15 px-2.5 py-0.5 text-[10px] font-bold text-green-dark truncate"
                      }
                    >
                      {shortBadge}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Travel & Vacation 2026 High-Value Spotlight (Čedok, Blue Style, FISCHER, TUI) */}
      {travelSpotlightOffers.length > 0 && (
        <section className="bg-gradient-to-b from-sky-50/70 via-white to-white border-b border-slate-200/70">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 border border-sky-200/80 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-900 mb-1.5">
                  <span aria-hidden="true">✈️</span> Dovolená 2026 · First &amp; Last Minute
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-navy tracking-tight">
                  Největší cestovní kanceláře v ČR na jednom místě
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Srovnejte First Minute, Last Minute slevy až 64 % a získejte u vybraných CK cashback zpět z celé ceny zájezdu.
                </p>
              </div>
              <Link
                href="/kategorie/nakupy-a-volny-cas"
                className="inline-flex items-center gap-1 text-sm font-semibold text-green-dark hover:text-green transition-colors whitespace-nowrap"
              >
                Všechny cestovní nabídky →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {travelSpotlightOffers.map((travel) => {
                const hasCashback = travel.cashbackAllowed && Boolean(travel.userCashbackLabel);
                return (
                  <article
                    key={travel.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:border-green/45 hover:shadow-md transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <Link
                          href={`/nabidky/${travel.slug}`}
                          className="flex items-center gap-2.5 min-w-0 group"
                        >
                          <OfferLogo logo={travel.logo} name={travel.name} size="search" />
                          <h3 className="text-sm font-extrabold text-navy group-hover:text-green-dark transition-colors truncate">
                            {travel.name}
                          </h3>
                        </Link>
                      </div>

                      <div className="mb-2.5">
                        {hasCashback ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300 shadow-xs">
                            <span aria-hidden="true">💰</span> {travel.userCashbackLabel}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-green/15 px-2.5 py-0.5 text-[11px] font-bold text-green-dark">
                            {travel.slug === "blue-style"
                              ? "Last Minute až -64 %"
                              : "First & Last Minute"}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {travel.shortDescription}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <Link
                        href={`/nabidky/${travel.slug}`}
                        className="text-xs font-semibold text-slate-500 hover:text-navy transition-colors"
                      >
                        Recenze a tipy →
                      </Link>
                      <DealRevealButton
                        offerSlug={travel.slug}
                        offerName={travel.name}
                        offerLogo={travel.logo}
                        promoTitle={
                          travel.bonus
                            ? `${travel.name}: ${travel.bonus}`
                            : `Aktuální zájezdy u ${travel.name}`
                        }
                        promoNote={travel.bonusDescription}
                        cashbackLabel={hasCashback ? travel.userCashbackLabel : null}
                        revealUrl={`/go/${travel.trackingSlug}`}
                        revealId={`home-travel-${travel.slug}`}
                        label="Zobrazit zájezdy"
                        categorySlug={travel.category.slug}
                        hasCashback={travel.cashbackAllowed}
                        gaLocation="home_travel_spotlight"
                        size="sm"
                      />
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-500 mr-1">Srovnání CK 2026:</span>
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
          </div>
        </section>
      )}

      {/* Hot Active Promos & Discount Codes from Sheet 2 */}
      {activePromos.length > 0 && (
        <section className="bg-slate-50/90 border-b border-slate-200/70">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green/15 px-3 py-0.5 text-xs font-bold text-green-dark mb-2">
                  <span aria-hidden="true">🔥</span> Aktuálně platné akce a kupóny
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy tracking-tight">
                  Ověřené slevové kódy a časově omezené akce
                </h2>
                <p className="mt-1.5 text-sm sm:text-base text-slate-500">
                  Zkopírujte kód jedním kliknutím nebo aktivujte zvýhodněnou online nabídku.
                </p>
              </div>
              <Link
                href="/akce-a-kupony"
                className="inline-flex items-center gap-1 text-sm font-semibold text-green-dark hover:text-green transition-colors whitespace-nowrap"
              >
                Všechny akce a kupóny →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activePromos.map((promo) => (
                <article
                  key={promo.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-green/35 hover:shadow-md transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3.5">
                      <Link
                        href={`/nabidky/${promo.offer.slug}`}
                        className="flex items-center gap-2.5 min-w-0 group"
                      >
                        <OfferLogo
                          logo={promo.offer.logo}
                          name={promo.offer.name}
                          size="search"
                        />
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 group-hover:text-navy transition-colors truncate">
                          {promo.offer.name}
                        </span>
                      </Link>
                      {promo.badge && (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-green/15 px-2.5 py-0.5 text-xs font-bold text-green-dark">
                          {promo.badge}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-navy leading-snug">
                      <Link
                        href={`/nabidky/${promo.offer.slug}`}
                        className="hover:text-green-dark transition-colors"
                      >
                        {promo.title}
                      </Link>
                    </h3>
                    {promo.offer.cashbackAllowed && promo.offer.userCashbackLabel && (
                      <div className="mt-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300 shadow-xs">
                          <span aria-hidden="true">💰</span> + {promo.offer.userCashbackLabel}
                        </span>
                      </div>
                    )}
                    {(() => {
                      const validity = formatPromoValidUntil(promo.validUntil);
                      if (!validity) return null;
                      return (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          {validity.urgencyLabel && (
                            <span className="inline-flex items-center rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[11px] font-extrabold text-rose-700">
                              {validity.urgencyLabel}
                            </span>
                          )}
                          <span>
                            {validity.isLongTerm ? (
                              validity.label
                            ) : (
                              <>
                                Platí do{" "}
                                <time dateTime={validity.iso}>{validity.label}</time>
                              </>
                            )}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {promo.code ? (
                      <>
                        <CopyCodeButton
                          code={promo.code}
                          offerSlug={promo.offer.slug}
                          offerName={promo.offer.name}
                          offerLogo={promo.offer.logo}
                          promoTitle={promo.title}
                          cashbackLabel={
                            promo.offer.cashbackAllowed ? promo.offer.userCashbackLabel : null
                          }
                          revealUrl={`/go/promo/${promo.trackingSlug}`}
                          revealId={promo.trackingSlug}
                          size="sm"
                        />
                        <CtaButton
                          href={`/go/promo/${promo.trackingSlug}`}
                          size="sm"
                          gaOfferSlug={promo.offer.slug}
                          gaHasCashback={promo.offer.cashbackAllowed}
                          gaLocation="home_promos"
                          cashbackOfferName={promo.offer.name}
                          cashbackLabel={
                            promo.offer.cashbackAllowed ? promo.offer.userCashbackLabel : null
                          }
                        >
                          Uplatnit
                        </CtaButton>
                      </>
                    ) : (
                      <>
                        <Link
                          href={`/nabidky/${promo.offer.slug}`}
                          className="text-xs font-semibold text-slate-500 hover:text-navy"
                        >
                          Detail nabídky →
                        </Link>
                        <DealRevealButton
                          offerSlug={promo.offer.slug}
                          offerName={promo.offer.name}
                          offerLogo={promo.offer.logo}
                          promoTitle={promo.title}
                          promoNote={promo.description}
                          cashbackLabel={
                            promo.offer.cashbackAllowed ? promo.offer.userCashbackLabel : null
                          }
                          revealUrl={`/go/promo/${promo.trackingSlug}`}
                          revealId={`home-deal-${promo.trackingSlug}`}
                          label="Aktivovat"
                          hasCashback={promo.offer.cashbackAllowed}
                          gaLocation="home_promos_deal"
                          size="sm"
                        />
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Money Hubs & Bonus Calculator Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            href="/kalkulacka-bonusu"
            className="group rounded-2xl bg-navy text-white p-6 shadow-md hover:bg-navy-light transition-all"
          >
            <span className="inline-flex items-center rounded-full bg-green/20 px-2.5 py-0.5 text-[11px] font-bold text-green mb-3">
              🧮 Kalkulačka 2026
            </span>
            <h2 className="text-lg font-extrabold text-white group-hover:text-green transition-colors">
              Spočítejte si celkový zisk z bonusů →
            </h2>
            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
              Zaškrtněte banky a platformy, které ještě nemáte, a získejte akční plán až na 13 000+ Kč.
            </p>
          </Link>

          <Link
            href="/nejlepsi-bankovni-bonusy-2026"
            className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-green/40 hover:shadow-md transition-all"
          >
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 mb-3">
              🏦 Žebříček 2026
            </span>
            <h2 className="text-lg font-extrabold text-navy group-hover:text-green-dark transition-colors">
              Nejlepší bankovní bonusy za účet →
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Přehledná tabulka bank s odměnou až 3 000 Kč, kódy a úroky na spořicích účtech.
            </p>
          </Link>

          <Link
            href="/investicni-bonusy-2026"
            className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-green/40 hover:shadow-md transition-all"
          >
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 mb-3">
              📈 Srovnání 2026
            </span>
            <h2 className="text-lg font-extrabold text-navy group-hover:text-green-dark transition-colors">
              Investiční platformy a bonusy →
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Portu, Patria Finance (ETF zdarma), Investown +500 Kč, Ronda Invest +1 % a DIP.
            </p>
          </Link>
        </div>
      </section>

      {/* Featured Offers (desktop — na mobilu je interaktivní mřížka obchodů již nahoře) */}
      <section className="hidden md:block mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy tracking-tight">
              Nejzajímavější ověřené nabídky
            </h2>
            <p className="mt-2 text-slate-500">
              Pečlivě vybrané bonusy, slevy, investice a služby s nejvyšší hodnotou pro uživatele.
            </p>
          </div>
          <Link
            href="/nabidky"
            className="hidden sm:inline-flex text-sm font-semibold text-green-dark hover:text-green transition-colors"
          >
            Všechny nabídky →
          </Link>
        </div>
        <OfferGrid offers={featuredOffers} />
        <div className="mt-8 text-center">
          <Link
            href="/nabidky"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-navy hover:border-green/40 hover:text-green-dark transition-colors shadow-xs"
          >
            Zobrazit kompletní katalog nabídek →
          </Link>
        </div>
      </section>

      {/* Categories */}
      <section className="bg-slate-50 border-y border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <CategoryGrid
            categories={categories}
            totalOfferCount={totalOfferCount}
            title="Procházet podle kategorií"
          />
        </div>
      </section>

      {/* Popular Comparisons (Internal Linking Hub) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy tracking-tight">
              Oblíbená srovnání
            </h2>
            <p className="mt-2 text-slate-500">
              Rozhodujete se mezi dvěma službami? Porovnali jsme bonusy a podmínky za vás.
            </p>
          </div>
          <Link
            href="/porovnani"
            className="hidden sm:inline-flex text-sm font-semibold text-green-dark hover:text-green transition-colors"
          >
            Všechna srovnání →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CURATED_COMPARISONS.slice(0, 8).map((item) => (
            <Link
              key={item.slug}
              href={`/porovnani/${item.slug}`}
              className="group rounded-xl border border-slate-200 bg-white p-5 hover:border-green/35 hover:shadow-md transition-all"
            >
              <span className="inline-block rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-500 mb-2">
                {item.category}
              </span>
              <h3 className="text-sm font-bold text-navy group-hover:text-green-dark transition-colors">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Why BONUSLY */}
      <section className="bg-slate-50 border-y border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <h2 className="text-2xl font-bold text-navy tracking-tight text-center mb-10">
            Proč BONUSLY?
          </h2>
          <TrustBadges />
        </div>
      </section>

      {/* Latest Articles */}
      {latestArticles.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-navy tracking-tight">Z blogu</h2>
              <p className="mt-2 text-slate-500">Nejnovější články, návody a recenze.</p>
            </div>
            <Link
              href="/blog"
              className="hidden sm:inline-flex text-sm font-semibold text-green-dark hover:text-green transition-colors"
            >
              Všechny články →
            </Link>
          </div>
          <ArticleGrid articles={latestArticles} />
        </section>
      )}

      {/* Newsletter */}
      <section className="bg-slate-50 border-t border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-2xl font-bold text-navy tracking-tight">
              Chceš vědět o nových nabídkách a slevových kódech?
            </h2>
            <p className="mt-3 text-slate-500">
              Přihlas se k odběru a dozvíš se jako první o nových bonusech a časově omezených akcích.
            </p>
            <div className="mt-6">
              <NewsletterForm />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
