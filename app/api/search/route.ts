import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { matchesSearchQuery, scoreOfferSearchMatch } from "@/lib/search";

const getCachedSearchCatalog = unstable_cache(
  async () => {
    const [offers, articles] = await Promise.all([
      prisma.offer.findMany({
        where: { active: true },
        select: {
          slug: true,
          name: true,
          shortDescription: true,
          bonus: true,
          promoCode: true,
          logo: true,
          rating: true,
          featured: true,
          priority: true,
          cashbackAllowed: true,
          userCashbackLabel: true,
          category: { select: { name: true, slug: true } },
        },
        orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
      }),
      prisma.article.findMany({
        where: { draft: false },
        select: {
          slug: true,
          title: true,
          excerpt: true,
          keywords: true,
          category: { select: { name: true, slug: true } },
        },
        orderBy: { publishedAt: "desc" },
      }),
    ]);
    return { offers, articles };
  },
  ["ziskly-search-catalog-v2"],
  { revalidate: 300 }
);

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  const { offers: allOffers, articles: allArticles } =
    await getCachedSearchCatalog();

  if (!q) {
    const featuredOffers = allOffers.slice(0, 8).map((o) => ({
      slug: o.slug,
      name: o.name,
      bonus: o.bonus,
      promoCode: o.promoCode,
      logo: o.logo,
      rating: o.rating,
      cashbackAllowed: o.cashbackAllowed,
      userCashbackLabel: o.userCashbackLabel,
      category: { name: o.category.name },
    }));

    return NextResponse.json(
      {
        offers: featuredOffers,
        articles: [],
        totalOffers: allOffers.length,
        totalArticles: 0,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  }

  const allMatchedOffers = allOffers
    .filter((o) => {
      const hay = `${o.name} ${o.slug} ${o.shortDescription} ${o.bonus || ""} ${o.promoCode || ""} ${o.category.name} ${o.category.slug}`;
      return matchesSearchQuery(hay, q);
    })
    .sort((a, b) => scoreOfferSearchMatch(b, q) - scoreOfferSearchMatch(a, q));

  const matchedOffers = allMatchedOffers.slice(0, 8).map((o) => ({
    slug: o.slug,
    name: o.name,
    bonus: o.bonus,
    promoCode: o.promoCode,
    logo: o.logo,
    rating: o.rating,
    cashbackAllowed: o.cashbackAllowed,
    userCashbackLabel: o.userCashbackLabel,
    category: { name: o.category.name },
  }));

  const allMatchedArticles = allArticles.filter((a) => {
    const hay = `${a.title} ${a.excerpt} ${a.keywords.join(" ")} ${a.category.name}`;
    return matchesSearchQuery(hay, q);
  });

  const matchedArticles = allMatchedArticles.slice(0, 4).map((a) => ({
    slug: a.slug,
    title: a.title,
    category: { name: a.category.name },
  }));

  return NextResponse.json(
    {
      offers: matchedOffers,
      articles: matchedArticles,
      totalOffers: allMatchedOffers.length,
      totalArticles: allMatchedArticles.length,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    }
  );
}
