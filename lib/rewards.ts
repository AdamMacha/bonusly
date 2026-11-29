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
 * Zajistí unikátní referralCode, naváže pozvání (referredById) a připíše novému uživateli:
 * 1) Čekající vstupní bonus +50 Kč (PENDING — uvolní se po 50 Kč schváleného cashbacku).
 * 2) Pokud přišel přes pozvání (uživatel A -> uživatel B):
 *    - Krok 1: Uživatel B dostane čekající bonus +100 Kč (PENDING), uvolní se po 100 Kč schváleného cashbacku.
 *    - Uživatel A vidí na svém profilu, že pozvání proběhlo úspěšně a čeká na splnění 100 Kč u uživatele B.
 *    - Krok 2: Až uživatel B splní 100 Kč a připíše se mu bonus, odemkne se uživateli A čekající bonus +100 Kč,
 *      který se mu připíše po získání 100 Kč schváleného cashbacku OD TOHOTO OKAMŽIKU.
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

  // Navázání referral kódu (Krok 1: PENDING transakci +100 Kč dostane nejdříve jen pozvaný uživatel B)
  const rawRef = options.referralCodeFromCookie?.trim().toUpperCase();
  if (rawRef && !user.referredById) {
    const referrer = await prisma.user.findUnique({
      where: { referralCode: rawRef },
      select: { id: true },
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
              description: `Bonus za pozvání kamarádem +${REFERRAL_BONUS_AMOUNT} Kč (uvolní se po ${REFERRAL_BONUS_THRESHOLD} Kč schváleného cashbacku)`,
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
 * Vyhodnotí odemknutí všech bonusů pro uživatele po schválení partnerského cashbacku:
 * 1) Vstupní bonus +50 Kč (po dosažení 50 Kč schváleného cashbacku).
 * 2) Referral Krok 1 (pokud je uživatel pozvaný B): po dosažení 100 Kč cashbacku se B připíše +100 Kč
 *    a doporučiteli A se od tohoto okamžiku odemkne Krok 2 (PENDING +100 Kč, s uloženým baseline A).
 * 3) Referral Krok 2 (pokud je uživatel doporučitel A): u každého kamaráda B s dokončeným Krokem 1
 *    ověřuje, zda A získal +100 Kč nového schváleného cashbacku od `referralFriendCompletedAt`.
 */
export async function evaluateUserBonusUnlocks(userId: string): Promise<{
  welcomeUnlocked: boolean;
  friendReferralCompleted: boolean;
  referrerBonusesUnlocked: number;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      referredById: true,
      welcomeBonusUnlocked: true,
      referralFriendCompletedAt: true,
      referrals: {
        where: {
          referralFriendCompletedAt: { not: null },
          referralReferrerUnlockedAt: null,
        },
        select: {
          id: true,
          referralReferrerBaseline: true,
        },
      },
    },
  });

  if (!user) {
    return { welcomeUnlocked: false, friendReferralCompleted: false, referrerBonusesUnlocked: 0 };
  }

  const approvedPartnerCashback = await getUserApprovedPartnerCashback(user.id);
  let welcomeUnlocked = false;
  let friendReferralCompleted = false;
  let referrerBonusesUnlocked = 0;

  // 1. Vstupní bonus +50 Kč (uvolní se po 50 Kč schváleného cashbacku)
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

  // 2. Referral Krok 1 -> Krok 2 (uživatel B nasbíral 100 Kč cashbacku -> B dostane +100 Kč a A se odemkne jeho výzva od teď)
  if (
    user.referredById &&
    !user.referralFriendCompletedAt &&
    approvedPartnerCashback >= REFERRAL_BONUS_THRESHOLD
  ) {
    const referrerId = user.referredById;
    const referrerCurrentCashback = await getUserApprovedPartnerCashback(referrerId);
    const friendAffiliateId = `ref-friend-${user.id}`;
    const ownerAffiliateId = `ref-owner-${user.id}`;

    await prisma.$transaction(async (tx) => {
      // Pojistka proti souběžnému spuštění
      const freshFriend = await tx.user.findUnique({
        where: { id: user.id },
        select: { referralFriendCompletedAt: true },
      });
      if (!freshFriend || freshFriend.referralFriendCompletedAt) return;

      // Připsání +100 Kč uživateli B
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
            description: `Bonus za pozvání kamarádem +${friendTx.amount} Kč (připsáno po dosažení ${REFERRAL_BONUS_THRESHOLD} Kč cashbacku)`,
          },
        });
        await tx.user.update({
          where: { id: user.id },
          data: {
            balance: { increment: friendTx.amount },
            referralBonusUnlocked: true,
            referralFriendCompletedAt: new Date(),
            referralReferrerBaseline: referrerCurrentCashback,
          },
        });
      } else {
        await tx.user.update({
          where: { id: user.id },
          data: {
            referralBonusUnlocked: true,
            referralFriendCompletedAt: new Date(),
            referralReferrerBaseline: referrerCurrentCashback,
          },
        });
      }

      // Odemknutí Kroku 2 pro uživatele A: vytvoříme PENDING transakci +100 Kč
      const existingOwnerTx = await tx.transaction.findFirst({
        where: {
          userId: referrerId,
          source: "REFERRAL_BONUS",
          affiliateId: ownerAffiliateId,
        },
      });
      if (!existingOwnerTx) {
        await tx.transaction.create({
          data: {
            userId: referrerId,
            amount: REFERRAL_BONUS_AMOUNT,
            status: TransactionStatus.PENDING,
            source: "REFERRAL_BONUS",
            affiliateId: ownerAffiliateId,
            description: `Bonus za pozvání kamaráda +${REFERRAL_BONUS_AMOUNT} Kč (uvolní se po získání ${REFERRAL_BONUS_THRESHOLD} Kč cashbacku od teď)`,
          },
        });
      }
    });

    friendReferralCompleted = true;
  }

  // 3. Referral Krok 2 -> Dokončeno (uživatel A získal od odemknutí +100 Kč nového schváleného cashbacku)
  if (user.referrals.length > 0) {
    for (const friend of user.referrals) {
      const baseline = friend.referralReferrerBaseline ?? 0;
      const earnedSinceUnlock = approvedPartnerCashback - baseline;
      if (earnedSinceUnlock < REFERRAL_BONUS_THRESHOLD) continue;

      const ownerAffiliateId = `ref-owner-${friend.id}`;
      await prisma.$transaction(async (tx) => {
        const freshFriend = await tx.user.findUnique({
          where: { id: friend.id },
          select: { referralReferrerUnlockedAt: true },
        });
        if (!freshFriend || freshFriend.referralReferrerUnlockedAt) return;

        const ownerTx = await tx.transaction.findFirst({
          where: {
            userId: user.id,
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
              description: `Odměna za pozvání kamaráda +${ownerTx.amount} Kč (připsáno po získání ${REFERRAL_BONUS_THRESHOLD} Kč cashbacku)`,
            },
          });
          await tx.user.update({
            where: { id: user.id },
            data: { balance: { increment: ownerTx.amount } },
          });
        }

        await tx.user.update({
          where: { id: friend.id },
          data: { referralReferrerUnlockedAt: new Date() },
        });
      });

      referrerBonusesUnlocked++;
    }
  }

  return { welcomeUnlocked, friendReferralCompleted, referrerBonusesUnlocked };
}
