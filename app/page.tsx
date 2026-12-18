import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Hero } from "@/components/hero";
import { MobileHomeView } from "@/components/mobile-home-view";
import { HomepageSectionRenderer } from "@/components/homepage-section-renderer";
import { CategoryGrid } from "@/components/category-grid";
import { ArticleGrid } from "@/components/article-grid";
import { TrustBadges } from "@/components/trust-badges";
import { ExtensionCtaBanner } from "@/components/extension-cta-banner";
import { NewsletterForm } from "@/components/newsletter-form";
import { JsonLd } from "@/components/json-ld";
import {
  buildCanonical,
  CURATED_COMPARISONS,
  getBaseUrl,
  getFounderPersonSchema,
  PRAKTIKATOR_URL,
  SOCIAL_LINKS,
} from "@/lib/seo";
import {
  getHomepageSections,
  resolveHomepageSections,
} from "@/lib/homepage-sections";

export const revalidate = 86400;

const canonical = buildCanonical("/");

export const metadata: Metadata = {
  title: {
    absolute: "ZISKLY — Ověřené bonusy, slevové kódy a cashback 2026",
  },
  description:
    "Porovnáváme přes 930 ověřených nabídek a stovky akcí a kupónů v ČR: Allegro.cz, Dyson, Electrolux, Wolt, Baumax, Answear, Lidl, Zalando, Čedok, Raiffeisenbank až 3 000 Kč i cashback z nákupů.",
  alternates: { canonical },
  openGraph: {
    type: "website",
    locale: "cs_CZ",
    siteName: "ZISKLY",
    url: canonical,
    title: "ZISKLY — Ověřené bonusy, slevové kódy a cashback 2026",
    description:
      "Porovnáváme přes 930 ověřených nabídek a stovky akcí a kupónů v ČR: Allegro.cz, Dyson, Electrolux, Wolt, Baumax, Answear, Lidl, Zalando, Čedok, Raiffeisenbank až 3 000 Kč a cashback z nákupů.",
    images: [{ url: `${canonical}opengraph-image`, width: 1200, height: 630, alt: "ZISKLY" }],
  },
};

export default async function Home() {
  const now = new Date();
  const [
    allOffers,
    categories,
    allPromos,
    homepageSections,
    latestArticles,
    heroArticles,
  ] = await Promise.all([
    prisma.offer.findMany({
      where: { active: true },
      select: {
        id: true,
        slug: true,
        trackingSlug: true,
        name: true,
        shortDescription: true,
        logo: true,
        bonus: true,
        bonusDescription: true,
        promoCode: true,
        priority: true,
        featured: true,
        rating: true,
        cashbackAllowed: true,
        userCashbackLabel: true,
        createdAt: true,
        category: { select: { name: true, slug: true } },
        _count: {
          select: {
            promos: {
              where: {
                active: true,
                OR: [{ validUntil: null }, { validUntil: { gte: now } }],
              },
            },
          },
        },
      },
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
      select: {
        id: true,
        trackingSlug: true,
        title: true,
        description: true,
        badge: true,
        code: true,
        validUntil: true,
        order: true,
        createdAt: true,
        offer: {
          select: {
            slug: true,
            name: true,
            logo: true,
            priority: true,
            featured: true,
            cashbackAllowed: true,
            userCashbackLabel: true,
            category: { select: { slug: true } },
          },
        },
      },
      orderBy: [{ offer: { priority: "desc" } }, { order: "asc" }],
    }),
    getHomepageSections({ onlyActive: true }),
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

  const resolvedSections = resolveHomepageSections(
    homepageSections,
    allOffers,
    allPromos
  );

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
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${baseUrl}/#organization`,
              name: "ZISKLY",
              alternateName: "ZISKLY.cz",
              url: `${baseUrl}/`,
              logo: {
                "@type": "ImageObject",
                url: `${baseUrl}/logo.png`,
              },
              identifier: { "@type": "PropertyValue", name: "IČO", value: "19421915" },
              address: {
                "@type": "PostalAddress",
                streetAddress: "U smaltovny 1375/25",
                addressLocality: "Praha 7 – Holešovice",
                postalCode: "170 00",
                addressCountry: "CZ",
              },
              founder: getFounderPersonSchema(baseUrl),
              publishingPrinciples: `${baseUrl}/jak-hodnotime`,
              knowsAbout: [
                "Cashback v České republice",
                "Ověřené slevové kódy a kupóny",
                "Bankovní bonusy za založení účtu",
                "Investiční platformy, ETF a DIP",
                "Pojištění a energie",
              ],
              sameAs: [...SOCIAL_LINKS, PRAKTIKATOR_URL],
              contactPoint: {
                "@type": "ContactPoint",
                email: "info@ziskly.cz",
                contactType: "customer support",
                areaServed: "CZ",
                availableLanguage: "Czech",
              },
            },
            {
              "@type": "WebSite",
              "@id": `${baseUrl}/#website`,
              name: "ZISKLY",
              url: `${baseUrl}/`,
              inLanguage: "cs-CZ",
              description:
                "Porovnáváme ověřené bankovní bonusy, investice, pojištění, slevové kódy a cashback u stovek partnerů v ČR.",
              publisher: { "@id": `${baseUrl}/#organization` },
              potentialAction: {
                "@type": "SearchAction",
                target: `${baseUrl}/hledani?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            },
          ],
        }}
      />

      {/* Mobilní zobrazení inspirované přehlednými cashback aplikacemi */}
      {(() => {
        // Kurátorovaný výběr vlajkových značek pro černobílý Hero carousel (včetně nových velkých značek z Dognetu a AffiliatePortu)
        const HERO_MARQUEE_SLUGS = [
          "allegro",
          "samsung",
          "adidas",
          "lego",
          "dyson",
          "pandora",
          "answear",
          "teta-drogerie",
          "electrolux",
          "sinsay",
          "lounge-by-zalando",
          "modivo",
          "wolt-com-cs-cze",
          "ccc",
          "lidl",
          "lacoste",
          "new-balance",
          "baumax",
          "huawei",
          "kiwi",
          "cedok",
          "bonprix",
          "raiffeisenbank",
          "mango-outlet",
          "eobuv",
          "tamaris-com-cs-cz",
          "lg-cz",
          "humanic",
          "douglas",
          "revolut",
          "vodafone",
          "knihydobrovsky",
        ];
        const HERO_LOGO_OVERRIDES: Record<string, string> = {
          "wolt-com-cs-cze": "/logos/wolt-wordmark.svg",
          baumax: "/logos/baumax-wordmark.png",
          samsung: "/logos/hero/samsung.png",
          adidas: "/logos/hero/adidas.png",
          lego: "/logos/hero/lego.png",
          pandora: "/logos/hero/pandora.png",
          "teta-drogerie": "/logos/hero/teta-drogerie.png",
          sinsay: "/logos/hero/sinsay.png",
          modivo: "/logos/hero/modivo.png",
          ccc: "/logos/hero/ccc.png",
          lidl: "/logos/hero/lidl.png",
          lacoste: "/logos/hero/lacoste.png",
          "new-balance": "/logos/hero/new-balance.png",
          huawei: "/logos/hero/huawei.png",
          kiwi: "/logos/hero/kiwi.png",
          raiffeisenbank: "/logos/hero/raiffeisenbank.png",
          revolut: "/logos/hero/revolut.svg",
        };
        const offerBySlug = new Map(allOffers.map((o) => [o.slug, o]));
        const curatedMarquee = HERO_MARQUEE_SLUGS.map((s) => offerBySlug.get(s))
          .filter((o): o is NonNullable<typeof o> & { logo: string } => Boolean(o?.logo))
          .map((o) => ({
            slug: o.slug,
            name: o.name,
            logo: HERO_LOGO_OVERRIDES[o.slug] ?? o.logo,
          }));
        const heroMarqueePartners =
          curatedMarquee.length >= 10
            ? curatedMarquee
            : allOffers
                .filter((o): o is typeof o & { logo: string } => Boolean(o.logo))
                .slice(0, 18)
                .map((o) => ({ slug: o.slug, name: o.name, logo: o.logo }));

        return (
          <>
            <MobileHomeView
              offers={allOffers.slice(0, 80).map((o) => ({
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
              marqueePartners={heroMarqueePartners}
            />

            {/* Desktop Hero + Monochrome Partner Marquee */}
            <div className="hidden md:block">
              <Hero
                articles={carouselArticles}
                totalOfferCount={totalOfferCount}
                partners={heroMarqueePartners}
              />
            </div>
          </>
        );
      })()}

      {/* Dynamické editovatelné sekce homepage (/admin/homepage) s deduplikací značek */}
      {resolvedSections.map((resolved, idx) => (
        <HomepageSectionRenderer
          key={resolved.section.id}
          resolved={resolved}
          index={idx}
        />
      ))}

      {/* Chrome Extension CTA Banner */}
      <ExtensionCtaBanner totalOfferCount={totalOfferCount} />

      {/* Categories */}
      <section className="bg-white border-b border-slate-200/70 home-section-deferred">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <CategoryGrid
            categories={categories}
            totalOfferCount={totalOfferCount}
            title="Procházet podle kategorií"
          />
        </div>
      </section>

      {/* Money Hubs & Bonus Calculator Banner */}
      <section className="bg-slate-50/90 border-b border-slate-200/70 home-section-deferred">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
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
                Portu, Patria Finance (ETF zdarma), Investown +1 500 Kč, Ronda Invest +1 % a DIP.
              </p>
            </Link>
          </div>
        </div>
      </section>

      {/* Popular Comparisons (Internal Linking Hub) */}
      <section className="bg-white border-b border-slate-200/70 home-section-deferred">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="flex items-end justify-between mb-7">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy tracking-tight">
                Oblíbená srovnání
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-slate-500">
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
                <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
                  {item.description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Latest Articles */}
      {latestArticles.length > 0 && (
        <section className="bg-slate-50/90 border-b border-slate-200/70 home-section-deferred">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="flex items-end justify-between mb-7">
              <div>
                <h2 className="text-2xl font-extrabold text-navy tracking-tight">
                  Z blogu &amp; magazínu
                </h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Nejnovější články, návody a recenze, jak ušetřit nejvíce.
                </p>
              </div>
              <Link
                href="/blog"
                className="hidden sm:inline-flex text-sm font-semibold text-green-dark hover:text-green transition-colors"
              >
                Všechny články →
              </Link>
            </div>
            <ArticleGrid articles={latestArticles} />
          </div>
        </section>
      )}

      {/* Why ZISKLY */}
      <section className="bg-white border-b border-slate-200/70 home-section-deferred">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <h2 className="text-2xl font-extrabold text-navy tracking-tight text-center mb-10">
            Proč ZISKLY?
          </h2>
          <TrustBadges />
        </div>
      </section>

      {/* Newsletter */}
      <section className="bg-slate-50 border-t border-slate-100 home-section-deferred">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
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
