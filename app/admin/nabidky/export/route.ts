import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/auth";
import { getBaseUrl } from "@/lib/seo";

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value).replace(/\r?\n/g, " ").replace(/"/g, '""');
  return `"${str}"`;
}

export async function GET() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const offers = await prisma.offer.findMany({
    include: {
      category: { select: { name: true } },
      _count: { select: { clicks: true, transactions: true, promos: true } },
    },
    orderBy: [{ active: "desc" }, { priority: "desc" }, { name: "asc" }],
  });

  const baseUrl = getBaseUrl();
  // UTF-8 BOM + středník pro bezproblémové otevření s diakritikou v českém Excelu
  const bom = "\uFEFF";
  const headers = [
    "Název",
    "Slug",
    "Kategorie",
    "Affiliate síť",
    "Aktivní",
    "Doporučená",
    "Cashback povolen",
    "Provize partnera",
    "Cashback pro uživatele",
    "Podíl uživatele (%)",
    "Bonus",
    "Promo kód",
    "Aktivní kupóny",
    "Prokliky",
    "Transakce",
    "URL na Ziskly.cz",
    "Affiliate URL",
    "Aktualizováno",
  ];

  const lines = [
    headers.map(escapeCsvCell).join(";"),
    ...offers.map((o) =>
      [
        o.name,
        o.slug,
        o.category.name,
        o.partnerNetwork || "přímá / jiná",
        o.active ? "Ano" : "Ne",
        o.featured ? "Ano" : "Ne",
        o.cashbackAllowed ? "Ano" : "Ne",
        o.partnerCommissionRate || "",
        o.userCashbackLabel || "",
        o.cashbackSharePct ?? 50,
        o.bonus || "",
        o.promoCode || "",
        o._count.promos,
        o._count.clicks,
        o._count.transactions,
        `${baseUrl}/nabidky/${o.slug}`,
        o.affiliateUrl || o.referralUrl,
        o.updatedAt.toISOString().split("T")[0],
      ]
        .map(escapeCsvCell)
        .join(";")
    ),
  ];

  const dateStr = new Date().toISOString().split("T")[0];

  return new NextResponse(bom + lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ziskly-nabidky-${dateStr}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
