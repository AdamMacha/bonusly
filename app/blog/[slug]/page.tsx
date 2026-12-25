import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { RelatedOffers } from "@/components/related-offers";
import { RelatedArticles } from "@/components/related-articles";
import { NewsletterForm } from "@/components/newsletter-form";
import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { parseArticleMarkdown } from "@/lib/markdown";
import { calculateReadingTime } from "@/lib/reading-time";
import { ArticleOfferHeroCta, ArticleOfferBottomCta } from "@/components/article-offer-cta";
import { ArticleDealsWidget, type ArticleDealItem } from "@/components/article-deals-widget";
import { ExtensionStrip, ExtensionSidebarCard } from "@/components/extension-strip";
import { ArticleStickyBar } from "@/components/article-sticky-bar";
import {
  buildCanonical,
  cleanSeoTitle,
  getBaseUrl,
  getComparisonsForOffer,
  getFounderPersonSchema,
} from "@/lib/seo";
import { formatCzDate } from "@/lib/date";

export const revalidate = 86400;

interface Props {
  params: Promise<{ slug: string }>;
}

const getArticleBySlug = cache(async (slug: string) => {
  return prisma.article.findUnique({
    where: { slug },
    include: {
      category: true,
      author: true,
      offer: {
        include: { category: true },
      },
    },
  });
});

function trimAtWordBoundary(text: string, maxLen = 62): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 35 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:\-–+&]+$/, "").trim()}…`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article || article.draft) return {};

  const rawTitle = cleanSeoTitle(article.seoTitle || article.title);
  const title = trimAtWordBoundary(rawTitle, 62);
  const fullTitle = title.length > 52 ? title : `${title} | ZISKLY`;
  const description = article.seoDescription || article.excerpt;
  const canonical = article.canonicalUrl || buildCanonical(`/blog/${article.slug}`);
  const baseUrl = getBaseUrl();
  const ogImage = article.featuredImage
    ? article.featuredImage.startsWith("http")
      ? article.featuredImage
      : `${baseUrl}${article.featuredImage}`
    : `${baseUrl}/opengraph-image`;

  return {
    title: title.length > 52 ? { absolute: title } : title,
    description,
    keywords: article.keywords.length > 0 ? article.keywords : undefined,
    alternates: { canonical },
    openGraph: {
      type: "article",
      url: canonical,
      title: fullTitle,
      description,
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      authors: [article.author.name],
      images: [{ url: ogImage, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage],
    },
  };
}

export async function generateStaticParams() {
  try {
    const articles = await prisma.article.findMany({ where: { draft: false }, select: { slug: true } });
    return articles.map((a) => ({ slug: a.slug }));
  } catch {
    return [];
  }
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article || article.draft) notFound();

  let targetOffer = article.offer;
  if (!targetOffer) {
    targetOffer = await prisma.offer.findFirst({
      where: { categoryId: article.categoryId, active: true },
      include: { category: true },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    });
  }

  // Extrahujeme všechny unikátní obchody odkazované přímo z textu článku (/nabidky/[slug])
  const linkedSlugs = Array.from(
    new Set(
      Array.from(article.content.matchAll(/\/nabidky\/([a-z0-9-]+)/gi)).map((m) =>
        m[1].toLowerCase()
      )
    )
  );
  const isRoundupArticle = linkedSlugs.length >= 3;
  const now = new Date();

  const [linkedOffersWithPromos, categoryRelatedOffers, relatedArticles] = await Promise.all([
    isRoundupArticle
      ? prisma.offer.findMany({
          where: {
            slug: { in: linkedSlugs },
            active: true,
          },
          select: {
            id: true,
            slug: true,
            name: true,
            shortDescription: true,
            logo: true,
            bonus: true,
            promoCode: true,
            trackingSlug: true,
            cashbackAllowed: true,
            userCashbackLabel: true,
            rating: true,
            verified: true,
            featured: true,
            priority: true,
            category: { select: { name: true, slug: true } },
            promos: {
              where: {
                active: true,
                OR: [{ validUntil: null }, { validUntil: { gte: now } }],
              },
              select: {
                id: true,
                title: true,
                badge: true,
                code: true,
                validUntil: true,
                trackingSlug: true,
              },
              orderBy: [{ code: "desc" }, { validUntil: "asc" }, { order: "asc" }],
              take: 3,
            },
          },
          orderBy: [{ priority: "desc" }, { rating: "desc" }],
        })
      : Promise.resolve([]),
    prisma.offer.findMany({
      where: {
        categoryId: article.categoryId,
        active: true,
        id: targetOffer ? { not: targetOffer.id } : undefined,
      },
      select: {
        slug: true,
        name: true,
        shortDescription: true,
        logo: true,
        bonus: true,
        promoCode: true,
        cashbackAllowed: true,
        userCashbackLabel: true,
        rating: true,
        verified: true,
        featured: true,
        category: { select: { name: true, slug: true } },
      },
      orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
      take: 3,
    }),
    prisma.article.findMany({
      where: { categoryId: article.categoryId, draft: false, slug: { not: article.slug } },
      select: {
        slug: true,
        title: true,
        excerpt: true,
        featuredImage: true,
        publishedAt: true,
        category: { select: { name: true, slug: true } },
        author: { select: { name: true, avatar: true } },
      },
      orderBy: { publishedAt: "desc" },
      take: 3,
    }),
  ]);

  // Pro nákupní průvodce zobrazujeme relevantní cashback e-shopy z článku (ne Tipsport z kategorie bonusy)
  const linkedCashbackOffers = linkedOffersWithPromos.filter(
    (o) => o.cashbackAllowed && o.slug !== targetOffer?.slug
  );
  const relatedOffers =
    isRoundupArticle && linkedCashbackOffers.length >= 3
      ? linkedCashbackOffers.slice(0, 3)
      : categoryRelatedOffers;

  // Sestavíme interaktivní seznam ověřených kódů a akcí (1 kód / akce na kód, max 12 položek)
  const seenCodeKeys = new Set<string>();
  const articleDeals: ArticleDealItem[] = [];
  if (isRoundupArticle) {
    const codeDeals: ArticleDealItem[] = [];
    const saleDeals: ArticleDealItem[] = [];
    for (const o of linkedOffersWithPromos) {
      if (!o.cashbackAllowed) continue;
      for (const p of o.promos) {
        if (!p.trackingSlug) continue;
        const codeKey = p.code ? `${o.slug}:${p.code.toLowerCase()}` : null;
        if (codeKey) {
          if (seenCodeKeys.has(codeKey)) continue;
          seenCodeKeys.add(codeKey);
        }
        const item: ArticleDealItem = {
          id: p.id,
          offerSlug: o.slug,
          offerName: o.name,
          offerLogo: o.logo,
          offerTrackingSlug: o.trackingSlug,
          categorySlug: o.category.slug,
          cashbackLabel: o.userCashbackLabel,
          title: p.title,
          badge: p.badge,
          code: p.code,
          validUntil: p.validUntil,
          promoTrackingSlug: p.trackingSlug,
        };
        if (p.code) codeDeals.push(item);
        else saleDeals.push(item);
      }
    }
    articleDeals.push(...codeDeals.slice(0, 10), ...saleDeals.slice(0, Math.max(0, 12 - codeDeals.length)));
  }

  // Sidebar top 5 obchodů pro rychlý proklik (/go/[slug])
  const sidebarOffers = (
    isRoundupArticle && linkedOffersWithPromos.some((o) => o.cashbackAllowed)
      ? [
          ...(targetOffer && targetOffer.cashbackAllowed
            ? [
                {
                  slug: targetOffer.slug,
                  name: targetOffer.name,
                  trackingSlug: targetOffer.trackingSlug,
                  userCashbackLabel: targetOffer.userCashbackLabel,
                  categorySlug: targetOffer.category.slug,
                },
              ]
            : []),
          ...linkedCashbackOffers.map((o) => ({
            slug: o.slug,
            name: o.name,
            trackingSlug: o.trackingSlug,
            userCashbackLabel: o.userCashbackLabel,
            categorySlug: o.category.slug,
          })),
        ]
      : [
          ...(targetOffer
            ? [
                {
                  slug: targetOffer.slug,
                  name: targetOffer.name,
                  trackingSlug: targetOffer.trackingSlug,
                  userCashbackLabel: targetOffer.userCashbackLabel,
                  categorySlug: targetOffer.category.slug,
                },
              ]
            : []),
          ...categoryRelatedOffers.map((o) => ({
            slug: o.slug,
            name: o.name,
            trackingSlug: o.slug,
            userCashbackLabel: o.userCashbackLabel,
            categorySlug: o.category.slug,
          })),
        ]
  ).slice(0, 5);

  const baseUrl = getBaseUrl();
  const pageUrl = buildCanonical(`/blog/${article.slug}`);
  const schemaImage = article.featuredImage
    ? article.featuredImage.startsWith("http")
      ? article.featuredImage
      : `${baseUrl}${article.featuredImage}`
    : `${baseUrl}/opengraph-image`;
  const { html, toc, faqs, wordCount } = parseArticleMarkdown(article.content);
  const readingTime = calculateReadingTime(article.content);
  const comparisons = targetOffer ? getComparisonsForOffer(targetOffer.slug) : [];
  const isOrgAuthor = /redakce|ziskly/i.test(article.author.name);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Article",
              "@id": `${pageUrl}#article`,
              headline: article.title,
              description: article.seoDescription || article.excerpt,
              image: [schemaImage],
              author: isOrgAuthor
                ? { "@type": "Organization", name: article.author.name, url: `${baseUrl}/o-nas` }
                : getFounderPersonSchema(baseUrl, "Zakladatel a finanční analytik ZISKLY"),
              datePublished: article.publishedAt?.toISOString(),
              dateModified: article.updatedAt.toISOString(),
              wordCount,
              ...(article.keywords.length > 0 && { keywords: article.keywords.join(", ") }),
              inLanguage: "cs-CZ",
              speakable: {
                "@type": "SpeakableSpecification",
                cssSelector: [".geo-answer-capsule"],
              },
              mainEntityOfPage: {
                "@type": "WebPage",
                "@id": pageUrl,
              },
              publisher: {
                "@type": "Organization",
                "@id": `${baseUrl}/#organization`,
                name: "ZISKLY",
                url: `${baseUrl}/`,
                logo: {
                  "@type": "ImageObject",
                  url: `${baseUrl}/logo.png`,
                },
              },
              url: pageUrl,
            },
            {
              "@type": "BreadcrumbList",
              "@id": `${pageUrl}#breadcrumb`,
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "ZISKLY", item: `${baseUrl}/` },
                { "@type": "ListItem", position: 2, name: "Blog", item: `${baseUrl}/blog` },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: article.category.name,
                  item: `${baseUrl}/kategorie/${article.category.slug}`,
                },
                { "@type": "ListItem", position: 4, name: article.title, item: pageUrl },
              ],
            },
            ...(faqs.length > 0
              ? [
                  {
                    "@type": "FAQPage",
                    "@id": `${pageUrl}#faq`,
                    inLanguage: "cs-CZ",
                    mainEntity: faqs.map((f) => ({
                      "@type": "Question",
                      name: f.question,
                      acceptedAnswer: { "@type": "Answer", text: f.answer },
                    })),
                  },
                ]
              : []),
          ],
        }}
      />

      <Breadcrumbs
        items={[
          { label: "Blog", href: "/blog" },
          { label: article.category.name, href: `/kategorie/${article.category.slug}` },
          { label: article.title },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] gap-10 xl:gap-12 items-start">
      <article className="min-w-0">
        <header className="mb-8">
          <Link
            href={`/kategorie/${article.category.slug}`}
            className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors mb-4"
          >
            {article.category.name}
          </Link>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight leading-tight">
            {article.title}
          </h1>
          <p className="geo-answer-capsule mt-4 text-lg text-slate-600 leading-relaxed">
            {article.excerpt}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-500">
            <Link href="/o-nas" className="flex items-center gap-2.5 hover:text-navy transition-colors">
              <div className="w-8 h-8 rounded-full bg-navy text-green flex items-center justify-center font-bold text-xs">
                {article.author.name
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <span className="font-semibold text-navy">{article.author.name}</span>
            </Link>
            <span>·</span>
            {article.publishedAt && (
              <time dateTime={article.publishedAt.toISOString()}>
                Aktualizováno:{" "}
                {formatCzDate(article.updatedAt, {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </time>
            )}
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <svg aria-hidden="true" className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {readingTime} min čtení ({wordCount} slov)
            </span>
          </div>
        </header>

        {article.featuredImage && (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl mb-8 shadow-md border border-slate-100">
            <Image
              src={article.featuredImage}
              alt={article.title}
              fill
              preload
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
            />
          </div>
        )}

        {/* Table of Contents (Obsah článku) */}
        {toc.length >= 2 && (
          <nav
            aria-label="Obsah článku"
            className="my-8 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Obsah průvodce
            </p>
            <ol className="space-y-1.5 text-sm list-decimal list-inside">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="font-medium text-navy hover:text-green-dark transition-colors underline-offset-2 hover:underline"
                  >
                    {item.text}
                  </a>
                </li>
              ))}
              {faqs.length > 0 && (
                <li>
                  <a
                    href="#faq-heading"
                    className="font-medium text-navy hover:text-green-dark transition-colors underline-offset-2 hover:underline"
                  >
                    Často kladené otázky ({faqs.length})
                  </a>
                </li>
              )}
            </ol>
          </nav>
        )}

        {/* Hero Conversion CTA Box */}
        {targetOffer && <ArticleOfferHeroCta offer={targetOffer} />}

        {/* Interactive Promo Codes & Deals Table (auto-populated for roundup articles) */}
        {articleDeals.length > 0 && (
          <ArticleDealsWidget
            deals={articleDeals}
            title="Ověřené slevové kódy a akce z článku"
          />
        )}

        <div
          className="prose prose-slate max-w-none text-slate-700 leading-relaxed [&>h2]:scroll-mt-24 [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:text-navy [&>h2]:mt-10 [&>h2]:mb-4 [&>h3]:text-xl [&>h3]:font-bold [&>h3]:text-navy [&>h3]:mt-6 [&>h3]:mb-3 [&>p]:mb-4 [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:space-y-2 [&>ul]:mb-6 [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:space-y-2 [&>ol]:mb-6 [&>table]:w-full [&>table]:text-sm [&>table]:border-collapse [&>table]:my-6 [&>table_th]:bg-slate-50 [&>table_th]:text-left [&>table_th]:p-3 [&>table_th]:border [&>table_th]:border-slate-200 [&>table_td]:p-3 [&>table_td]:border [&>table_td]:border-slate-200 [&>blockquote]:border-l-4 [&>blockquote]:border-green [&>blockquote]:pl-4 [&>blockquote]:italic [&>blockquote]:text-slate-600 [&>strong]:text-navy [&>strong]:font-semibold"
          dangerouslySetInnerHTML={{ __html: html }}
        />

        {/* Article FAQ Section with FAQPage JSON-LD */}
        {faqs.length > 0 && (
          <div className="mt-12">
            <Faq items={faqs} title="Často kladené otázky" />
          </div>
        )}

        {/* Topical Triangle: Direct links to relevant comparisons */}
        {comparisons.length > 0 && (
          <section className="mt-10 rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
            <h2 className="text-base font-bold text-navy mb-3">
              Související srovnání s konkurencí
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {comparisons.map((c) => (
                <Link
                  key={c.slug}
                  href={`/porovnani/${c.slug}`}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-navy hover:border-green/40 hover:text-green-dark transition-colors flex items-center justify-between"
                >
                  <span>{c.title}</span>
                  <span aria-hidden="true" className="text-green-dark">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Bottom Conversion CTA Box */}
        {targetOffer && <ArticleOfferBottomCta offer={targetOffer} />}

        {targetOffer?.cashbackAllowed && (
          <ExtensionStrip
            offerName={isRoundupArticle ? undefined : targetOffer.name}
            cashbackLabel={isRoundupArticle ? undefined : targetOffer.userCashbackLabel}
            mode={isRoundupArticle ? "general" : "cashback"}
            compact
            className="mt-6 lg:hidden"
          />
        )}

        {/* Author E-E-A-T Bio Card */}
        <aside className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 flex items-start gap-4">
          <div className="w-12 h-12 shrink-0 rounded-xl bg-navy text-green flex items-center justify-center font-black text-base">
            {article.author.name
              .split(" ")
              .map((p) => p[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Autor článku</p>
            <Link href="/o-nas" className="text-base font-bold text-navy hover:text-green-dark">
              {article.author.name}
            </Link>
            {article.author.bio && (
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{article.author.bio}</p>
            )}
            <Link
              href="/jak-hodnotime"
              className="mt-2 inline-block text-xs font-semibold text-green-dark hover:text-green"
            >
              Jak ověřujeme fakta a bonusy →
            </Link>
          </div>
        </aside>
      </article>

      {/* Desktop Sticky Right Sidebar */}
      <aside
        aria-label="Rychlé akce a rozšíření"
        className="hidden lg:block sticky top-24 space-y-5"
      >
        <ExtensionSidebarCard
          offerName={targetOffer?.name || "partnerských e-shopech"}
          cashbackLabel={targetOffer?.userCashbackLabel}
          mode={targetOffer?.cashbackAllowed ? "cashback" : "coupons"}
          customTitle={
            isRoundupArticle
              ? "Cashback automaticky v každém e-shopu"
              : undefined
          }
          customDescription={
            isRoundupArticle
              ? "Nakupujete ve výprodeji na více obchodech? ZISKLY Asistent vás jedním kliknutím upozorní na 50/50 cashback i platné kódy v 950+ e-shopech."
              : undefined
          }
        />

        {sidebarOffers.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
              {isRoundupArticle ? "Top akce k aktivaci" : "Rychlý přehled"}
            </p>
            <ul className="divide-y divide-slate-100">
              {sidebarOffers.map((item) => (
                <li key={item.slug} className="flex items-center justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link
                      href={`/nabidky/${item.slug}`}
                      className="block text-sm font-bold text-navy hover:text-green-dark truncate transition-colors"
                    >
                      {item.name}
                    </Link>
                    {item.userCashbackLabel && (
                      <span className="text-[11px] font-semibold text-green-dark">
                        {item.userCashbackLabel}
                      </span>
                    )}
                  </div>
                  <a
                    href={`/go/${item.trackingSlug}`}
                    target="_blank"
                    rel="nofollow sponsored noopener"
                    data-ga-offer={item.slug}
                    data-ga-category={item.categorySlug}
                    data-ga-location="article_sidebar_cta"
                    className="shrink-0 rounded-lg bg-green hover:bg-green-light px-3 py-1.5 text-[11px] font-extrabold text-navy transition-colors whitespace-nowrap"
                  >
                    Aktivovat →
                  </a>
                </li>
              ))}
            </ul>
            {articleDeals.length > 0 && (
              <a
                href="#overene-kody"
                className="mt-3 block w-full rounded-xl bg-slate-50 border border-slate-200 py-2 text-center text-xs font-bold text-navy hover:border-green/40 hover:text-green-dark transition-colors"
              >
                Zobrazit všechny kódy ({articleDeals.length}) ↓
              </a>
            )}
          </div>
        )}

        {toc.length >= 3 && (
          <nav
            aria-label="Rychlá navigace článkem"
            className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              V tomto článku
            </p>
            <ol className="space-y-1.5 text-xs">
              {toc.slice(0, 7).map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="block text-slate-600 hover:text-green-dark font-medium leading-snug transition-colors"
                  >
                    {item.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </aside>
      </div>

      {targetOffer && <ArticleStickyBar offer={targetOffer} />}

      <div className="max-w-3xl mt-12 rounded-xl bg-slate-50 border border-slate-100 p-8">
        <h2 className="text-lg font-bold text-navy mb-2">Líbil se vám průvodce?</h2>
        <p className="text-sm text-slate-500 mb-4">
          Přihlaste se k odběru novinek a nepropásněte žádný nový bonus ani slevový kód.
        </p>
        <NewsletterForm />
      </div>

      <div className="mt-16 space-y-12 border-t border-slate-100 pt-12">
        <RelatedOffers offers={relatedOffers} />
        <RelatedArticles articles={relatedArticles} />
      </div>
    </div>
  );
}
