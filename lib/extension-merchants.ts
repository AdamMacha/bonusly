import { prisma } from "@/lib/db";
import {
  buildExtensionMerchantPayload,
  type ExtensionMerchantPayload,
} from "@/lib/merchant-domains";

export async function loadExtensionMerchantsData(): Promise<{
  version: number;
  generatedAt: string;
  count: number;
  merchants: ExtensionMerchantPayload[];
}> {
  const now = new Date();
  const offers = await prisma.offer.findMany({
    where: { active: true },
    orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
    select: {
      slug: true,
      name: true,
      bonus: true,
      promoCode: true,
      promoCodeNote: true,
      partnerNetwork: true,
      partnerCommissionRate: true,
      cashbackAllowed: true,
      userCashbackLabel: true,
      rewardAmount: true,
      referralUrl: true,
      affiliateUrl: true,
      trackingSlug: true,
      category: { select: { name: true } },
      promos: {
        where: {
          active: true,
          OR: [{ validUntil: null }, { validUntil: { gte: now } }],
        },
        orderBy: { order: "asc" },
        select: {
          title: true,
          code: true,
          trackingSlug: true,
        },
        take: 4,
      },
    },
  });

  const merchants: ExtensionMerchantPayload[] = [];
  for (const offer of offers) {
    const payload = buildExtensionMerchantPayload(offer);
    if (payload) {
      merchants.push(payload);
    }
  }

  return {
    version: 1,
    generatedAt: now.toISOString(),
    count: merchants.length,
    merchants,
  };
}
