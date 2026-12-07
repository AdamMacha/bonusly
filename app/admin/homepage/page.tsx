import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getHomepageSections } from "@/lib/homepage-sections";
import { HomepageManager } from "./homepage-manager";

export const metadata: Metadata = {
  title: "Sekce homepage",
};

export const dynamic = "force-dynamic";

export default async function AdminHomepagePage() {
  const [sections, categories, offers] = await Promise.all([
    getHomepageSections(),
    prisma.category.findMany({
      select: { slug: true, name: true },
      orderBy: { order: "asc" },
    }),
    prisma.offer.findMany({
      where: { active: true },
      select: {
        slug: true,
        name: true,
        category: { select: { name: true } },
      },
      orderBy: [{ priority: "desc" }, { name: "asc" }],
    }),
  ]);

  const serializedSections = sections.map((s) => ({
    id: s.id,
    key: s.key,
    title: s.title,
    subtitle: s.subtitle ?? "",
    badge: s.badge ?? "",
    ctaLabel: s.ctaLabel ?? "",
    ctaHref: s.ctaHref ?? "",
    sectionType: s.sectionType as
      | "promo_cards"
      | "store_grid"
      | "store_pills"
      | "store_directory"
      | "spotlight_cards",
    dataSource: s.dataSource as
      | "priority"
      | "newest"
      | "cashback"
      | "category"
      | "manual"
      | "promos_top"
      | "promos_expiring"
      | "promos_newest",
    categorySlug: s.categorySlug ?? "",
    manualSlugs: s.manualSlugs,
    itemLimit: s.itemLimit,
    columns: s.columns,
    deduplicate: s.deduplicate,
    active: s.active,
    order: s.order,
    bgStyle: s.bgStyle as "white" | "slate" | "sky",
  }));

  const offerOptions = offers.map((o) => ({
    slug: o.slug,
    name: o.name,
    categoryName: o.category.name,
  }));

  return (
    <HomepageManager
      initialSections={serializedSections}
      categories={categories}
      offers={offerOptions}
    />
  );
}
