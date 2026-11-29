import crypto from "crypto";
import { prisma } from "@/lib/db";
import { TransactionStatus } from "@prisma/client";

export const DEFAULT_MIN_CASHOUT_AMOUNT = 250;
export const WELCOME_BONUS_AMOUNT = 50;
export const WELCOME_BONUS_THRESHOLD = 50;
export const REFERRAL_BONUS_AMOUNT = 100;
export const REFERRAL_BONUS_THRESHOLD = 100;
export const REFERRAL_COOKIE_NAME = "bonusly_ref";

export const BONUS_TRANSACTION_SOURCES = ["WELCOME_BONUS", "REFERRAL_BONUS"] as const;

export function getMinCashoutAmount(): number {
  const parsed = Number.parseFloat(
    process.env.MIN_CASHOUT_AMOUNT || String(DEFAULT_MIN_CASHOUT_AMOUNT)
  );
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

export function maskUserLabel(name: string | null | undefined, email: string): string {
  if (name && name.trim().length >= 2) {
    return name.trim().split(/\s+/)[0];
  }
  const [local, domain] = email.split("@");
  if (!local || !domain) return "Kamarád";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

/**
 * Zajistí, že uživatel má unikátní referralCode, případně naváže pozvání (referredById)
 * a připíše novému uživateli čekající vstupní bonus +50 Kč (uvolní se po 50 Kč schváleného cashbacku).
 * U referral programu (+100 Kč pro oba) se obě transakce vytvoří ve stavu PENDING
 * a uvolní se až ve chvíli, kdy KAŽDÝ z obou uživatelů nezávisle získá 100 Kč schváleného cashbacku.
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
              description: `Bonus za pozvání kamarádem +${REFERRAL_BONUS_AMOUNT} Kč (uvolní se, až oba získáte po ${REFERRAL_BONUS_THRESHOLD} Kč cashbacku)`,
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
              description: `Odměna za doporučení kamaráda +${REFERRAL_BONUS_AMOUNT} Kč (uvolní se, až oba získáte po ${REFERRAL_BONUS_THRESHOLD} Kč cashbacku)`,
            },
          });
        }
      });
    }
  }

  // Vstupní bonus +50 Kč jako PENDING transakce (uvolní se po 50 Kč schváleného cashbacku)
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
 * Pomocná funkce: pokusí se uvolnit referral bonus (+100 Kč oběma) pro dvojici (referrerId, friendId).
 * Uvolní se výhradně tehdy, když OBĚ strany nezávisle získaly alespoň 100 Kč schváleného cashbacku.
 */
async function tryUnlockReferralPair(referrerId: string, friendId: string): Promise<boolean> {
  const [referrerCashback, friendCashback] = await Promise.all([
    getUserApprovedPartnerCashback(referrerId),
    getUserApprovedPartnerCashback(friendId),
  ]);

  if (
    referrerCashback < REFERRAL_BONUS_THRESHOLD ||
    friendCashback < REFERRAL_BONUS_THRESHOLD
  ) {
    return false;
  }

  const friendAffiliateId = `ref-friend-${friendId}`;
  const ownerAffiliateId = `ref-owner-${friendId}`;

  await prisma.$transaction(async (tx) => {
    const friendRecord = await tx.user.findUnique({
      where: { id: friendId },
      select: { referralBonusUnlocked: true },
    });
    if (!friendRecord || friendRecord.referralBonusUnlocked) return;

    const friendTx = await tx.transaction.findFirst({
      where: {
        userId: friendId,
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
          description: `Bonus za pozvání kamarádem +${friendTx.amount} Kč (uvolněno — oba jste splnili ${REFERRAL_BONUS_THRESHOLD} Kč)`,
        },
      });
      await tx.user.update({
        where: { id: friendId },
        data: { balance: { increment: friendTx.amount } },
      });
    }

    const ownerTx = await tx.transaction.findFirst({
      where: {
        userId: referrerId,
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
          description: `Odměna za doporučení kamaráda +${ownerTx.amount} Kč (uvolněno — oba jste splnili ${REFERRAL_BONUS_THRESHOLD} Kč)`,
        },
      });
      await tx.user.update({
        where: { id: referrerId },
        data: { balance: { increment: ownerTx.amount } },
      });
    }

    await tx.user.update({
      where: { id: friendId },
      data: { referralBonusUnlocked: true },
    });
  });

  return true;
}

/**
 * Zkontroluje uvolnění vstupního bonusu (+50 Kč po 50 Kč schváleného cashbacku)
 * a všech čekajících referral dvojic (+100 Kč pro oba, až když KAŽDÝ nezávisle získá 100 Kč schváleného cashbacku).
 */
export async function evaluateUserBonusUnlocks(userId: string): Promise<{
  welcomeUnlocked: boolean;
  referralUnlockedCount: number;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      referredById: true,
      welcomeBonusUnlocked: true,
      referralBonusUnlocked: true,
      referrals: {
        where: { referralBonusUnlocked: false },
        select: { id: true },
      },
    },
  });

  if (!user) return { welcomeUnlocked: false, referralUnlockedCount: 0 };

  const approvedPartnerCashback = await getUserApprovedPartnerCashback(user.id);
  let welcomeUnlocked = false;
  let referralUnlockedCount = 0;

  // 1. Uvolnění vstupního bonusu +50 Kč (až po dosažení 50 Kč schváleného cashbacku)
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
            description: `Vstupní bonus +${pendingWelcome.amount} Kč (uvolněno po dosažení ${WELCOME_BONUS_THRESHOLD} Kč cashbacku)`,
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

  // 2a. Pokud byl tento uživatel pozván, ověříme dvojici (referredById, user.id)
  if (
    user.referredById &&
    !user.referralBonusUnlocked &&
    approvedPartnerCashback >= REFERRAL_BONUS_THRESHOLD
  ) {
    const unlocked = await tryUnlockReferralPair(user.referredById, user.id);
    if (unlocked) referralUnlockedCount++;
  }

  // 2b. Pokud tento uživatel sám pozval kamarády, ověříme všechny jeho čekající pozvané
  if (user.referrals.length > 0 && approvedPartnerCashback >= REFERRAL_BONUS_THRESHOLD) {
    for (const friend of user.referrals) {
      const unlocked = await tryUnlockReferralPair(user.id, friend.id);
      if (unlocked) referralUnlockedCount++;
    }
  }

  return { welcomeUnlocked, referralUnlockedCount };
}
