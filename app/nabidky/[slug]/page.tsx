import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OfferLogo } from "@/components/offer-logo";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Faq } from "@/components/faq";
import { RelatedOffers } from "@/components/related-offers";
import { RelatedArticles } from "@/components/related-articles";
import { AffiliateDisclosure } from "@/components/affiliate-disclosure";
import { JsonLd } from "@/components/json-ld";
import { CtaButton } from "@/components/cta-button";
import { renderMarkdown } from "@/lib/markdown";
import { TipsportLeadForm } from "@/components/tipsport-lead-form";
import { CashbackBanner } from "@/components/cashback-banner";
import { CopyCodeButton } from "@/components/copy-code-button";
import { DealRevealButton } from "@/components/deal-reveal-button";
import { OfferStickyBar } from "@/components/offer-sticky-bar";
import { OfferReviews } from "@/components/offer-reviews";
import {
  buildCanonical,
  getBaseUrl,
  getComparisonsForOffer,
} from "@/lib/seo";
import {
  buildIntentFaqs,
  buildOfferH1,
  buildOfferSeoMetadata,
  findFreeShippingPromo,
  getCzechMonthYear,
  isEshopCategory,
} from "@/lib/offer-seo";
import { formatCzDate, formatPromoValidUntil } from "@/lib/date";
import { getSafePromoBadge, sanitizeCodeFromCopy } from "@/lib/promo-display";

export const revalidate = 3600;

function parseCashbackPercent(label?: string | null): number {
  if (!label) return 0;
  const match = label.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (!match) return 0;
  return parseFloat(match[1].replace(",", "."));
}

interface Props {
  params: Promise<{ slug: string }>;
}

const getOfferBySlug = cache(async (slug: string) => {
  const now = new Date();
  return prisma.offer.findUnique({
    where: { slug },
    include: {
      category: true,
      faq: { orderBy: { order: "asc" } },
      promos: {
        where: {
          active: true,
          OR: [{ validUntil: null }, { validUntil: { gte: now } }],
        },
        orderBy: { order: "asc" },
      },
      reviews: {
        where: { approved: true },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
    },
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const offer = await getOfferBySlug(slug);

  if (!offer || !offer.active) return {};

  const { title, description } = buildOfferSeoMetadata(offer, offer.promos);
  const canonical = buildCanonical(`/nabidky/${offer.slug}`);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: `${title} | BONUSLY`,
      description,
      locale: "cs_CZ",
      siteName: "BONUSLY",
      images: [{ url: `${canonical}/opengraph-image`, width: 1200, height: 630, alt: offer.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | BONUSLY`,
      description,
      images: [`${canonical}/opengraph-image`],
    },
  };
}

export async function generateStaticParams() {
  try {
    const offers = await prisma.offer.findMany({
      where: { active: true },
      select: { slug: true },
    });
    return offers.map((o) => ({ slug: o.slug }));
  } catch {
    return [];
  }
}

export default async function OfferPage({ params }: Props) {
  const { slug } = await params;
  const offer = await getOfferBySlug(slug);

  if (!offer || !offer.active) notFound();

  const ADULT_OFFER_SLUGS = ["eroticcity", "cigaretycajk", "vapoo", "venixvape", "sexicekshop", "deeplove", "vaporism"];
  const excludedRelatedSlugs = ADULT_OFFER_SLUGS.includes(offer.slug)
    ? [offer.slug]
    : [offer.slug, ...ADULT_OFFER_SLUGS];

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [
    topCategoryOffers,
    nextCategoryOffers,
    prevCategoryOffers,
    relatedArticles,
    expiredPromos,
    clicks30d,
    categoryCashbackCandidates,
  ] = await Promise.all([
      prisma.offer.findMany({
        where: {
          categoryId: offer.categoryId,
          active: true,
          slug: { notIn: excludedRelatedSlugs },
        },
        include: { category: true },
        orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
        take: 3,
      }),
      // Deterministické sousední nabídky v kategorii (zajišťuje interní prolinkování napříč všemi 450+ nabídkami pro Googlebota)
      prisma.offer.findMany({
        where: {
          categoryId: offer.categoryId,
          active: true,
          slug: { gt: offer.slug, notIn: excludedRelatedSlugs },
        },
        include: { category: true },
        orderBy: { slug: "asc" },
        take: 3,
      }),
      prisma.offer.findMany({
        where: {
          categoryId: offer.categoryId,
          active: true,
          slug: { lt: offer.slug, notIn: excludedRelatedSlugs },
        },
        include: { category: true },
        orderBy: { slug: "desc" },
        take: 3,
      }),
      prisma.article.findMany({
        where: {
          draft: false,
          OR: [{ offerId: offer.id }, { categoryId: offer.categoryId }],
        },
        include: { category: true, author: true },
        orderBy: { publishedAt: "desc" },
        take: 3,
      }),
      prisma.offerPromo.findMany({
        where: {
          offerId: offer.id,
          active: true,
          validUntil: { lt: now },
        },
        orderBy: { validUntil: "desc" },
        take: 6,
      }),
      prisma.click.count({
        where: {
          offerId: offer.id,
          createdAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.offer.findMany({
        where: {
          categoryId: offer.categoryId,
          active: true,
          cashbackAllowed: true,
          userCashbackLabel: { not: null },
          slug: { notIn: excludedRelatedSlugs },
        },
        select: {
          slug: true,
          name: true,
          logo: true,
          userCashbackLabel: true,
          priority: true,
        },
        orderBy: [{ priority: "desc" }, { rating: "desc" }],
        take: 30,
      }),
    ]);

  const currentCashbackPercent = offer.cashbackAllowed
    ? parseCashbackPercent(offer.userCashbackLabel)
    : 0;
  const higherCashbackPeers = categoryCashbackCandidates
    .map((candidate) => ({
      ...candidate,
      percent: parseCashbackPercent(candidate.userCashbackLabel),
    }))
    .sort((a, b) => b.percent - a.percent || b.priority - a.priority)
    .slice(0, 4);
  const hasStrictlyHigherPeer =
    currentCashbackPercent > 0 &&
    higherCashbackPeers.some((peer) => peer.percent > currentCashbackPercent);

  const seenRelated = new Set<string>();
  let relatedOffers: typeof topCategoryOffers = [];
  for (const candidate of [...topCategoryOffers, ...nextCategoryOffers, ...prevCategoryOffers]) {
    if (seenRelated.has(candidate.slug)) continue;
    seenRelated.add(candidate.slug);
    relatedOffers.push(candidate);
    if (relatedOffers.length >= 6) break;
  }

  if (relatedOffers.length < 6) {
    const fallbackOffers = await prisma.offer.findMany({
      where: {
        active: true,
        slug: {
          notIn: [
            ...excludedRelatedSlugs,
            ...relatedOffers.map((o) => o.slug),
          ],
        },
      },
      include: { category: true },
      orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
      take: 6 - relatedOffers.length,
    });
    relatedOffers = [...relatedOffers, ...fallbackOffers];
  }

  const isInstantDiscountCategory = [
    "elektro",
    "dum-a-zahrada",
    "nakupy-a-volny-cas",
  ].includes(offer.category.slug);
  const isReferralCode = Boolean(
    offer.promoCodeNote &&
      /doporu|referral/i.test(offer.promoCodeNote)
  );

  const baseUrl = getBaseUrl();
  const pageUrl = buildCanonical(`/nabidky/${offer.slug}`);
  const eshopIntent = isEshopCategory(offer.category.slug);
  const freeShippingPromo = findFreeShippingPromo(offer.promos);
  const { capitalized: monthYear, lower: monthYearLower } = getCzechMonthYear(now);
  const offerH1 = buildOfferH1(offer, now);
  const activeCodeCount = offer.promos.filter((p) => Boolean(p.code?.trim())).length;
  const faqItems = buildIntentFaqs(
    offer,
    offer.promos,
    offer.faq.map((f) => ({ question: f.question, answer: f.answer })),
    now
  );
  const comparisons = getComparisonsForOffer(offer.slug);
  const ctaText = offer.ctaLabel || `Získat nabídku u ${offer.name}`;
  const verifiedDateFormatted = offer.lastVerifiedAt
    ? formatCzDate(offer.lastVerifiedAt, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  // Bezpečné určení Schema.org typu (žádné nesmyslné "price": "0" pro placené e-shopy!)
  const isFreeAccountCategory =
    offer.category.slug === "banky" ||
    offer.category.slug === "extra-prijem" ||
    offer.category.slug === "finance";

  const schemaType =
    offer.category.slug === "banky" || offer.category.slug === "finance"
      ? "FinancialProduct"
      : offer.category.slug === "extra-prijem" || offer.category.slug === "pojisteni-a-sluzby"
        ? "Service"
        : "Product";

  const latestPromoValidUntil = offer.promos
    .map((p) => p.validUntil)
    .filter((d): d is Date => d instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())[0];

  const userReviewCount = offer.reviews.length;
  const userRatingAvg =
    userReviewCount > 0
      ? Number(
          (
            offer.reviews.reduce((sum, r) => sum + r.rating, 0) / userReviewCount
          ).toFixed(1)
        )
      : null;

  const entitySchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": schemaType,
    name: offer.name,
    description: offer.seoDescription || offer.shortDescription,
    url: pageUrl,
    image:
      offer.logo && !offer.logo.endsWith(".svg")
        ? `${baseUrl}${offer.logo}`
        : `${pageUrl}/opengraph-image`,
    category: offer.category.name,
    ...(schemaType === "Product"
      ? { brand: { "@type": "Brand", name: offer.name } }
      : { provider: { "@type": "Organization", name: offer.name } }),
    // Google Merchant Listings vyžaduje u Product -> offers povinnou cenu (price).
    // U e-shopů neprodáváme konkrétní produkt, proto `offers` emitujeme jen pro bezplatné finanční/účtové kategorie (price: "0").
    ...(offer.bonus &&
      isFreeAccountCategory && {
        offers: {
          "@type": "Offer",
          name: offer.bonus,
          description: offer.bonusDescription || offer.bonus,
          url: pageUrl,
          availability: "https://schema.org/InStock",
          price: "0",
          priceCurrency: "CZK",
          ...(latestPromoValidUntil && {
            validThrough: latestPromoValidUntil.toISOString().split("T")[0],
          }),
        },
      }),
    ...(userReviewCount > 0 &&
      userRatingAvg !== null && {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: userRatingAvg,
          bestRating: 5,
          worstRating: 1,
          ratingCount: userReviewCount,
        },
      }),
    ...(offer.rating && {
      review: {
        "@type": "Review",
        author: {
          "@type": "Person",
          name: "Adam Mácha",
          jobTitle: "Finanční analytik a zakladatel BONUSLY",
          url: `${baseUrl}/o-nas`,
        },
        publisher: {
          "@type": "Organization",
          name: "BONUSLY",
          url: `${baseUrl}/`,
        },
        datePublished: (offer.lastVerifiedAt || offer.updatedAt).toISOString().split("T")[0],
        reviewBody: offer.shortDescription,
        reviewRating: {
          "@type": "Rating",
          ratingValue: offer.rating,
          bestRating: 5,
          worstRating: 1,
        },
        ...(offer.pros.length > 0 && {
          positiveNotes: {
            "@type": "ItemList",
            itemListElement: offer.pros.map((pro, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              name: pro,
            })),
          },
        }),
        ...(offer.cons.length > 0 && {
          negativeNotes: {
            "@type": "ItemList",
            itemListElement: offer.cons.map((con, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              name: con,
            })),
          },
        }),
      },
    }),
  };

  const serializedReviews = offer.reviews.map((r) => ({
    id: r.id,
    authorName: r.authorName,
    rating: r.rating,
    comment: r.comment,
    bonusReceived: r.bonusReceived,
    daysToReceive: r.daysToReceive,
    createdAt: r.createdAt.toISOString(),
  }));

  const cashbackDisplayLabel = offer.cashbackAllowed
    ? offer.userCashbackLabel?.trim() ||
      (offer.rewardAmount && offer.rewardAmount > 0
        ? `${offer.rewardAmount.toLocaleString("cs-CZ")} Kč`
        : null)
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14 pb-24 lg:pb-14">
      <JsonLd data={entitySchema} />

      {faqItems.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqItems.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer },
            })),
          }}
        />
      )}

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "BONUSLY", item: `${baseUrl}/` },
            { "@type": "ListItem", position: 2, name: "Nabídky", item: `${baseUrl}/nabidky` },
            {
              "@type": "ListItem",
              position: 3,
              name: offer.category.name,
              item: `${baseUrl}/kategorie/${offer.category.slug}`,
            },
            { "@type": "ListItem", position: 4, name: offer.name, item: pageUrl },
          ],
        }}
      />

      <Breadcrumbs
        items={[
          { label: "Nabídky", href: "/nabidky" },
          { label: offer.category.name, href: `/kategorie/${offer.category.slug}` },
          { label: offer.name },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-14">
        {/* Main content */}
        <article className="lg:col-span-2">
          {/* Offer header */}
          <header className="flex items-start gap-5">
            <OfferLogo logo={offer.logo} name={offer.name} size="detail" fallback="plain" preload />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <Link
                  href={`/kategorie/${offer.category.slug}`}
                  className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors"
                >
                  {offer.category.name}
                </Link>
                {offer.verified && (
                  <Link
                    href="/jak-hodnotime"
                    className="inline-flex items-center gap-1 rounded-full bg-green/10 px-2.5 py-0.5 text-xs font-semibold text-green-dark hover:bg-green/20 transition-colors"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                      className="w-3.5 h-3.5"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.403 12.652a3 3 0 0 0 0-5.304 3 3 0 0 0-3.75-3.751 3 3 0 0 0-5.305 0 3 3 0 0 0-3.751 3.75 3 3 0 0 0 0 5.305 3 3 0 0 0 3.75 3.751 3 3 0 0 0 5.305 0 3 3 0 0 0 3.751-3.75Zm-2.546-4.46a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Ověřeno redakcí
                  </Link>
                )}
                {offer.rating && (
                  <a
                    href="#zkusenosti"
                    className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 text-xs font-bold text-amber-700 hover:bg-amber-100/70 transition-colors"
                  >
                    <span aria-hidden="true">★</span> {(userRatingAvg ?? offer.rating).toFixed(1)} / 5
                    {userReviewCount > 0 && ` (${userReviewCount})`}
                  </a>
                )}
                {cashbackDisplayLabel && (
                  <a
                    href="#bonusly-cashback"
                    className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-0.5 text-xs font-bold text-amber-300 hover:bg-navy-light transition-colors shadow-xs"
                  >
                    <span aria-hidden="true">💰</span>
                    {cashbackDisplayLabel}
                  </a>
                )}
                {clicks30d >= 3 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    <span aria-hidden="true">👥</span>
                    Využito {clicks30d.toLocaleString("cs-CZ")}× za 30 dní
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy tracking-tight">
                {offerH1}
              </h1>
              <p className="mt-2 text-base text-slate-600 leading-relaxed">
                {offer.shortDescription}
              </p>
              {eshopIntent && (
                <nav
                  aria-label="Rychlá navigace sekcemi"
                  className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold"
                >
                  <a
                    href={offer.promos.length > 0 ? "#promos-heading" : "#slevove-kody"}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-green/50 hover:text-navy transition-colors"
                  >
                    <span aria-hidden="true">🎟️</span>
                    Slevové kódy{activeCodeCount > 0 ? ` (${activeCodeCount})` : ""}
                  </a>
                  <a
                    href="#doprava-zdarma"
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-green/50 hover:text-navy transition-colors"
                  >
                    <span aria-hidden="true">🚚</span>
                    Doprava zdarma{freeShippingPromo ? " ✓" : ""}
                  </a>
                  {cashbackDisplayLabel && (
                    <a
                      href="#cashback-navod"
                      className="inline-flex items-center gap-1 rounded-full border border-green/30 bg-green/5 px-2.5 py-1 text-green-dark hover:bg-green/10 transition-colors"
                    >
                      <span aria-hidden="true">💰</span>
                      Cashback {cashbackDisplayLabel}
                    </a>
                  )}
                </nav>
              )}
            </div>
          </header>

          {/* Primary Bonus & Promo Code Box */}
          {(offer.bonus || offer.promoCode) && (
            <section className="mt-8 rounded-2xl bg-gradient-to-br from-green/10 via-emerald-50/40 to-white border-2 border-green/25 p-5 sm:p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-green-dark mb-1">
                    <span aria-hidden="true">🎁</span> Aktuální výhoda / Bonus
                  </span>
                  {offer.bonus && (
                    <p className="text-xl font-extrabold text-navy leading-snug">{offer.bonus}</p>
                  )}
                  {offer.bonusDescription && (
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      {offer.bonusDescription}
                    </p>
                  )}
                </div>
                {offer.promoCode && (
                  <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {isReferralCode ? "Doporučovací kód" : "Ověřený slevový kód"}
                    </span>
                    <CopyCodeButton
                      code={offer.promoCode}
                      offerSlug={offer.slug}
                      offerName={offer.name}
                      offerLogo={offer.logo}
                      promoNote={offer.promoCodeNote}
                      cashbackLabel={cashbackDisplayLabel}
                      revealUrl={`/go/${offer.trackingSlug}`}
                      revealId={`${offer.slug}-hero`}
                    />
                    {offer.promoCodeNote && (
                      <p className="text-[11px] text-slate-500 sm:text-right max-w-[230px]">
                        {offer.promoCodeNote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-green/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <CtaButton
                    href={`/go/${offer.trackingSlug}`}
                    size="lg"
                    className="sm:w-auto"
                    gaOfferSlug={offer.slug}
                    gaCategory={offer.category.slug}
                    gaHasCashback={offer.cashbackAllowed}
                    gaLocation="offer_hero"
                    cashbackOfferName={offer.name}
                    cashbackLabel={cashbackDisplayLabel}
                  >
                    {ctaText}
                  </CtaButton>
                  {verifiedDateFormatted && (
                    <span className="text-xs text-slate-500 sm:ml-1">
                      Naposledy ověřeno: <strong className="text-slate-700">{verifiedDateFormatted}</strong>
                    </span>
                  )}
                </div>
              </div>
              {!offer.cashbackAllowed && (!offer.rewardAmount || offer.rewardAmount <= 0) && (
                <p className="mt-3 text-xs text-slate-500">
                  Výhodu získáte přímo u partnera — registrace ani přihlášení do BONUSLY peněženky není potřeba.
                </p>
              )}
            </section>
          )}

          {!offer.bonus && !offer.promoCode && (
            <div className="mt-6">
              <CtaButton
                href={`/go/${offer.trackingSlug}`}
                size="lg"
                gaOfferSlug={offer.slug}
                gaCategory={offer.category.slug}
                gaHasCashback={offer.cashbackAllowed}
                gaLocation="offer_hero_simple"
                cashbackOfferName={offer.name}
                cashbackLabel={cashbackDisplayLabel}
              >
                {ctaText}
              </CtaButton>
            </div>
          )}

          {offer.slug === "tipsport" && (
            <TipsportLeadForm offerSlug={offer.slug} offerName={offer.name} />
          )}

          <CashbackBanner
            cashbackAllowed={offer.cashbackAllowed}
            userCashbackLabel={offer.userCashbackLabel}
            rewardAmount={offer.rewardAmount}
            className="mt-6"
          />

          {/* Sheet 2 Active Promo Offers & Coupons */}
          {offer.promos.length > 0 && (
            <section className="mt-10" aria-labelledby="promos-heading">
              <div className="flex items-center justify-between mb-4">
                <h2 id="promos-heading" className="text-xl font-bold text-navy flex items-center gap-2">
                  <span aria-hidden="true">🔥</span>
                  Aktuální promo akce a slevové kódy ({offer.promos.length})
                </h2>
                <Link
                  href="/akce-a-kupony"
                  className="text-xs font-semibold text-green-dark hover:text-green transition-colors"
                >
                  Všechny akce →
                </Link>
              </div>
              <div className="space-y-4">
                {offer.promos.map((promo) => (
                  <div
                    key={promo.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-green/35 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {(() => {
                            const safeBadge = getSafePromoBadge(promo.badge, promo.code);
                            if (!safeBadge) return null;
                            return (
                              <span className="inline-flex items-center rounded-full bg-green/15 px-2.5 py-0.5 text-xs font-bold text-green-dark">
                                {safeBadge}
                              </span>
                            );
                          })()}
                          {cashbackDisplayLabel && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300 shadow-xs">
                              <span aria-hidden="true">💰</span> Kombinovatelné s cashbackem ({cashbackDisplayLabel})
                            </span>
                          )}
                          {(() => {
                            const validity = formatPromoValidUntil(promo.validUntil);
                            if (!validity) return null;
                            return (
                              <>
                                {validity.urgencyLabel && (
                                  <span className="inline-flex items-center rounded-full bg-rose-100 border border-rose-200 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-700">
                                    {validity.urgencyLabel}
                                  </span>
                                )}
                                <span className="text-xs text-slate-500">
                                  {validity.isLongTerm ? (
                                    validity.label
                                  ) : (
                                    <>
                                      Platí do{" "}
                                      <time dateTime={validity.iso}>{validity.label}</time>
                                    </>
                                  )}
                                </span>
                              </>
                            );
                          })()}
                        </div>
                        <h3 className="text-base font-bold text-navy">
                          {sanitizeCodeFromCopy(promo.title, promo.code)}
                        </h3>
                        {promo.description && (
                          <p className="text-sm text-slate-600">
                            {sanitizeCodeFromCopy(promo.description, promo.code)}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        {promo.code ? (
                          <CopyCodeButton
                            code={promo.code}
                            offerSlug={offer.slug}
                            offerName={offer.name}
                            offerLogo={offer.logo}
                            promoTitle={promo.title}
                            promoNote={promo.description}
                            cashbackLabel={cashbackDisplayLabel}
                            revealUrl={`/go/promo/${promo.trackingSlug}`}
                            revealId={promo.trackingSlug}
                          />
                        ) : (
                          <DealRevealButton
                            offerSlug={offer.slug}
                            offerName={offer.name}
                            offerLogo={offer.logo}
                            promoTitle={promo.title}
                            promoNote={promo.description}
                            cashbackLabel={cashbackDisplayLabel}
                            revealUrl={`/go/promo/${promo.trackingSlug}`}
                            revealId={`promo-${promo.trackingSlug}`}
                            label="Aktivovat akci"
                            categorySlug={offer.category.slug}
                            hasCashback={offer.cashbackAllowed}
                            gaLocation="offer_promo_list_deal"
                            size="sm"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Direct No-Code Deal-Reveal Card for partners without active promo codes */}
          {offer.promos.length === 0 && !offer.promoCode && (
            <section className="mt-10" aria-labelledby="direct-deal-heading">
              <div className="flex items-center justify-between mb-4">
                <h2
                  id="direct-deal-heading"
                  className="text-xl font-bold text-navy flex items-center gap-2"
                >
                  <span aria-hidden="true">⚡</span>
                  Aktuální slevy a akce — {offer.name}
                </h2>
                <Link
                  href="/akce-a-kupony"
                  className="text-xs font-semibold text-green-dark hover:text-green transition-colors"
                >
                  Všechny kupóny →
                </Link>
              </div>
              <div className="rounded-2xl border-2 border-green/25 bg-gradient-to-br from-emerald-50/40 via-white to-white p-5 sm:p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-green/15 px-2.5 py-0.5 text-xs font-bold text-green-dark">
                        Bez nutnosti kódu
                      </span>
                      {cashbackDisplayLabel && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                          <span aria-hidden="true">💰</span> + {cashbackDisplayLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-navy">
                      {offer.bonus
                        ? `${offer.name}: ${offer.bonus}`
                        : `Aktuální akční nabídky a výprodeje na ${offer.name}`}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Pro získání aktuálních slev u {offer.name} momentálně není potřeba zadávat
                      žádný slevový kód — výhody se uplatní přímo po přechodu do obchodu.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <DealRevealButton
                      offerSlug={offer.slug}
                      offerName={offer.name}
                      offerLogo={offer.logo}
                      promoTitle={
                        offer.bonus
                          ? `${offer.name}: ${offer.bonus}`
                          : `Aktuální slevy a akce u ${offer.name}`
                      }
                      promoNote={offer.bonusDescription}
                      cashbackLabel={cashbackDisplayLabel}
                      revealUrl={`/go/${offer.trackingSlug}`}
                      revealId={`${offer.slug}-direct-deal`}
                      label="Získat slevu"
                      categorySlug={offer.category.slug}
                      hasCashback={offer.cashbackAllowed}
                      gaLocation="offer_direct_deal_reveal"
                      size="md"
                      className="w-full sm:w-auto"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Recently Expired Promos & Coupons (Honest Historical SEO Section) */}
          {expiredPromos.length > 0 && (
            <section className="mt-10" aria-labelledby="expired-promos-heading">
              <div className="mb-3">
                <h2
                  id="expired-promos-heading"
                  className="text-base sm:text-lg font-bold text-slate-600 flex items-center gap-2"
                >
                  <span aria-hidden="true">🕒</span>
                  Nedávno ukončené akce a kupóny ({expiredPromos.length})
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Tyto časově omezené akce u {offer.name} již skončily. Podívejte se na aktuální
                  nabídku přímo u partnera.
                </p>
              </div>
              <div className="space-y-3">
                {expiredPromos.map((promo) => (
                  <div
                    key={promo.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 opacity-85"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                            Ukončeno
                            {promo.validUntil ? ` ${formatCzDate(promo.validUntil)}` : ""}
                          </span>
                          {promo.code && (
                            <span className="inline-flex items-center rounded-md border border-dashed border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-400 line-through">
                              {promo.code}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-600 line-through decoration-slate-400/70">
                          {promo.title}
                        </h3>
                        {promo.description && (
                          <p className="text-xs text-slate-500 line-clamp-2">{promo.description}</p>
                        )}
                      </div>
                      <div className="shrink-0">
                        <DealRevealButton
                          offerSlug={offer.slug}
                          offerName={offer.name}
                          offerLogo={offer.logo}
                          promoTitle={`Aktuální nabídka u ${offer.name}`}
                          promoNote="Předchozí akce již vypršela — zde můžete přejít přímo na aktuálně platné slevy u partnera."
                          cashbackLabel={cashbackDisplayLabel}
                          revealUrl={`/go/${offer.trackingSlug}`}
                          revealId={`expired-${promo.id}`}
                          label="Aktuální nabídka"
                          categorySlug={offer.category.slug}
                          hasCashback={offer.cashbackAllowed}
                          gaLocation="offer_expired_promo_fallback"
                          size="sm"
                          variant="subtle"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Quick Summary Facts Table */}
          <section className="mt-10 rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
            <h2 className="text-base font-bold text-navy mb-4">Rychlý přehled: {offer.name}</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
              <div className="flex justify-between sm:block border-b border-slate-200/70 pb-2">
                <dt className="text-slate-500 text-xs uppercase tracking-wider">Kategorie</dt>
                <dd className="font-semibold text-navy mt-0.5">{offer.category.name}</dd>
              </div>
              <div className="flex justify-between sm:block border-b border-slate-200/70 pb-2">
                <dt className="text-slate-500 text-xs uppercase tracking-wider">Hodnocení redakce</dt>
                <dd className="font-semibold text-navy mt-0.5">
                  {offer.rating ? `${offer.rating.toFixed(1)} / 5,0 ★` : "Ověřeno"}
                </dd>
              </div>
              {offer.bonus && (
                <div className="flex justify-between sm:block border-b border-slate-200/70 pb-2">
                  <dt className="text-slate-500 text-xs uppercase tracking-wider">Hlavní výhoda</dt>
                  <dd className="font-semibold text-green-dark mt-0.5">{offer.bonus}</dd>
                </div>
              )}
              {offer.promoCode && (
                <div className="flex justify-between sm:block border-b border-slate-200/70 pb-2">
                  <dt className="text-slate-500 text-xs uppercase tracking-wider">Slevový / Referral kód</dt>
                  <dd className="font-mono font-bold text-navy mt-0.5">{offer.promoCode}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* E-shop 3-Intent SEO Guide: Slevový kód + Doprava zdarma + Cashback */}
          {eshopIntent && (
            <section
              aria-label={`Jak ušetřit na ${offer.name}`}
              className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div
                id="slevove-kody"
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
              >
                <div>
                  <h2 className="text-base font-bold text-navy flex items-center gap-1.5">
                    <span aria-hidden="true">🎟️</span>
                    {offer.name} slevový kód
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {activeCodeCount > 0 ? (
                      <>
                        Pro {offer.name} máme pro {monthYearLower}{" "}
                        <strong className="text-navy">
                          {activeCodeCount}{" "}
                          {activeCodeCount === 1
                            ? "ověřený slevový kód"
                            : activeCodeCount < 5
                              ? "ověřené slevové kódy"
                              : "ověřených slevových kódů"}
                        </strong>
                        . Klikněte na „Zobrazit kód“ výše a vložte jej v košíku před zaplacením.
                      </>
                    ) : (
                      <>
                        Slevové kupóny pro {offer.name} hlídáme denně ({monthYearLower}). Aktuálně ušetříte přes
                        probíhající slevy a akce výše{cashbackDisplayLabel ? ` + cashback ${cashbackDisplayLabel}` : ""}.
                      </>
                    )}
                  </p>
                </div>
                <Link
                  href="/akce-a-kupony"
                  className="mt-3 inline-flex items-center text-xs font-semibold text-green-dark hover:underline"
                >
                  Všechny slevové kódy →
                </Link>
              </div>

              <div
                id="doprava-zdarma"
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
              >
                <div>
                  <h2 className="text-base font-bold text-navy flex items-center gap-1.5">
                    <span aria-hidden="true">🚚</span>
                    {offer.name} doprava zdarma
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {freeShippingPromo ? (
                      <>
                        Aktuálně aktivní:{" "}
                        <strong className="text-green-dark">{freeShippingPromo.title}</strong>. Otevřete akci v
                        přehledu výše a nakupujte bez poštovného.
                      </>
                    ) : (
                      <>
                        Chcete na {offer.name} ušetřit za poštovné? Sledujeme limity pro dopravu zdarma i časově
                        omezené akce typu Dny dopravy zdarma.
                      </>
                    )}
                  </p>
                </div>
                <Link
                  href="/doprava-zdarma"
                  className="mt-3 inline-flex items-center text-xs font-semibold text-green-dark hover:underline"
                >
                  E-shopy s dopravou zdarma →
                </Link>
              </div>

              <div
                id="cashback-navod"
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
              >
                <div>
                  <h2 className="text-base font-bold text-navy flex items-center gap-1.5">
                    <span aria-hidden="true">💰</span>
                    {offer.name} cashback
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {cashbackDisplayLabel ? (
                      <>
                        Proklikněte se přes BONUSLY na {offer.name} a získejte{" "}
                        <strong className="text-green-dark">cashback {cashbackDisplayLabel}</strong> zpět z každé
                        potvrzené objednávky do své peněženky ({monthYear}).
                      </>
                    ) : (
                      <>
                        Partner {offer.name} aktuálně cashback neumožňuje. Využijte však naplno všechny ověřené
                        slevové akce, výprodeje a kupóny zdarma.
                      </>
                    )}
                  </p>
                </div>
                <Link
                  href="/jak-funguje-cashback"
                  className="mt-3 inline-flex items-center text-xs font-semibold text-green-dark hover:underline"
                >
                  Jak funguje cashback →
                </Link>
              </div>
            </section>
          )}

          {/* Editorial Description */}
          <section className="mt-10">
            <h2 className="text-xl font-bold text-navy mb-4">
              Recenze, zkušenosti a návod: {offer.name}
            </h2>
            <div
              className="prose prose-slate max-w-none text-slate-700 leading-relaxed [&>h3]:text-lg [&>h3]:font-bold [&>h3]:text-navy [&>h3]:mt-6 [&>h3]:mb-3 [&>p]:mb-4 [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:space-y-2 [&>ul]:mb-6 [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:space-y-2 [&>ol]:mb-6 [&>strong]:text-navy [&>strong]:font-semibold"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(offer.description) }}
            />
          </section>

          {/* Requirements */}
          {offer.requirements.length > 0 && (
            <section className="mt-10 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-bold text-navy mb-4">Podmínky pro získání výhody</h2>
              <ul className="space-y-2.5">
                {offer.requirements.map((req, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                      className="w-5 h-5 text-green shrink-0 mt-0.5"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Pros & Cons */}
          {(offer.pros.length > 0 || offer.cons.length > 0) && (
            <section className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {offer.pros.length > 0 && (
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/30 p-5">
                  <h2 className="text-base font-bold text-navy mb-3">Hlavní výhody</h2>
                  <ul className="space-y-2">
                    {offer.pros.map((pro, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          aria-hidden="true"
                          className="w-4 h-4 text-green shrink-0 mt-0.5"
                        >
                          <path
                            fillRule="evenodd"
                            d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                            clipRule="evenodd"
                          />
                        </svg>
                        <span>{pro}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {offer.cons.length > 0 && (
                <div className="rounded-xl border border-red-200/60 bg-red-50/20 p-5">
                  <h2 className="text-base font-bold text-navy mb-3">Na co si dát pozor</h2>
                  <ul className="space-y-2">
                    {offer.cons.map((con, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          aria-hidden="true"
                          className="w-4 h-4 text-red-400 shrink-0 mt-0.5"
                        >
                          <path
                            fillRule="evenodd"
                            d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z"
                            clipRule="evenodd"
                          />
                        </svg>
                        <span>{con}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Bottom Conversion Box */}
          <section className="mt-10 rounded-2xl bg-navy p-6 sm:p-8 text-white">
            <h2 className="text-xl font-bold text-white">
              Připraveni využít nabídku {offer.name}?
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {offer.bonus
                ? `${offer.bonus}. Přejděte přes náš ověřený partnerský odkaz níže.`
                : `Přejděte na oficiální stránky ${offer.name} přes náš ověřený odkaz.`}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <CtaButton
                href={`/go/${offer.trackingSlug}`}
                size="md"
                gaOfferSlug={offer.slug}
                gaCategory={offer.category.slug}
                gaHasCashback={offer.cashbackAllowed}
                gaLocation="offer_bottom_cta"
                cashbackOfferName={offer.name}
                cashbackLabel={cashbackDisplayLabel}
              >
                {ctaText}
              </CtaButton>
              {offer.promoCode && (
                <CopyCodeButton
                  code={offer.promoCode}
                  offerSlug={offer.slug}
                  offerName={offer.name}
                  offerLogo={offer.logo}
                  promoNote={offer.promoCodeNote}
                  cashbackLabel={cashbackDisplayLabel}
                  revealUrl={`/go/${offer.trackingSlug}`}
                  revealId={`${offer.slug}-cta`}
                />
              )}
            </div>
          </section>

          {/* Indexable Native FAQ */}
          {faqItems.length > 0 && (
            <div className="mt-12">
              <Faq items={faqItems} title={`Často kladené otázky — ${offer.name}`} />
            </div>
          )}

          {/* Community Reviews Widget */}
          <OfferReviews
            offerSlug={offer.slug}
            offerName={offer.name}
            initialReviews={serializedReviews}
            isInstantDiscount={isInstantDiscountCategory}
          />

          {/* Verification date & E-E-A-T note */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            {offer.lastVerifiedAt && verifiedDateFormatted && (
              <p>
                Naposledy ověřil{" "}
                <Link href="/o-nas" className="font-semibold text-navy hover:text-green-dark">
                  Adam Mácha
                </Link>{" "}
                dne <time dateTime={offer.lastVerifiedAt.toISOString()}>{verifiedDateFormatted}</time>
              </p>
            )}
            <Link href="/jak-hodnotime" className="font-semibold text-green-dark hover:text-green">
              Jak hodnotíme a ověřujeme nabídky →
            </Link>
          </div>

          <div className="mt-6">
            <AffiliateDisclosure />
          </div>
        </article>

        {/* Sidebar */}
        <aside className="lg:col-span-1">
          <div className="sticky top-20 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-bold text-navy">{offer.name}</h2>
                {offer.rating && (
                  <span className="text-xs font-bold text-amber-600">
                    ★ {(userRatingAvg ?? offer.rating).toFixed(1)}
                  </span>
                )}
              </div>
              {offer.bonus && (
                <p className="text-sm text-green-dark font-semibold mb-4">{offer.bonus}</p>
              )}
              {cashbackDisplayLabel && (
                <div className="mb-4 rounded-xl bg-navy px-3.5 py-2.5 text-white border border-amber-400/35">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                      <span aria-hidden="true">💰</span> {cashbackDisplayLabel}
                    </span>
                    <Link
                      href="/jak-funguje-cashback"
                      className="text-[11px] font-medium text-slate-300 hover:text-white underline underline-offset-2 shrink-0"
                    >
                      Jak to funguje?
                    </Link>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    Navíc do BONUSLY peněženky po přihlášení zdarma
                  </p>
                </div>
              )}
              {offer.promoCode && (
                <div className="mb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    {isReferralCode ? "Doporučovací kód" : "Slevový kód"}
                  </p>
                  <CopyCodeButton
                    code={offer.promoCode}
                    offerSlug={offer.slug}
                    offerName={offer.name}
                    offerLogo={offer.logo}
                    promoNote={offer.promoCodeNote}
                    cashbackLabel={cashbackDisplayLabel}
                    revealUrl={`/go/${offer.trackingSlug}`}
                    revealId={`${offer.slug}-sidebar`}
                    className="w-full"
                  />
                </div>
              )}
              <CtaButton
                href={`/go/${offer.trackingSlug}`}
                size="md"
                className="w-full"
                gaOfferSlug={offer.slug}
                gaCategory={offer.category.slug}
                gaHasCashback={offer.cashbackAllowed}
                gaLocation="offer_sidebar"
                cashbackOfferName={offer.name}
                cashbackLabel={cashbackDisplayLabel}
              >
                {ctaText}
              </CtaButton>
              <p className="mt-3 text-center text-[11px] text-slate-400">
                Ověřený partnerský odkaz · Bez navýšení ceny
              </p>
              {clicks30d >= 3 && (
                <p className="mt-1.5 text-center text-[11px] font-semibold text-slate-500">
                  👥 Využito {clicks30d.toLocaleString("cs-CZ")}× za posledních 30 dní
                </p>
              )}
            </div>

            {higherCashbackPeers.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-navy flex items-center gap-1.5">
                    <span aria-hidden="true">💰</span>
                    {hasStrictlyHigherPeer
                      ? `Vyšší cashback v kategorii ${offer.category.name}`
                      : `Podobné obchody s cashbackem`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Porovnejte odměny u ověřených alternativ
                  </p>
                </div>
                <ul className="space-y-2.5">
                  {higherCashbackPeers.map((peer) => {
                    const isHigher =
                      currentCashbackPercent > 0 && peer.percent > currentCashbackPercent;
                    return (
                      <li key={peer.slug}>
                        <Link
                          href={`/nabidky/${peer.slug}`}
                          className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 hover:border-green/40 hover:bg-emerald-50/30 transition-all"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <OfferLogo logo={peer.logo} name={peer.name} size="search" />
                            <div className="min-w-0">
                              <span className="block truncate text-xs font-bold text-navy group-hover:text-green-dark transition-colors">
                                {peer.name}
                              </span>
                              {isHigher && (
                                <span className="text-[10px] font-bold text-green-dark">
                                  ↑ Vyšší odměna
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                            {peer.userCashbackLabel}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <Link
              href={`/kategorie/${offer.category.slug}`}
              className="block rounded-xl border border-slate-200 bg-white p-5 hover:border-green/30 transition-colors"
            >
              <p className="text-xs text-slate-400 mb-1">Další nabídky v kategorii</p>
              <p className="font-semibold text-navy flex items-center justify-between">
                <span>
                  {offer.category.icon} {offer.category.name}
                </span>
                <span aria-hidden="true" className="text-green-dark">
                  →
                </span>
              </p>
            </Link>

            {comparisons.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Srovnání s konkurencí
                </p>
                <ul className="space-y-2.5">
                  {comparisons.map((comp) => (
                    <li key={comp.slug}>
                      <Link
                        href={`/porovnani/${comp.slug}`}
                        className="text-sm font-medium text-navy hover:text-green-dark transition-colors flex items-center justify-between gap-2"
                      >
                        <span>{comp.title}</span>
                        <span aria-hidden="true" className="text-slate-400 shrink-0">
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Link
              href="/kalkulacka-bonusu"
              className="block rounded-xl border border-green/25 bg-green/5 p-5 hover:bg-green/10 transition-colors"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-green-dark mb-1">
                🧮 Kalkulačka 2026
              </p>
              <p className="text-sm font-bold text-navy">
                Spočítejte si celkový bonus ze všech nabídek →
              </p>
            </Link>
          </div>
        </aside>
      </div>

      <div className="mt-16 space-y-12 border-t border-slate-100 pt-12">
        <RelatedOffers offers={relatedOffers} />
        <RelatedArticles articles={relatedArticles} />
      </div>

      <OfferStickyBar
        name={offer.name}
        offerSlug={offer.slug}
        categorySlug={offer.category.slug}
        hasCashback={offer.cashbackAllowed}
        cashbackLabel={cashbackDisplayLabel}
        bonus={offer.bonus}
        promoCode={offer.promoCode}
        ctaLabel={offer.ctaLabel}
        href={`/go/${offer.trackingSlug}`}
      />
    </div>
  );
}
