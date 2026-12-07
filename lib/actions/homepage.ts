"use server";

import { prisma } from "@/lib/db";
import { requireAdminAuth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DEFAULT_HOMEPAGE_SECTIONS } from "@/lib/homepage-sections";

const sectionInputSchema = z.object({
  id: z.string().optional(),
  key: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "Klíč může obsahovat jen malá písmena, číslice a pomlčky"),
  title: z.string().trim().min(2).max(140),
  subtitle: z.string().trim().max(300).nullable().optional(),
  badge: z.string().trim().max(80).nullable().optional(),
  ctaLabel: z.string().trim().max(80).nullable().optional(),
  ctaHref: z.string().trim().max(200).nullable().optional(),
  sectionType: z.enum([
    "promo_cards",
    "store_grid",
    "store_pills",
    "store_directory",
    "spotlight_cards",
  ]),
  dataSource: z.enum([
    "priority",
    "newest",
    "cashback",
    "category",
    "manual",
    "promos_top",
    "promos_expiring",
    "promos_newest",
  ]),
  categorySlug: z.string().trim().nullable().optional(),
  manualSlugs: z.array(z.string().trim().min(1)).default([]),
  itemLimit: z.coerce.number().int().min(1).max(200),
  columns: z.coerce.number().int().min(2).max(6),
  deduplicate: z.boolean(),
  active: z.boolean(),
  bgStyle: z.enum(["white", "slate", "sky"]),
});

export type SaveHomepageSectionPayload = z.infer<typeof sectionInputSchema>;

function revalidateHomepage() {
  revalidatePath("/");
  revalidatePath("/admin/homepage");
}

export async function saveHomepageSection(payload: SaveHomepageSectionPayload) {
  await requireAdminAuth();
  const data = sectionInputSchema.parse(payload);

  const clean = {
    key: data.key,
    title: data.title,
    subtitle: data.subtitle || null,
    badge: data.badge || null,
    ctaLabel: data.ctaLabel || null,
    ctaHref: data.ctaHref || null,
    sectionType: data.sectionType,
    dataSource: data.dataSource,
    categorySlug: data.dataSource === "category" ? data.categorySlug || null : null,
    manualSlugs: data.dataSource === "manual" ? data.manualSlugs : [],
    itemLimit: data.itemLimit,
    columns: data.columns,
    deduplicate: data.deduplicate,
    active: data.active,
    bgStyle: data.bgStyle,
  };

  if (data.id) {
    const updated = await prisma.homepageSection.update({
      where: { id: data.id },
      data: clean,
    });
    revalidateHomepage();
    return { ok: true as const, section: updated };
  }

  const maxOrder = await prisma.homepageSection.aggregate({
    _max: { order: true },
  });
  const created = await prisma.homepageSection.create({
    data: {
      ...clean,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  revalidateHomepage();
  return { ok: true as const, section: created };
}

export async function toggleHomepageSection(id: string, active: boolean) {
  await requireAdminAuth();
  await prisma.homepageSection.update({
    where: { id },
    data: { active },
  });
  revalidateHomepage();
  return { ok: true as const };
}

export async function deleteHomepageSection(id: string) {
  await requireAdminAuth();
  await prisma.homepageSection.delete({ where: { id } });
  revalidateHomepage();
  return { ok: true as const };
}

export async function reorderHomepageSections(orderedIds: string[]) {
  await requireAdminAuth();
  const ids = z.array(z.string().min(1)).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, idx) =>
      prisma.homepageSection.update({
        where: { id },
        data: { order: idx },
      })
    )
  );
  revalidateHomepage();
  return { ok: true as const };
}

export async function resetHomepageSectionsToDefault() {
  await requireAdminAuth();

  await prisma.$transaction(async (tx) => {
    await tx.homepageSection.deleteMany({});
    await tx.homepageSection.createMany({
      data: DEFAULT_HOMEPAGE_SECTIONS,
    });
  });

  revalidateHomepage();
  return { ok: true as const };
}
