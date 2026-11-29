import crypto from "crypto";
import { prisma } from "@/lib/db";
import { TransactionStatus } from "@prisma/client";

export const DEFAULT_MIN_CASHOUT_AMOUNT = 250;
export const WELCOME_BONUS_AMOUNT = 100;
export const WELCOME_BONUS_THRESHOLD = 100;
export const REFERRAL_BONUS_AMOUNT = 100;
export const REFERRAL_BONUS_THRESHOLD = 100;
export const REFERRAL_COOKIE_NAME = "bonusly_ref";

export const BONUS_TRANSACTION_SOURCES = ["WELCOME_BONUS", "REFERRAL_BONUS"] as const;

export function getMinCashoutAmount(): number {
  const parsed = Number.parseFloat(process.env.MIN_CASHOUT_AMOUNT || String(DEFAULT_MIN_CASHOUT_AMOUNT));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MIN_CASHOUT_AMOUNT;
}

const REFERRAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateReferralCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += REFERRAL_ALPHABET[bytes[i] % REFERRAL_ALPHABET.length];
  }
  return code;
}

/**
 * Zajistí, že uživatel má unikátní referralCode, případně naváže pozvání (referredById)
 * a připíše novému uživateli čekající vstupní bonus +100 Kč (uvolní se po získání 100 Kč schváleného cashbacku).
 */
export async function ensureUserRewardsSetup(
  userId: string,
  options: { referralCodeFromCookie?: string | null; grantWelcomeIfMissing?: boolean } = {}
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      referralCode: true,
      referredById: true,
    },
  });

  if (!user) return null;

  let referralCode = user.referralCode;
  if (!referralCode) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = generateReferralCode(8);
      try {
        const updated = await prisma.user.update({
          where: { id: user.id },
          data: { referralCode: candidate },
          select: { referralCode: true },
        });
        referralCode = updated.referralCode;
        break;
      } catch {
        // kolize unique kódu — zkusíme další
      }
    }
  }

  // Navázání referral kódu (pouze pokud ještě není nastaven a nejde o self-referral)
  const rawRef = options.referralCodeFromCookie?.trim().toUpperCase();
  if (rawRef && !user.referredById) {
    const referrer = await prisma.user.findUnique({
      where: { referralCode: rawRef },
      select: { id: true, name: true, email: true },
    });

    if (referrer && referrer.id !== user.id) {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { referredById: referrer.id },
        });

        const friendAffiliateId = `ref-friend-${user.id}`;
        const existingFriendTx = await tx.transaction.findFirst({
          where: { userId: user.id, source: "REFERRAL_BONUS", affiliateId: friendAffiliateId },
        });
        if (!existingFriendTx) {
          await tx.transaction.create({
            data: {
              userId: user.id,
              amount: REFERRAL_BONUS_AMOUNT,
              status: TransactionStatus.PENDING,
              source: "REFERRAL_BONUS",
              affiliateId: friendAffiliateId,
              description: `Bonus za pozvání kamarádem (uvolní se po ${REFERRAL_BONUS_THRESHOLD} Kč schváleného cashbacku)`,
            },
          });
        }

        const ownerAffiliateId = `ref-owner-${user.id}`;
        const existingOwnerTx = await tx.transaction.findFirst({
          where: { userId: referrer.id, source: "REFERRAL_BONUS", affiliateId: ownerAffiliateId },
        });
        if (!existingOwnerTx) {
          await tx.transaction.create({
            data: {
              userId: referrer.id,
              amount: REFERRAL_BONUS_AMOUNT,
              status: TransactionStatus.PENDING,
              source: "REFERRAL_BONUS",
              affiliateId: ownerAffiliateId,
              description: `Odměna za doporučení kamaráda (uvolní se po jeho ${REFERRAL_BONUS_THRESHOLD} Kč schváleného cashbacku)`,
            },
          });
        }
      });
    }
  }

  // Vstupní bonus +100 Kč jako PENDING transakce (uvolní se po 100 Kč schváleného cashbacku)
  if (options.grantWelcomeIfMissing) {
    const welcomeAffiliateId = `welcome-${user.id}`;
    const existingWelcome = await prisma.transaction.findFirst({
      where: {
        userId: user.id,
        source: "WELCOME_BONUS",
        affiliateId: welcomeAffiliateId,
      },
    });
    if (!existingWelcome) {
      await prisma.transaction.create({
        data: {
          userId: user.id,
          amount: WELCOME_BONUS_AMOUNT,
          status: TransactionStatus.PENDING,
          source: "WELCOME_BONUS",
          affiliateId: welcomeAffiliateId,
          description: `Vstupní bonus +${WELCOME_BONUS_AMOUNT} Kč (uvolní se po ${WELCOME_BONUS_THRESHOLD} Kč schváleného cashbacku)`,
        },
      });
    }
  }

  return referralCode;
}

/**
 * Vrátí celkový schválený cashback uživatele z partnerských nákupů (bez vstupních a referral bonusů).
 */
export async function getUserApprovedPartnerCashback(userId: string): Promise<number> {
  const agg = await prisma.transaction.aggregate({
    where: {
      userId,
      status: TransactionStatus.APPROVED,
      source: { notIn: [...BONUS_TRANSACTION_SOURCES] },
    },
    _sum: { amount: true },
  });
  return agg._sum.amount || 0;
}

/**
 * Zkontroluje, zda uživatel dosáhl prahu schváleného cashbacku (100 Kč),
 * a pokud ano, automaticky uvolní čekající vstupní bonus (+100 Kč) i referral bonusy (+100 Kč pro oba).
 */
export async function evaluateUserBonusUnlocks(userId: string): Promise<{
  welcomeUnlocked: boolean;
  referralUnlocked: boolean;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      referredById: true,
      welcomeBonusUnlocked: true,
      referralBonusUnlocked: true,
    },
  });

  if (!user) return { welcomeUnlocked: false, referralUnlocked: false };

  const approvedPartnerCashback = await getUserApprovedPartnerCashback(user.id);
  let welcomeUnlocked = false;
  let referralUnlocked = false;

  // 1. Uvolnění vstupního bonusu +100 Kč
  if (!user.welcomeBonusUnlocked && approvedPartnerCashback >= WELCOME_BONUS_THRESHOLD) {
    const pendingWelcome = await prisma.transaction.findFirst({
      where: {
        userId: user.id,
        source: "WELCOME_BONUS",
        status: TransactionStatus.PENDING,
      },
    });

    if (pendingWelcome) {
      await prisma.$transaction(async (tx) => {
        await tx.transaction.update({
          where: { id: pendingWelcome.id },
          data: {
            status: TransactionStatus.APPROVED,
            description: `Vstupní bonus +${pendingWelcome.amount} Kč (uvolněno za první nákupy)`,
          },
        });
        await tx.user.update({
          where: { id: user.id },
          data: {
            balance: { increment: pendingWelcome.amount },
            welcomeBonusUnlocked: true,
          },
        });
      });
      welcomeUnlocked = true;
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: { welcomeBonusUnlocked: true },
      });
    }
  }

  // 2. Uvolnění referral bonusu +100 Kč pro oba (pozvaného i doporučitele)
  if (
    user.referredById &&
    !user.referralBonusUnlocked &&
    approvedPartnerCashback >= REFERRAL_BONUS_THRESHOLD
  ) {
    const friendAffiliateId = `ref-friend-${user.id}`;
    const ownerAffiliateId = `ref-owner-${user.id}`;

    await prisma.$transaction(async (tx) => {
      const friendTx = await tx.transaction.findFirst({
        where: {
          userId: user.id,
          source: "REFERRAL_BONUS",
          affiliateId: friendAffiliateId,
          status: TransactionStatus.PENDING,
        },
      });
      if (friendTx) {
        await tx.transaction.update({
          where: { id: friendTx.id },
          data: {
            status: TransactionStatus.APPROVED,
            description: `Bonus za pozvání kamarádem +${friendTx.amount} Kč (uvolněno)`,
          },
        });
        await tx.user.update({
          where: { id: user.id },
          data: { balance: { increment: friendTx.amount } },
        });
      }

      const ownerTx = await tx.transaction.findFirst({
        where: {
          userId: user.referredById!,
          source: "REFERRAL_BONUS",
          affiliateId: ownerAffiliateId,
          status: TransactionStatus.PENDING,
        },
      });
      if (ownerTx) {
        await tx.transaction.update({
          where: { id: ownerTx.id },
          data: {
            status: TransactionStatus.APPROVED,
            description: `Odměna za doporučení kamaráda +${ownerTx.amount} Kč (uvolněno)`,
          },
        });
        await tx.user.update({
          where: { id: user.referredById! },
          data: { balance: { increment: ownerTx.amount } },
        });
      }

      await tx.user.update({
        where: { id: user.id },
        data: { referralBonusUnlocked: true },
      });
    });

    referralUnlocked = true;
  }

  return { welcomeUnlocked, referralUnlocked };
}
