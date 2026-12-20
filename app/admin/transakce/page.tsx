import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { requireAdminAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  ADMIN_TX_SEEN_COOKIE,
  getEffectiveSeenSince,
} from "@/lib/admin-notifications";
import { MarkSeenOnVisit } from "./mark-seen-on-visit";
import {
  TransactionsTable,
  type AdminTransactionRow,
} from "./transactions-table";

export const metadata: Metadata = {
  title: "Všechny transakce",
};

export default async function AdminTransakcePage() {
  await requireAdminAuth();

  const renderTimeIso = new Date().toISOString();
  const cookieStore = await cookies();
  const seenSince = getEffectiveSeenSince(cookieStore.get(ADMIN_TX_SEEN_COOKIE)?.value);

  const transactions = await prisma.transaction.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true } },
      offer: { select: { id: true, name: true, slug: true, partnerNetwork: true } },
    },
  });

  const rows: AdminTransactionRow[] = transactions.map((t) => ({
    id: t.id,
    source: t.source,
    status: t.status,
    payoutStatus: t.payoutStatus,
    affiliateId: t.affiliateId,
    orderId: t.orderId,
    clickId: t.clickId,
    description: t.description,
    orderAmount: t.orderAmount,
    grossCommission: t.grossCommission,
    cashbackSharePct: t.cashbackSharePct,
    amount: t.amount,
    platformProfit: t.platformProfit,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    user: t.user,
    offer: t.offer,
    isNew: t.createdAt > seenSince,
  }));

  const hasUnseen = rows.some((r) => r.isNew);

  return (
    <div className="space-y-6">
      <MarkSeenOnVisit seenAt={renderTimeIso} hasUnseen={hasUnseen} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy">Všechny transakce ze všech platforem</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Kompletní řádkový přehled každé transakce (eHUB, CJ.com, Dognet, AffiliatePort, Affial,
            eSpolupráce i bonusy) včetně data, času, částek, stavů a identifikátorů.
          </p>
        </div>
        <Link
          href="/admin/provize"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-slate-50 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          📈 Přehled provizí &amp; synchronizace
        </Link>
      </div>

      <TransactionsTable transactions={rows} />
    </div>
  );
}
