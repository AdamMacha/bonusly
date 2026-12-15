import { prisma } from "@/lib/db";
import { NO_COUPON_OFFER_SLUGS } from "@/lib/offer-seo";
import { extractCookieDuration } from "@/lib/offer-terms";

export interface CategoryCashbackBenchmark {
  slug: string;
  name: string;
  totalOffers: number;
  cashbackOffers: number;
  pctSampleSize: number;
  avgPct: number;
  medianPct: number;
  maxPct: number;
  promoCount: number;
}

export interface FeaturedFinancialOfferStat {
  slug: string;
  name: string;
  categorySlug: string;
  bonus: string | null;
  cashbackLabel: string | null;
  highlightCzk: number | null;
  trackingSlug: string;
}

export interface BonusIndexSnapshot {
  generatedAt: Date;
  totalActiveOffers: number;
  totalEshopOffers: number;
  totalCashbackOffers: number;
  totalActivePromos: number;
  totalVerifiedCodes: number;
  noCouponMerchantsCount: number;
  overallEshopAvgPct: number;
  overallEshopMedianPct: number;
  overallEshopMaxPct: number;
  categoryBenchmarks: CategoryCashbackBenchmark[];
  personalBankBonusRows: FeaturedFinancialOfferStat[];
  personalBankCashTotalCzk: number;
  investBonusRows: FeaturedFinancialOfferStat[];
  investCashTotalCzk: number;
  insuranceAvgPct: number;
  insuranceMaxPct: number;
  shortCookieExamples: Array<{ slug: string; name: string; cookieDuration: string }>;
}

const ESHOP_CATEGORY_SLUGS = new Set([
  "krasa-a-zdravi",
  "dum-a-zahrada",
  "moda-a-doplnky",
  "nakupy-a-volny-cas",
  "elektro",
  "zvirata-a-darky",
]);

function extractCashbackPercent(label?: string | null): number | null {
  if (!label) return null;
  const match = label.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (!match) return null;
  const val = parseFloat(match[1].replace(",", "."));
  return Number.isFinite(val) && val > 0 && val <= 40 ? val : null;
}

function median(sortedAsc: number[]): number {
  if (sortedAsc.length === 0) return 0;
  const mid = Math.floor(sortedAsc.length / 2);
  if (sortedAsc.length % 2 === 0) {
    return (sortedAsc[mid - 1] + sortedAsc[mid]) / 2;
  }
  return sortedAsc[mid];
}

// Ověřené neúvěrové peněžní vstupní odměny pro fyzické osoby (bez půjček a podnikatelských účtů)
const PERSONAL_BANK_KNOWN_MAX_CZK: Record<string, number> = {
  raiffeisenbank: 3000,
  mbank: 1000,
  revolut: 500,
  "mbank-sporici-ucet": 250,
};

const INVEST_KNOWN_MIN_CZK: Record<string, number> = {
  investown: 1500,
  bondster: 500,
  roier: 450,
  "patria-finance": 310,
  rondainvest: 250,
  portu: 200,
  "trading-212": 200, // minimální hodnota akcie zdarma 8 EUR ≈ 200 Kč (až 100 EUR ≈ 2 500 Kč)
  "portu-gallery": 100,
};

export async function getBonusIndexSnapshot(): Promise<BonusIndexSnapshot> {
  const now = new Date();
  const [categories, offers, totalActivePromos, totalVerifiedCodes] = await Promise.all([
    prisma.category.findMany({
      orderBy: { order: "asc" },
      select: { slug: true, name: true },
    }),
    prisma.offer.findMany({
      where: { active: true },
      orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
      select: {
        slug: true,
        name: true,
        bonus: true,
        userCashbackLabel: true,
        cashbackAllowed: true,
        partnerCommissionRate: true,
        trackingSlug: true,
        category: { select: { slug: true, name: true } },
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
    }),
    prisma.offerPromo.count({
      where: {
        active: true,
        OR: [{ validUntil: null }, { validUntil: { gte: now } }],
      },
    }),
    prisma.offerPromo.count({
      where: {
        active: true,
        code: { not: null },
        OR: [{ validUntil: null }, { validUntil: { gte: now } }],
      },
    }),
  ]);

  const categoryBenchmarks: CategoryCashbackBenchmark[] = [];
  const allEshopPcts: number[] = [];
  let totalEshopOffers = 0;

  for (const cat of categories) {
    if (!ESHOP_CATEGORY_SLUGS.has(cat.slug)) continue;
    const catOffers = offers.filter((o) => o.category.slug === cat.slug);
    totalEshopOffers += catOffers.length;

    const cashbackOffers = catOffers.filter(
      (o) => o.cashbackAllowed || Boolean(o.userCashbackLabel)
    ).length;

    const pcts = catOffers
      .map((o) => extractCashbackPercent(o.userCashbackLabel))
      .filter((x): x is number => x !== null)
      .sort((a, b) => a - b);

    allEshopPcts.push(...pcts);

    const avgPct =
      pcts.length > 0 ? Number((pcts.reduce((s, v) => s + v, 0) / pcts.length).toFixed(2)) : 0;
    const medianPct = Number(median(pcts).toFixed(2));
    const maxPct = pcts.length > 0 ? pcts[pcts.length - 1] : 0;
    const promoCount = catOffers.reduce((s, o) => s + o._count.promos, 0);

    categoryBenchmarks.push({
      slug: cat.slug,
      name: cat.name,
      totalOffers: catOffers.length,
      cashbackOffers,
      pctSampleSize: pcts.length,
      avgPct,
      medianPct,
      maxPct,
      promoCount,
    });
  }

  categoryBenchmarks.sort((a, b) => b.avgPct - a.avgPct);
  allEshopPcts.sort((a, b) => a - b);

  const insurancePcts = offers
    .filter((o) => o.category.slug === "pojisteni-a-sluzby")
    .map((o) => extractCashbackPercent(o.userCashbackLabel))
    .filter((x): x is number => x !== null)
    .sort((a, b) => a - b);

  const personalBankBonusRows: FeaturedFinancialOfferStat[] = offers
    .filter((o) => o.category.slug === "banky" && o.slug in PERSONAL_BANK_KNOWN_MAX_CZK)
    .map((o) => ({
      slug: o.slug,
      name: o.name,
      categorySlug: o.category.slug,
      bonus: o.bonus,
      cashbackLabel: o.userCashbackLabel,
      highlightCzk: PERSONAL_BANK_KNOWN_MAX_CZK[o.slug] ?? null,
      trackingSlug: o.trackingSlug,
    }))
    .sort((a, b) => (b.highlightCzk ?? 0) - (a.highlightCzk ?? 0));

  const investBonusRows: FeaturedFinancialOfferStat[] = offers
    .filter((o) => o.category.slug === "finance" && o.slug in INVEST_KNOWN_MIN_CZK)
    .map((o) => ({
      slug: o.slug,
      name: o.name,
      categorySlug: o.category.slug,
      bonus: o.bonus,
      cashbackLabel: o.userCashbackLabel,
      highlightCzk: INVEST_KNOWN_MIN_CZK[o.slug] ?? null,
      trackingSlug: o.trackingSlug,
    }))
    .sort((a, b) => (b.highlightCzk ?? 0) - (a.highlightCzk ?? 0));

  const personalBankCashTotalCzk = personalBankBonusRows.reduce(
    (sum, r) => sum + (r.highlightCzk ?? 0),
    0
  );
  const investCashTotalCzk = investBonusRows.reduce(
    (sum, r) => sum + (r.highlightCzk ?? 0),
    0
  );

  const shortCookieExamples = offers
    .map((o) => {
      const cookieDuration = extractCookieDuration(o.partnerCommissionRate);
      if (!cookieDuration) return null;
      const daysMatch = cookieDuration.match(/(\d+)/);
      const days = daysMatch ? Number(daysMatch[1]) : 99;
      if (days >= 14) return null;
      return { slug: o.slug, name: o.name, cookieDuration };
    })
    .filter((x): x is { slug: string; name: string; cookieDuration: string } => x !== null)
    .slice(0, 6);

  return {
    generatedAt: now,
    totalActiveOffers: offers.length,
    totalEshopOffers,
    totalCashbackOffers: offers.filter((o) => o.cashbackAllowed || Boolean(o.userCashbackLabel))
      .length,
    totalActivePromos,
    totalVerifiedCodes,
    noCouponMerchantsCount: NO_COUPON_OFFER_SLUGS.size,
    overallEshopAvgPct:
      allEshopPcts.length > 0
        ? Number((allEshopPcts.reduce((s, v) => s + v, 0) / allEshopPcts.length).toFixed(2))
        : 0,
    overallEshopMedianPct: Number(median(allEshopPcts).toFixed(2)),
    overallEshopMaxPct: allEshopPcts.length > 0 ? allEshopPcts[allEshopPcts.length - 1] : 0,
    categoryBenchmarks,
    personalBankBonusRows,
    personalBankCashTotalCzk,
    investBonusRows,
    investCashTotalCzk,
    insuranceAvgPct:
      insurancePcts.length > 0
        ? Number((insurancePcts.reduce((s, v) => s + v, 0) / insurancePcts.length).toFixed(2))
        : 0,
    insuranceMaxPct: insurancePcts.length > 0 ? insurancePcts[insurancePcts.length - 1] : 0,
    shortCookieExamples,
  };
}
