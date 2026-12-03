import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { REFERRAL_BONUS_AMOUNT } from "@/lib/rewards";
import { TransactionStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { authenticated: false, balance: 0, pending: 0, total: 0 },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const [user, pendingAgg, stage1ReferralCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { balance: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId,
        status: TransactionStatus.PENDING,
      },
      _sum: { amount: true },
    }),
    // Krok 1 pozvaných kamarádů (zaregistrovali se přes odkaz, ještě nedosáhli 100 Kč -> +100 Kč čekající odměna)
    prisma.user.count({
      where: {
        referredById: userId,
        referralFriendCompletedAt: null,
        referralReferrerUnlockedAt: null,
      },
    }),
  ]);

  const balance = Math.round((user?.balance || 0) * 100) / 100;
  const pendingTxSum = pendingAgg._sum.amount || 0;
  const stage1ReferralBonus = stage1ReferralCount * REFERRAL_BONUS_AMOUNT;
  const pending = Math.round((pendingTxSum + stage1ReferralBonus) * 100) / 100;
  const total = Math.round((balance + pending) * 100) / 100;

  return NextResponse.json(
    {
      authenticated: true,
      balance,
      pending,
      total,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
