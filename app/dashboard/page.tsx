import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/db";
import { ExtensionStrip } from "@/components/extension-strip";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { TrackSignUp } from "@/components/ga-tracker";
import { ReferralCard } from "@/components/referral-card";
import { CashoutForm } from "./cashout-form";
import {
  ensureUserRewardsSetup,
  getMinCashoutAmount,
  getUserApprovedPartnerCashback,
  maskUserLabel,
  REFERRAL_BONUS_AMOUNT,
  REFERRAL_BONUS_THRESHOLD,
  WELCOME_BONUS_AMOUNT,
  WELCOME_BONUS_THRESHOLD,
} from "@/lib/rewards";
import { getBaseUrl } from "@/lib/seo";
import { TransactionStatus, CashoutStatus } from "@prisma/client";

export const metadata: Metadata = {
  title: "Moje peněženka a odměny",
  description: "Přehled vašeho zůstatku, čekajících odměn, historie transakcí a žádostí o výplatu.",
  robots: { index: false, follow: false },
};

function StatusBadge({ status }: { status: TransactionStatus | CashoutStatus }) {
  switch (status) {
    case "APPROVED":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Schváleno
        </span>
      );
    case "PENDING":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
          Čeká na schválení
        </span>
      );
    case "REJECTED":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200/70 px-2.5 py-0.5 text-xs font-semibold text-red-700">
          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
          Zamítnuto
        </span>
      );
    default:
      return null;
  }
}

interface ReferrerStage1Item {
  id: string;
  peerLabel: string;
  friendCashback: number;
  registeredAt: Date;
}

interface ReferrerStage2Item {
  id: string;
  peerLabel: string;
  earnedSinceUnlock: number;
  completedAt: Date;
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/prihlaseni?callbackUrl=/dashboard");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      referredBy: {
        select: { id: true, name: true, email: true },
      },
      referrals: {
        where: { referralReferrerUnlockedAt: null },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          referralFriendCompletedAt: true,
          referralReferrerBaseline: true,
        },
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  if (!user) {
    redirect("/prihlaseni");
  }

  // Zajistíme, že každý uživatel má vygenerovaný unikátní referralCode
  const referralCode =
    user.referralCode || (await ensureUserRewardsSetup(user.id)) || user.id.slice(-8).toUpperCase();

  const minAmount = getMinCashoutAmount();
  const baseUrl = getBaseUrl();
  const referralUrl = `${baseUrl}/?ref=${referralCode}`;

  const [
    pendingAgg,
    paidAgg,
    transactions,
    cashouts,
    invitedCount,
    pendingRefAgg,
    approvedRefAgg,
    pendingWelcomeTx,
    pendingFriendRefTx,
    approvedPartnerCashback,
    openClaimsCount,
  ] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId: user.id, status: TransactionStatus.PENDING },
      _sum: { amount: true },
    }),
    prisma.cashoutRequest.aggregate({
      where: { userId: user.id, status: CashoutStatus.APPROVED },
      _sum: { amount: true },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        offer: {
          select: { name: true, slug: true, logo: true },
        },
      },
    }),
    prisma.cashoutRequest.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.user.count({
      where: { referredById: user.id },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        source: "REFERRAL_BONUS",
        status: TransactionStatus.PENDING,
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        source: "REFERRAL_BONUS",
        status: TransactionStatus.APPROVED,
      },
      _sum: { amount: true },
    }),
    prisma.transaction.findFirst({
      where: {
        userId: user.id,
        source: "WELCOME_BONUS",
        status: TransactionStatus.PENDING,
      },
      select: { id: true, amount: true },
    }),
    prisma.transaction.findFirst({
      where: {
        userId: user.id,
        source: "REFERRAL_BONUS",
        affiliateId: `ref-friend-${user.id}`,
        status: TransactionStatus.PENDING,
      },
      select: { id: true, amount: true },
    }),
    getUserApprovedPartnerCashback(user.id),
    prisma.cashbackClaim.count({
      where: { userId: user.id, status: { in: ["PENDING", "REVIEWING"] } },
    }),
  ]);

  // Rozdělíme pozvané kamarády uživatele A na Krok 1 (kamarád sbírá 100 Kč) a Krok 2 (uživatel A sbírá 100 Kč od odemknutí)
  const stage1Raw = user.referrals.filter((r) => !r.referralFriendCompletedAt);
  const stage2Raw = user.referrals.filter((r) => Boolean(r.referralFriendCompletedAt));

  const referrerStage1Items: ReferrerStage1Item[] = await Promise.all(
    stage1Raw.map(async (friend) => ({
      id: friend.id,
      peerLabel: maskUserLabel(friend.name, friend.email),
      friendCashback: await getUserApprovedPartnerCashback(friend.id),
      registeredAt: friend.createdAt,
    }))
  );

  const referrerStage2Items: ReferrerStage2Item[] = stage2Raw.map((friend) => ({
    id: friend.id,
    peerLabel: maskUserLabel(friend.name, friend.email),
    earnedSinceUnlock: Math.max(0, approvedPartnerCashback - (friend.referralReferrerBaseline ?? 0)),
    completedAt: friend.referralFriendCompletedAt!,
  }));

  const stage1ReferralBonus = stage1Raw.length * REFERRAL_BONUS_AMOUNT;
  const pendingBalance = (pendingAgg._sum.amount || 0) + stage1ReferralBonus;
  const totalPaid = paidAgg._sum.amount || 0;
  const pendingReferralAmount = (pendingRefAgg._sum.amount || 0) + stage1ReferralBonus;
  const approvedReferralAmount = approvedRefAgg._sum.amount || 0;
  const welcomeProgressPct = Math.min(
    100,
    Math.max(0, (approvedPartnerCashback / WELCOME_BONUS_THRESHOLD) * 100)
  );
  const friendRefProgressPct = Math.min(
    100,
    Math.max(0, (approvedPartnerCashback / REFERRAL_BONUS_THRESHOLD) * 100)
  );

  async function handleLogout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <TrackSignUp userId={user.id} createdAtIso={user.createdAt.toISOString()} />
      <Breadcrumbs items={[{ label: "Moje peněženka" }]} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy tracking-tight">
              Ahoj, {user.name || user.email.split("@")[0]} 👋
            </h1>
            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="inline-flex items-center rounded-md bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-xs font-bold text-purple-700 hover:bg-purple-100 transition-colors"
              >
                ⚙️ Administrace
              </Link>
            )}
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Účet: <strong className="text-navy">{user.email}</strong> • ID uživatele:{" "}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-mono text-xs">
              {user.id}
            </code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/nabidky"
            className="inline-flex items-center gap-1.5 rounded-xl bg-green px-4 py-2 text-sm font-bold text-navy hover:bg-green-light transition-colors shadow-xs"
          >
            <span>🎯 Získat cashback</span>
          </Link>
          <Link
            href="/reklamace"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-navy hover:bg-slate-50 transition-colors shadow-xs"
          >
            <span>🛡️ Reklamace</span>
            {openClaimsCount > 0 && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                {openClaimsCount}
              </span>
            )}
          </Link>
          <form action={handleLogout}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer shadow-xs"
            >
              Odhlásit se
            </button>
          </form>
        </div>
      </div>

      {/* Progress Trackers Stack */}
      {(pendingWelcomeTx ||
        pendingFriendRefTx ||
        referrerStage2Items.length > 0 ||
        referrerStage1Items.length > 0) && (
        <div className="mb-8 space-y-4">
          {/* 1. Pending Welcome Bonus (+50 Kč) */}
          {pendingWelcomeTx && (
            <div className="rounded-2xl border-2 border-amber-300/80 bg-gradient-to-r from-amber-50 via-white to-emerald-50/40 p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                      🎁 Vstupní bonus +{pendingWelcomeTx.amount.toLocaleString("cs-CZ")} Kč
                    </span>
                    <span className="text-xs font-semibold text-amber-900">
                      Čeká na uvolnění (pending)
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700">
                    Vstupní bonus <strong>+{WELCOME_BONUS_AMOUNT} Kč</strong> se oficiálně připíše do
                    peněženky, jakmile nasbíráte prvních <strong>{WELCOME_BONUS_THRESHOLD} Kč</strong>{" "}
                    schváleného cashbacku z nákupů.
                  </p>
                  <div className="pt-1 max-w-md">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                      <span>Tvůj schválený cashback</span>
                      <span className="text-navy tabular-nums">
                        {Math.min(approvedPartnerCashback, WELCOME_BONUS_THRESHOLD).toLocaleString("cs-CZ")} /{" "}
                        {WELCOME_BONUS_THRESHOLD} Kč
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-green transition-all duration-500"
                        style={{ width: `${welcomeProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
                <Link
                  href="/nabidky"
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-navy px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-navy-light transition-colors self-start sm:self-center"
                >
                  Nakoupit s cashbackem →
                </Link>
              </div>
            </div>
          )}

          {/* 2. Pozvaný uživatel B — Krok 1 (získat 100 Kč cashbacku -> dostane +100 Kč bonus) */}
          {pendingFriendRefTx && user.referredBy && (
            <div className="rounded-2xl border-2 border-emerald-400/70 bg-gradient-to-r from-emerald-50 via-white to-amber-50/40 p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                      🤝 Bonus za pozvání +{pendingFriendRefTx.amount.toLocaleString("cs-CZ")} Kč
                    </span>
                    <span className="text-xs font-semibold text-emerald-800">
                      Pozval tě {maskUserLabel(user.referredBy.name, user.referredBy.email)} · Čeká na splnění (pending)
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700">
                    Získej z nákupů souhrnný schválený cashback alespoň{" "}
                    <strong>{REFERRAL_BONUS_THRESHOLD} Kč</strong> a ihned ti oficiálně připíšeme{" "}
                    <strong>+{REFERRAL_BONUS_AMOUNT} Kč bonus</strong> do peněženky (celkem tedy minimálně{" "}
                    <strong>200 Kč</strong>) — a zároveň odemkneš bonus svému kamarádovi!
                  </p>
                  <div className="pt-1 max-w-md">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                      <span>Tvůj schválený cashback</span>
                      <span className="text-navy tabular-nums">
                        {Math.min(approvedPartnerCashback, REFERRAL_BONUS_THRESHOLD).toLocaleString("cs-CZ")} /{" "}
                        {REFERRAL_BONUS_THRESHOLD} Kč
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${friendRefProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
                <Link
                  href="/nabidky"
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-green px-4 py-2.5 text-xs font-bold text-navy hover:bg-green-light transition-colors self-start sm:self-center"
                >
                  Splnit nákupem →
                </Link>
              </div>
            </div>
          )}

          {/* 3. Doporučitel A — Krok 2 ODEMČEN (kamarád B splnil -> uživatel A teď sbírá 100 Kč od této doby!) */}
          {referrerStage2Items.map((item) => {
            const pct = Math.min(100, Math.max(0, (item.earnedSinceUnlock / REFERRAL_BONUS_THRESHOLD) * 100));
            return (
              <div
                key={`stage2-${item.id}`}
                className="rounded-2xl border-2 border-green bg-gradient-to-r from-green/10 via-white to-amber-50/40 p-5 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-green px-2.5 py-0.5 text-[11px] font-extrabold text-navy">
                        🎯 Odemčeno · Krok 2 z 2
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                        +{REFERRAL_BONUS_AMOUNT} Kč za pozvání ({item.peerLabel})
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700">
                      Kamarád <strong>{item.peerLabel}</strong> splnil podmínku a získal svůj bonus!
                      Teď získej od{" "}
                      <strong>{new Date(item.completedAt).toLocaleDateString("cs-CZ")}</strong> nový
                      schválený cashback ve výši <strong>{REFERRAL_BONUS_THRESHOLD} Kč</strong> a oficiálně
                      ti připíšeme <strong>+{REFERRAL_BONUS_AMOUNT} Kč</strong> do peněženky.
                    </p>
                    <div className="pt-1 max-w-md">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                        <span>Tvůj nový schválený cashback od odemknutí</span>
                        <span className="text-navy tabular-nums">
                          {Math.min(item.earnedSinceUnlock, REFERRAL_BONUS_THRESHOLD).toLocaleString("cs-CZ")} /{" "}
                          {REFERRAL_BONUS_THRESHOLD} Kč
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-green transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <Link
                    href="/nabidky"
                    className="inline-flex shrink-0 items-center justify-center rounded-xl bg-green px-4 py-2.5 text-xs font-bold text-navy hover:bg-green-light transition-colors self-start sm:self-center shadow-xs"
                  >
                    Získat cashback →
                  </Link>
                </div>
              </div>
            );
          })}

          {/* 4. Doporučitel A — Krok 1 (pozvání proběhlo úspěšně, čekáme až kamarád B nasbírá 100 Kč) */}
          {referrerStage1Items.map((item) => {
            const pct = Math.min(100, Math.max(0, (item.friendCashback / REFERRAL_BONUS_THRESHOLD) * 100));
            return (
              <div
                key={`stage1-${item.id}`}
                className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        ✓ Pozvání úspěšně zaregistrováno · Krok 1 z 2
                      </span>
                      <span className="text-xs font-semibold text-navy">
                        Kamarád: <strong>{item.peerLabel}</strong>
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Pozvání proběhlo úspěšně! Kamarád <strong>{item.peerLabel}</strong> nyní musí
                      získat minimální schválený cashback ve výši{" "}
                      <strong>{REFERRAL_BONUS_THRESHOLD} Kč</strong>, aby se ti odemkla možnost získat
                      tvůj bonus <strong>+{REFERRAL_BONUS_AMOUNT} Kč</strong>.
                    </p>
                    <div className="pt-1 max-w-md">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1">
                        <span>Postup kamaráda ({item.peerLabel})</span>
                        <span className="text-navy tabular-nums">
                          {Math.min(item.friendCashback, REFERRAL_BONUS_THRESHOLD).toLocaleString("cs-CZ")} /{" "}
                          {REFERRAL_BONUS_THRESHOLD} Kč
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-500 self-start sm:self-center">
                    ⏳ Čeká na splnění kamaráda
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-6">
        {/* K výběru */}
        <div className="rounded-2xl border-2 border-emerald-500/20 bg-gradient-to-br from-emerald-50/70 via-white to-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              K výplatě (schváleno)
            </span>
            <span className="text-2xl">💰</span>
          </div>
          <p className="text-3xl sm:text-4xl font-black text-navy">
            {user.balance.toLocaleString("cs-CZ")}{" "}
            <span className="text-xl font-bold text-slate-500">Kč</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Výplata zdarma na váš český bankovní účet už od{" "}
            <strong className="text-navy">{minAmount.toLocaleString("cs-CZ")} Kč</strong>.
          </p>
        </div>

        {/* Čeká na schválení */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
              Čekající odměny
            </span>
            <span className="text-2xl">⏳</span>
          </div>
          <p className="text-3xl sm:text-4xl font-black text-navy">
            {pendingBalance.toLocaleString("cs-CZ")}{" "}
            <span className="text-xl font-bold text-slate-500">Kč</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Cashback čekající na potvrzení partnerem (obvykle 14–30 dní) + čekající bonusy.
          </p>
        </div>

        {/* Vyplaceno celkem */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Vyplaceno celkem
            </span>
            <span className="text-2xl">🏦</span>
          </div>
          <p className="text-3xl sm:text-4xl font-black text-navy">
            {totalPaid.toLocaleString("cs-CZ")}{" "}
            <span className="text-xl font-bold text-slate-500">Kč</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Celková suma odměn již úspěšně odeslaných na váš bankovní účet.
          </p>
        </div>
      </div>

      {/* Chrome Web Store Extension Strip */}
      <ExtensionStrip className="mb-8" />

      {/* Referral Card */}
      <div className="mb-10">
        <ReferralCard
          referralUrl={referralUrl}
          referralCode={referralCode}
          invitedCount={invitedCount}
          pendingReferralAmount={pendingReferralAmount}
          approvedReferralAmount={approvedReferralAmount}
        />
      </div>

      {/* Main Grid: Form + History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left column: Cashout form & Tips */}
        <div className="space-y-6">
          <CashoutForm
            balance={user.balance}
            savedBankAccount={user.bankAccount}
            minAmount={minAmount}
          />

          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-6 shadow-xs">
            <h3 className="text-sm font-bold text-navy mb-2 flex items-center gap-1.5">
              <span>💡</span> Jak získávat odměny?
            </h3>
            <ol className="text-xs text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
              <li>
                <strong>Vyberte si nabídku</strong> s tmavým štítkem 💰 Cashback a klikněte na tlačítko.
              </li>
              <li>
                Díky přihlášení automaticky předáme váš <strong>unikátní měřicí kód</strong> partnerovi.
              </li>
              <li>
                Po nákupu se odměna objeví v <strong>čekajících</strong> (synchronizace každých 30 minut).
              </li>
              <li>
                Jakmile partner nákup potvrdí, peníze si můžete od{" "}
                <strong>{minAmount.toLocaleString("cs-CZ")} Kč</strong> zdarma vyplatit na účet.
              </li>
            </ol>
            <div className="mt-4 pt-3 border-t border-slate-200/70">
              <Link
                href="/reklamace"
                className="inline-flex items-center gap-1 text-xs font-bold text-green-dark hover:text-green transition-colors"
              >
                🛡️ Nepřipsal se ti cashback? Nahlásit objednávku →
              </Link>
            </div>
          </div>
        </div>

        {/* Right column: Tables */}
        <div className="lg:col-span-2 space-y-8">
          {/* Transactions Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-navy flex items-center gap-2">
                <span>📋</span> Historie odměn a transakcí
              </h2>
              <div className="flex items-center gap-3">
                <Link
                  href="/reklamace"
                  className="text-xs font-semibold text-green-dark hover:text-green underline underline-offset-2"
                >
                  Chybí ti nákup? Reklamovat
                </Link>
                <span className="text-xs text-slate-400 font-medium">
                  {transactions.length} {transactions.length === 1 ? "záznam" : "záznamů"}
                </span>
              </div>
            </div>

            {transactions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <span className="text-3xl mb-2 block">📭</span>
                <p className="text-sm font-semibold text-navy">Zatím žádné odměny</p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Vyberte si zajímavou nabídku nebo e-shop s cashbackem a získejte svou první odměnu.
                </p>
                <Link
                  href="/nabidky"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-green px-4 py-2 text-xs font-bold text-navy hover:bg-green-light transition-colors"
                >
                  Prozkoumat nabídky
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Datum</th>
                      <th className="px-6 py-3 font-semibold">Zdroj / Nabídka</th>
                      <th className="px-6 py-3 font-semibold text-right">Částka</th>
                      <th className="px-6 py-3 font-semibold text-center">Stav</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-6 py-3.5 whitespace-nowrap text-slate-500 text-xs">
                          {new Date(tx.createdAt).toLocaleDateString("cs-CZ", {
                            day: "numeric",
                            month: "numeric",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="font-semibold text-navy">
                            {tx.offer?.name || tx.description || "Affiliate odměna"}
                          </div>
                          {tx.source && (
                            <span className="text-[11px] text-slate-400">
                              Zdroj: {tx.source}
                              {tx.affiliateId &&
                              !tx.affiliateId.startsWith("welcome-") &&
                              !tx.affiliateId.startsWith("ref-")
                                ? ` (#${tx.affiliateId})`
                                : ""}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-right font-bold">
                          {tx.amount <= 0 && tx.status === "PENDING" ? (
                            <span className="text-xs font-semibold text-amber-600">
                              Čeká na vyčíslení
                            </span>
                          ) : (
                            <span className="text-emerald-600">
                              +{tx.amount.toLocaleString("cs-CZ")} Kč
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-center">
                          <StatusBadge status={tx.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Cashouts Table */}
          {cashouts.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-navy flex items-center gap-2">
                  <span>💸</span> Historie žádostí o výplatu
                </h2>
                <span className="text-xs text-slate-400 font-medium">
                  {cashouts.length} {cashouts.length === 1 ? "žádost" : "žádostí"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Datum žádosti</th>
                      <th className="px-6 py-3 font-semibold">Bankovní účet</th>
                      <th className="px-6 py-3 font-semibold text-right">Částka</th>
                      <th className="px-6 py-3 font-semibold text-center">Stav</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cashouts.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-6 py-3.5 whitespace-nowrap text-slate-500 text-xs">
                          {new Date(req.createdAt).toLocaleDateString("cs-CZ", {
                            day: "numeric",
                            month: "numeric",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                          {req.bankAccount}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-right font-bold text-navy">
                          {req.amount.toLocaleString("cs-CZ")} Kč
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-center">
                          <StatusBadge status={req.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
