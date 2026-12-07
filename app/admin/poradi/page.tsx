import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { OrderManager } from "./order-manager";

export const metadata: Metadata = {
  title: "Pořadí značek",
};

export const dynamic = "force-dynamic";

export default async function AdminPoradiPage() {
  const now = new Date();
  const [offers, categories] = await Promise.all([
    prisma.offer.findMany({
      where: { active: true },
      select: {
        id: true,
        slug: true,
        name: true,
        logo: true,
        priority: true,
        featured: true,
        rating: true,
        partnerNetwork: true,
        cashbackAllowed: true,
        userCashbackLabel: true,
        bonus: true,
        promoCode: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        _count: {
          select: {
            clicks: true,
            promos: {
              where: {
                active: true,
                OR: [{ validUntil: null }, { validUntil: { gte: now } }],
              },
            },
          },
        },
      },
      orderBy: [
        { priority: "desc" },
        { featured: "desc" },
        { rating: "desc" },
        { createdAt: "desc" },
      ],
    }),
    prisma.category.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { order: "asc" },
    }),
  ]);

  const initialOffers = offers.map((o) => ({
    id: o.id,
    slug: o.slug,
    name: o.name,
    logo: o.logo,
    priority: o.priority,
    featured: o.featured,
    partnerNetwork: o.partnerNetwork || "direct",
    cashbackAllowed: o.cashbackAllowed,
    userCashbackLabel: o.userCashbackLabel,
    bonus: o.bonus,
    promoCode: o.promoCode,
    categoryId: o.category.id,
    categoryName: o.category.name,
    clicksCount: o._count.clicks,
    promosCount: o._count.promos,
  }));

  return <OrderManager initialOffers={initialOffers} categories={categories} />;
}
