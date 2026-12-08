"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { offerSchema } from "@/lib/validations";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminAuth } from "@/lib/auth";
import { submitIndexNow } from "@/lib/indexnow";
import { z } from "zod";

export async function createOffer(formData: FormData) {
  await requireAdminAuth();

  const raw = Object.fromEntries(formData.entries());

  const data = offerSchema.parse({
    ...raw,
    requirements: raw.requirements ? String(raw.requirements).split("\n").filter(Boolean) : [],
    pros: raw.pros ? String(raw.pros).split("\n").filter(Boolean) : [],
    cons: raw.cons ? String(raw.cons).split("\n").filter(Boolean) : [],
    featured: raw.featured === "on",
    active: raw.active === "on" || raw.active === undefined,
    verified: raw.verified === "on",
    cashbackAllowed: raw.cashbackAllowed === "on",
    ehubCampaignId: raw.ehubCampaignId ? String(raw.ehubCampaignId).trim() : null,
    partnerCommissionRate: raw.partnerCommissionRate ? String(raw.partnerCommissionRate).trim() : null,
    cashbackSharePct: raw.cashbackSharePct ? parseFloat(String(raw.cashbackSharePct)) : null,
    userCashbackLabel: raw.userCashbackLabel ? String(raw.userCashbackLabel).trim() : null,
    rating: raw.rating ? parseFloat(String(raw.rating)) : undefined,
  });

  await prisma.offer.create({ data });
  revalidatePath("/");
  revalidatePath("/admin/nabidky");
  revalidatePath("/admin/provize");
  revalidatePath("/nabidky");
  revalidatePath("/akce-a-kupony");
  revalidatePath("/sitemap.xml");
  revalidatePath("/sitemap_index.xml");
  revalidatePath("/nabidky-sitemap.xml");
  if (data.active) {
    await submitIndexNow(["/", "/nabidky", "/akce-a-kupony", `/nabidky/${data.slug}`]);
  }
  redirect("/admin/nabidky");
}

export async function updateOffer(id: string, formData: FormData) {
  await requireAdminAuth();

  const raw = Object.fromEntries(formData.entries());

  const data = offerSchema.parse({
    ...raw,
    requirements: raw.requirements ? String(raw.requirements).split("\n").filter(Boolean) : [],
    pros: raw.pros ? String(raw.pros).split("\n").filter(Boolean) : [],
    cons: raw.cons ? String(raw.cons).split("\n").filter(Boolean) : [],
    featured: raw.featured === "on",
    active: raw.active === "on",
    verified: raw.verified === "on",
    cashbackAllowed: raw.cashbackAllowed === "on",
    ehubCampaignId: raw.ehubCampaignId ? String(raw.ehubCampaignId).trim() : null,
    partnerCommissionRate: raw.partnerCommissionRate ? String(raw.partnerCommissionRate).trim() : null,
    cashbackSharePct: raw.cashbackSharePct ? parseFloat(String(raw.cashbackSharePct)) : null,
    userCashbackLabel: raw.userCashbackLabel ? String(raw.userCashbackLabel).trim() : null,
    rating: raw.rating ? parseFloat(String(raw.rating)) : undefined,
  });

  await prisma.offer.update({ where: { id }, data });
  revalidatePath("/");
  revalidatePath("/admin/nabidky");
  revalidatePath("/admin/provize");
  revalidatePath("/nabidky");
  revalidatePath("/akce-a-kupony");
  revalidatePath(`/nabidky/${data.slug}`);
  revalidatePath("/sitemap.xml");
  await submitIndexNow(["/", "/nabidky", "/akce-a-kupony", `/nabidky/${data.slug}`]);
  redirect("/admin/nabidky");
}

export async function deleteOffer(id: string) {
  await requireAdminAuth();

  const existing = await prisma.offer.findUnique({
    where: { id },
    select: { slug: true },
  });

  await prisma.offer.delete({ where: { id } });
  revalidatePath("/");
  revalidatePath("/admin/nabidky");
  revalidatePath("/admin/poradi");
  revalidatePath("/nabidky");
  revalidatePath("/akce-a-kupony");
  revalidatePath("/sitemap.xml");
  revalidatePath("/sitemap_index.xml");
  revalidatePath("/nabidky-sitemap.xml");
  if (existing?.slug) {
    await submitIndexNow(["/", "/nabidky", "/akce-a-kupony", `/nabidky/${existing.slug}`]);
  }
  redirect("/admin/nabidky");
}

const reorderSchema = z.array(z.string().min(1)).min(1);

/**
 * Hromadně uloží nové globální pořadí značek (priority) v jediném SQL dotazu
 * a okamžitě revaliduje homepage, katalog, kategorie, kupóny i vyhledávání.
 */
export async function saveOfferOrder(orderedIds: string[]) {
  await requireAdminAuth();

  const parsed = reorderSchema.parse(orderedIds);
  const seen = new Set<string>();
  const uniqueIds: string[] = [];
  for (const id of parsed) {
    if (!seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }

  const total = uniqueIds.length;
  const values = uniqueIds.map(
    (id, idx) => Prisma.sql`(${id}, ${(total - idx) * 10}::int)`
  );

  const updatedCount = await prisma.$executeRaw`
    UPDATE "Offer" AS o
    SET "priority" = v.prio
    FROM (VALUES ${Prisma.join(values)}) AS v(id, prio)
    WHERE o."id" = v.id AND o."priority" IS DISTINCT FROM v.prio
  `;

  revalidatePath("/");
  revalidatePath("/nabidky");
  revalidatePath("/akce-a-kupony");
  revalidatePath("/hledani");
  revalidatePath("/kategorie/[slug]", "page");
  revalidatePath("/investicni-bonusy-2026");
  revalidatePath("/nejlepsi-bankovni-bonusy-2026");
  revalidatePath("/admin/poradi");
  revalidatePath("/admin/nabidky");

  return {
    ok: true as const,
    updatedCount: Number(updatedCount),
    total,
  };
}
