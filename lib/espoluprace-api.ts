import { prisma } from "@/lib/db";
import { calculateCashbackSplit } from "@/lib/cashback";
import { getResendClient } from "@/lib/resend";
import { sendPendingCashbackEmail } from "@/lib/email";
import { notifyAdminTransactionEvent } from "@/lib/ntfy";
import { evaluateUserBonusUnlocks, getMinCashoutAmount } from "@/lib/rewards";
import { TransactionStatus } from "@prisma/client";

const ESPOLUPRACE_API_ENDPOINT = "https://espolupracecz.api.hasoffers.com/Apiv3/json";

export interface EspolupraceSyncResult {
  success: boolean;
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  message: string;
}

export interface EspolupraceConversionInput {
  affiliateId: string;
  userIdOrEmail?: string | null;
  clickId?: string | null;
  offerIdParam?: string | null;
  offerName?: string | null;
  grossCommission: number;
  saleAmount?: number;
  rawStatus?: string | null;
}

export function normalizeEspolupraceStatus(raw?: string | null): TransactionStatus {
  if (!raw) return TransactionStatus.PENDING;
  const s = raw.toLowerCase().trim();
  if (s === "approved" || s === "confirmed" || s === "paid" || s === "schvaleno" || s === "1") {
    return TransactionStatus.APPROVED;
  }
  if (s === "rejected" || s === "declined" || s === "cancelled" || s === "canceled" || s === "2") {
    return TransactionStatus.REJECTED;
  }
  return TransactionStatus.PENDING;
}

/**
 * Sdílí logiku pro idempotentní zapsání konverze z eSpolupráce.cz (HasOffers/TUNE)
 * — používá jak S2S postback webhook, tak denní API V3 sync.
 */
export async function upsertEspolupraceConversion(input: EspolupraceConversionInput) {
  // 1. Dohledat klik (pro přesné offerId i userId)
  const matchedClick = input.clickId
    ? await prisma.click.findUnique({
        where: { id: input.clickId },
        select: { id: true, offerId: true, userId: true },
      })
    : null;

  const subId = matchedClick?.userId || input.userIdOrEmail?.trim() || null;
  const user = subId
    ? await prisma.user.findFirst({
        where: {
          OR: [{ id: subId }, { email: subId }],
        },
        select: { id: true, email: true },
      })
    : null;

  // 2. Dohledat nabídku podle clickId nebo podle offer_id=<ID> v affiliateUrl
  const offer = matchedClick?.offerId
    ? await prisma.offer.findUnique({
        where: { id: matchedClick.offerId },
        select: { id: true, name: true, cashbackAllowed: true, cashbackSharePct: true },
      })
    : input.offerIdParam
      ? await prisma.offer.findFirst({
          where: {
            partnerNetwork: "espoluprace",
            affiliateUrl: { contains: `offer_id=${input.offerIdParam}` },
          },
          select: { id: true, name: true, cashbackAllowed: true, cashbackSharePct: true },
        })
      : null;

  const cashbackEnabledForTx = Boolean(user) && !(offer && !offer.cashbackAllowed);
  const status = normalizeEspolupraceStatus(input.rawStatus);
  const split = calculateCashbackSplit(
    Math.max(0, input.grossCommission),
    cashbackEnabledForTx ? offer?.cashbackSharePct : 0
  );
  const description = input.offerName
    ? `Cashback ${input.offerName} (eSpolupráce #${input.affiliateId})`
    : offer?.name
      ? `Cashback ${offer.name} (eSpolupráce #${input.affiliateId})`
      : `eSpolupráce konverze #${input.affiliateId}`;

  const txResult = await prisma.$transaction(async (tx) => {
    const existingTx = await tx.transaction.findFirst({
      where: { affiliateId: input.affiliateId, source: "eSpolupráce" },
    });

    if (existingTx) {
      const oldStatus = existingTx.status;
      const targetUserId = user?.id ?? existingTx.userId;
      const nextAmount =
        cashbackEnabledForTx && split.userCashback > 0 ? split.userCashback : existingTx.amount;
      let newlyApproved = false;

      if (
        targetUserId &&
        oldStatus !== TransactionStatus.APPROVED &&
        status === TransactionStatus.APPROVED &&
        nextAmount > 0
      ) {
        await tx.user.update({
          where: { id: targetUserId },
          data: { balance: { increment: nextAmount } },
        });
        newlyApproved = true;
      } else if (
        targetUserId &&
        oldStatus === TransactionStatus.APPROVED &&
        status === TransactionStatus.REJECTED &&
        existingTx.amount > 0
      ) {
        await tx.user.update({
          where: { id: targetUserId },
          data: { balance: { decrement: existingTx.amount } },
        });
      }

      const updated = await tx.transaction.update({
        where: { id: existingTx.id },
        data: {
          userId: targetUserId,
          offerId: offer?.id ?? existingTx.offerId,
          clickId: matchedClick?.id ?? existingTx.clickId,
          orderAmount:
            input.saleAmount && input.saleAmount > 0 ? input.saleAmount : existingTx.orderAmount,
          grossCommission:
            split.grossCommission > 0 ? split.grossCommission : existingTx.grossCommission,
          cashbackSharePct: split.cashbackSharePct,
          amount: nextAmount,
          platformProfit: split.platformProfit,
          status,
          payoutStatus: input.rawStatus || existingTx.payoutStatus,
          description,
        },
      });

      return {
        action: "updated" as const,
        transaction: updated,
        newlyApproved,
        previousStatus: oldStatus,
      };
    }

    const created = await tx.transaction.create({
      data: {
        userId: user?.id ?? null,
        offerId: offer?.id ?? null,
        clickId: matchedClick?.id ?? null,
        orderAmount: input.saleAmount && input.saleAmount > 0 ? input.saleAmount : null,
        grossCommission: split.grossCommission,
        cashbackSharePct: split.cashbackSharePct,
        amount: split.userCashback,
        platformProfit: split.platformProfit,
        status,
        payoutStatus: input.rawStatus || null,
        source: "eSpolupráce",
        affiliateId: input.affiliateId,
        description,
      },
    });

    let newlyApproved = false;
    if (user && status === TransactionStatus.APPROVED && split.userCashback > 0) {
      await tx.user.update({
        where: { id: user.id },
        data: { balance: { increment: split.userCashback } },
      });
      newlyApproved = true;
    }

    return {
      action: "created" as const,
      transaction: created,
      newlyApproved,
      previousStatus: null,
    };
  });

  if (
    txResult.action === "created" ||
    (txResult.previousStatus && txResult.previousStatus !== status)
  ) {
    await notifyAdminTransactionEvent({
      event: txResult.action === "created" ? "created" : "status_changed",
      source: "eSpolupráce",
      status,
      previousStatus: txResult.previousStatus,
      offerName: offer?.name || input.offerName || description,
      grossCommission: split.grossCommission,
      userCashback: txResult.transaction.amount,
      platformProfit: split.platformProfit,
      userEmail: user?.email,
      hasAssignedUser: Boolean(txResult.transaction.userId),
      orderAmount: input.saleAmount && input.saleAmount > 0 ? input.saleAmount : null,
      affiliateId: input.affiliateId,
    });
  }

  if (user && txResult.newlyApproved && txResult.transaction.amount > 0) {
    try {
      await evaluateUserBonusUnlocks(user.id);
    } catch (unlockErr) {
      console.warn("[eSpolupráce] Chyba při vyhodnocení vstupního/referral bonusu:", unlockErr);
    }

    const resendClient = getResendClient();
    if (resendClient && user.email) {
      const minCashout = getMinCashoutAmount();
      try {
        await resendClient.emails.send({
          from: process.env.EMAIL_FROM || "ZISKLY <onboarding@resend.dev>",
          to: user.email,
          subject: `Cashback +${txResult.transaction.amount} Kč byl připsán | ZISKLY`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0B1220;">
              <h2 style="color: #16A34A;">Cashback +${txResult.transaction.amount.toLocaleString("cs-CZ")} Kč schválen!</h2>
              <p>Dobrý den,</p>
              <p>vaše odměna za <strong>${offer?.name || input.offerName || "partnerskou nabídku"}</strong> byla schválena a připsána do vaší ZISKLY peněženky.</p>
              <p>Výplatu na bankovní účet si můžete vyžádat v <a href="https://ziskly.cz/dashboard">peněžence ZISKLY</a> už od ${minCashout} Kč.</p>
            </div>
          `,
        });
      } catch (mailErr) {
        console.warn("[eSpolupráce] E-mail o schválení nebyl odeslán:", mailErr);
      }
    }
  } else if (
    user &&
    txResult.action === "created" &&
    status === TransactionStatus.PENDING &&
    user.email &&
    txResult.transaction.amount > 0
  ) {
    await sendPendingCashbackEmail({
      email: user.email,
      amount: txResult.transaction.amount,
      offerName: offer?.name || input.offerName || "partnerská nabídka",
    });
  }

  return {
    skipped: false as const,
    action: txResult.action,
    transaction: txResult.transaction,
    userId: txResult.transaction.userId,
  };
}

interface HasOffersRow {
  Stat?: {
    id?: string;
    ad_id?: string;
    offer_id?: string;
    payout?: string | number;
    amount?: string | number;
    sale_amount?: string | number;
    status?: string;
    affiliate_info1?: string;
    affiliate_info2?: string;
    aff_sub?: string;
    aff_click_id?: string;
    datetime?: string;
  };
  ConversionsMobile?: {
    affiliate_click_id?: string;
  };
  Offer?: {
    name?: string;
  };
}

function parseNumber(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? Math.max(0, val) : 0;
  if (typeof val === "string") {
    const cleaned = val.replace(",", ".").replace(/[^0-9.-]/g, "");
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  }
  return 0;
}

/**
 * Stáhne konverze z eSpolupráce.cz (HasOffers / TUNE Affiliate API V3: Affiliate_Report.getConversions)
 * za posledních N dní a idempotentně je synchronizuje do DB (včetně změn stavů pending -> approved -> rejected).
 */
export async function syncEspolupraceTransactions(options?: {
  trigger?: "cron" | "manual";
  lookbackDays?: number;
}): Promise<EspolupraceSyncResult> {
  const apiKey = process.env.ESPOLUPRACE_API_KEY?.trim();
  const lookbackDays = Math.min(Math.max(options?.lookbackDays ?? 90, 1), 365);

  if (!apiKey) {
    return {
      success: false,
      fetchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      message: "Chybí ESPOLUPRACE_API_KEY v proměnných prostředí.",
    };
  }

  const endDate = new Date();
  const startDate = new Date(endDate.getTime() - lookbackDays * 86_400_000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  // HasOffers/TUNE Affiliate_Report.getConversions: Stat.amount neexistuje (správně Stat.sale_amount).
  // Některé sítě navíc omezují nepovinná pole (např. Stat.sale_amount nebo ConversionsMobile.*),
  // proto při zamítnutí konkrétního pole ho automaticky vyřadíme a dotaz zopakujeme.
  let activeFields = [
    "Stat.id",
    "Stat.ad_id",
    "Stat.offer_id",
    "Stat.payout",
    "Stat.sale_amount",
    "Stat.status",
    "Stat.affiliate_info1",
    "Stat.affiliate_info2",
    "ConversionsMobile.affiliate_click_id",
    "Stat.datetime",
    "Offer.name",
  ];

  const buildParams = (fields: string[]) => {
    const params = new URLSearchParams();
    params.set("Target", "Affiliate_Report");
    params.set("Method", "getConversions");
    params.set("api_key", apiKey);
    params.set("limit", "500");
    params.set("page", "1");
    params.set("filters[Stat.date][conditional]", "BETWEEN");
    params.append("filters[Stat.date][values][]", fmt(startDate));
    params.append("filters[Stat.date][values][]", fmt(endDate));
    for (const field of fields) {
      params.append("fields[]", field);
    }
    return params;
  };

  let rows: HasOffersRow[] = [];
  try {
    let dataObj: { data?: HasOffersRow[] } | HasOffersRow[] | undefined;
    let succeeded = false;
    let lastErr = "eSpolupráce API vrátilo chybu";

    for (let attempt = 0; attempt < 6; attempt++) {
      const params = buildParams(activeFields);
      const res = await fetch(`${ESPOLUPRACE_API_ENDPOINT}?${params.toString()}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`eSpolupráce API HTTP ${res.status}: ${text.slice(0, 200)}`);
      }

      const json = (await res.json()) as {
        response?: {
          status?: number;
          errorMessage?: string | null;
          data?: { data?: HasOffersRow[] } | HasOffersRow[];
        };
      };

      if (json.response?.status === 1) {
        dataObj = json.response.data;
        succeeded = true;
        break;
      }

      lastErr = json.response?.errorMessage || "eSpolupráce API vrátilo chybu";
      const badFieldMatch = lastErr.match(
        /Field\s+['"]([^'"]+)['"]\s+does not exist or is not allowed/i
      );
      if (badFieldMatch && activeFields.includes(badFieldMatch[1]) && activeFields.length > 1) {
        activeFields = activeFields.filter((f) => f !== badFieldMatch[1]);
        continue;
      }

      throw new Error(lastErr);
    }

    if (!succeeded) {
      throw new Error(lastErr);
    }

    if (Array.isArray(dataObj)) {
      rows = dataObj;
    } else if (dataObj && Array.isArray(dataObj.data)) {
      rows = dataObj.data;
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Neznámá chyba eSpolupráce API";
    console.error("[eSpolupráce Sync Error]:", err);
    return {
      success: false,
      fetchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      message: msg,
    };
  }

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  for (const row of rows) {
    const stat = row.Stat;
    if (!stat) {
      skippedCount++;
      continue;
    }
    const affiliateId = String(stat.ad_id || stat.id || "").trim();
    if (!affiliateId) {
      skippedCount++;
      continue;
    }

    const res = await upsertEspolupraceConversion({
      affiliateId,
      userIdOrEmail: stat.affiliate_info1 || stat.aff_sub || null,
      clickId:
        row.ConversionsMobile?.affiliate_click_id ||
        stat.affiliate_info2 ||
        stat.aff_click_id ||
        null,
      offerIdParam: stat.offer_id ? String(stat.offer_id) : null,
      offerName: row.Offer?.name || null,
      grossCommission: parseNumber(stat.payout),
      saleAmount: parseNumber(stat.sale_amount ?? stat.amount),
      rawStatus: stat.status || "pending",
    });

    if (res.skipped) skippedCount++;
    else if (res.action === "created") createdCount++;
    else updatedCount++;
  }

  return {
    success: true,
    fetchedCount: rows.length,
    createdCount,
    updatedCount,
    skippedCount,
    message: `eSpolupráce sync hotový: staženo ${rows.length}, nově vytvořeno ${createdCount}, aktualizováno ${updatedCount}, přeskočeno ${skippedCount}.`,
  };
}
