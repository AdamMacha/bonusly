import { prisma } from "@/lib/db";
import { calculateCashbackSplit } from "@/lib/cashback";
import { sendPendingCashbackEmail } from "@/lib/email";
import { notifyAdminTransactionEvent } from "@/lib/ntfy";
import { evaluateUserBonusUnlocks } from "@/lib/rewards";
import { TransactionStatus } from "@prisma/client";

/**
 * Klient pro Affial.com (Post Affiliate Pro — https://login.affial.com/scripts/server.php).
 *
 * - Sestavuje sledovací odkazy (`https://login.affial.com/scripts/8m338kc?a_aid=...&a_bid=...`)
 * - Synchronizuje provize přes standardní Post Affiliate Pro JSON API (`Gpf_Api_AuthService`
 *   + `Pap_Affiliates_Reports_TransactionsGrid`), pokud jsou nastaveny `AFFIAL_EMAIL` a `AFFIAL_PASSWORD`.
 */

const AFFIAL_SERVER_URL = "https://login.affial.com/scripts/server.php";
const DEFAULT_AFFIAL_AID = "8k2j1d74tr9ac";

export interface AffialSyncResult {
  success: boolean;
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  message: string;
}

export function buildAffialTrackingUrl(
  bannerId: string,
  affiliateId = process.env.AFFIAL_AFFILIATE_ID?.trim() || DEFAULT_AFFIAL_AID,
  destUrl?: string | null
): string {
  const base = `https://login.affial.com/scripts/8m338kc?a_aid=${encodeURIComponent(affiliateId)}&a_bid=${encodeURIComponent(bannerId)}`;
  if (destUrl?.trim()) {
    return `${base}&desturl=${encodeURIComponent(destUrl.trim())}`;
  }
  return base;
}

export function normalizeAffialStatus(raw?: string | null): TransactionStatus {
  if (!raw) return TransactionStatus.PENDING;
  const s = raw.toUpperCase().trim();
  if (s === "A" || s === "APPROVED" || s.startsWith("SCHVÁL") || s.startsWith("SCHVAL")) {
    return TransactionStatus.APPROVED;
  }
  if (s === "D" || s === "DECLINED" || s === "REJECTED" || s.startsWith("ZAMÍT") || s.startsWith("ZAMIT")) {
    return TransactionStatus.REJECTED;
  }
  return TransactionStatus.PENDING;
}

function parseNum(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? Math.max(0, val) : 0;
  if (typeof val === "string") {
    const parsed = parseFloat(val.replace(",", ".").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  }
  return 0;
}

async function papRpcCall(payload: Record<string, unknown>): Promise<unknown> {
  const body = `D=${encodeURIComponent(JSON.stringify(payload))}`;
  const res = await fetch(AFFIAL_SERVER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json, text/plain, */*",
    },
    body,
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Affial PAP API vrátilo HTTP ${res.status}`);
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Affial PAP API nevrátilo validní JSON: ${text.slice(0, 200)}`);
  }
}

async function authenticateAffialSession(
  email: string,
  password: string
): Promise<string> {
  const res = (await papRpcCall({
    C: "Gpf_Api_AuthService",
    M: "authenticate",
    fields: [
      ["name", "value"],
      ["username", email],
      ["password", password],
      ["roleType", "A"],
      ["isFromApi", "Y"],
      ["apiVersion", "c2792c2762e592161443a91632888022"],
    ],
  })) as { fields?: Array<[string, string]>; e?: string };

  if (res?.e) {
    throw new Error(`Affial login chyba: ${res.e}`);
  }

  const fields = res?.fields ?? [];
  const sessionEntry = fields.find(([k]) => k === "S");
  if (!sessionEntry?.[1]) {
    throw new Error("Affial login nevrátil PAP session ID.");
  }
  return sessionEntry[1];
}

function formatDateYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Stáhne provize z Affial.com (Post Affiliate Pro) za posledních N dní,
 * převede EUR na CZK, spáruje s uživatelem (`data1`) a kliknutím (`data2`)
 * a idempotentně propíše do tabulky Transaction.
 */
export async function syncAffialTransactions(options?: {
  trigger?: "cron" | "manual";
  lookbackDays?: number;
}): Promise<AffialSyncResult> {
  const trigger = options?.trigger ?? "manual";
  const lookbackDays = options?.lookbackDays ?? 90;

  const email = process.env.AFFIAL_EMAIL?.trim();
  const password = process.env.AFFIAL_PASSWORD?.trim();

  if (!email || !password) {
    return {
      success: false,
      fetchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      message: "Chybí AFFIAL_EMAIL nebo AFFIAL_PASSWORD v prostředí.",
    };
  }

  const eurToCzk =
    parseFloat(process.env.AFFIAL_EUR_TO_CZK || process.env.DOGNET_EUR_TO_CZK || "25") || 25;
  const fromDate = formatDateYmd(new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000));

  let fetchedCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  try {
    const sessionId = await authenticateAffialSession(email, password);
    const allRows: Array<Record<string, string>> = [];

    for (let offset = 0; offset < 2000; offset += 200) {
      const res = (await papRpcCall({
        C: "Pap_Affiliates_Reports_TransactionsGrid",
        M: "getRows",
        S: sessionId,
        offset,
        limit: 200,
        columns: [
          ["id"],
          ["id"],
          ["transid"],
          ["campaignid"],
          ["campaignname"],
          ["commission"],
          ["totalcost"],
          ["rstatus"],
          ["payoutstatus"],
          ["data1"],
          ["data2"],
          ["orderid"],
          ["dateinserted"],
        ],
        filters: [["dateinserted", "D>=", fromDate]],
      })) as { rows?: string[][]; e?: string };

      if (res?.e) {
        throw new Error(`Affial getRows chyba: ${res.e}`);
      }

      const rawRows = res?.rows ?? [];
      if (rawRows.length <= 1) break;

      const header = rawRows[0];
      const dataRows = rawRows.slice(1);
      for (const vals of dataRows) {
        const obj: Record<string, string> = {};
        header.forEach((col, i) => {
          obj[col] = vals[i] ?? "";
        });
        allRows.push(obj);
      }

      if (dataRows.length < 200) break;
    }

    fetchedCount = allRows.length;

    for (const row of allRows) {
      const affiliateId = (row.id || row.transid || "").trim();
      if (!affiliateId) {
        skippedCount++;
        continue;
      }

      const clickIdRaw = (row.data2 || "").trim() || null;
      const userIdRaw = (row.data1 || "").trim() || null;

      const matchedClick = clickIdRaw
        ? await prisma.click.findUnique({
            where: { id: clickIdRaw },
            select: { id: true, offerId: true, userId: true },
          })
        : null;

      const subId = matchedClick?.userId || userIdRaw;
      const user = subId
        ? await prisma.user.findFirst({
            where: { OR: [{ id: subId }, { email: subId }] },
            select: { id: true, email: true },
          })
        : null;

      const offer = matchedClick?.offerId
        ? await prisma.offer.findUnique({
            where: { id: matchedClick.offerId },
            select: { id: true, name: true, cashbackAllowed: true, cashbackSharePct: true },
          })
        : null;

      const commissionEur = parseNum(row.commission);
      const grossCommissionCzk = Math.round(commissionEur * eurToCzk * 100) / 100;
      const totalCostEur = parseNum(row.totalcost);
      const orderAmountCzk =
        totalCostEur > 0 ? Math.round(totalCostEur * eurToCzk * 100) / 100 : null;

      const cashbackEnabledForTx = Boolean(user) && !(offer && !offer.cashbackAllowed);
      const status = normalizeAffialStatus(row.rstatus);
      const split = calculateCashbackSplit(
        grossCommissionCzk,
        cashbackEnabledForTx ? offer?.cashbackSharePct : 0
      );

      const labelName = offer?.name || row.campaignname || "Affial partner";
      const description = `Cashback ${labelName} (Affial #${affiliateId})`;

      const txResult = await prisma.$transaction(async (tx) => {
        const existingTx = await tx.transaction.findFirst({
          where: { affiliateId, source: "Affial" },
        });

        if (existingTx) {
          const oldStatus = existingTx.status;
          const targetUserId = user?.id ?? existingTx.userId;
          const nextAmount =
            cashbackEnabledForTx && split.userCashback > 0
              ? split.userCashback
              : existingTx.amount;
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

          if (
            existingTx.status === status &&
            existingTx.grossCommission === split.grossCommission &&
            existingTx.amount === nextAmount &&
            existingTx.userId === targetUserId
          ) {
            return { action: "skipped" as const, newlyApproved: false, previousStatus: oldStatus, targetUserId };
          }

          await tx.transaction.update({
            where: { id: existingTx.id },
            data: {
              userId: targetUserId,
              offerId: offer?.id ?? existingTx.offerId,
              clickId: matchedClick?.id ?? existingTx.clickId,
              orderId: row.orderid?.trim() || existingTx.orderId,
              orderAmount: orderAmountCzk ?? existingTx.orderAmount,
              grossCommission:
                split.grossCommission > 0
                  ? split.grossCommission
                  : existingTx.grossCommission,
              cashbackSharePct: split.cashbackSharePct,
              amount: nextAmount,
              platformProfit: split.platformProfit,
              status,
              payoutStatus: row.payoutstatus || existingTx.payoutStatus,
              description,
            },
          });

          return { action: "updated" as const, newlyApproved, previousStatus: oldStatus, targetUserId };
        }

        await tx.transaction.create({
          data: {
            userId: user?.id ?? null,
            offerId: offer?.id ?? null,
            clickId: matchedClick?.id ?? null,
            orderId: row.orderid?.trim() || null,
            orderAmount: orderAmountCzk,
            grossCommission: split.grossCommission,
            cashbackSharePct: split.cashbackSharePct,
            amount: split.userCashback,
            platformProfit: split.platformProfit,
            status,
            source: "Affial",
            affiliateId,
            payoutStatus: row.payoutstatus || null,
            description,
          },
        });

        let newlyApproved = false;
        if (user?.id && status === TransactionStatus.APPROVED && split.userCashback > 0) {
          await tx.user.update({
            where: { id: user.id },
            data: { balance: { increment: split.userCashback } },
          });
          newlyApproved = true;
        }

        return {
          action: "created" as const,
          newlyApproved,
          previousStatus: null,
          targetUserId: user?.id ?? null,
        };
      });

      if (txResult.action === "created") {
        createdCount++;
        await notifyAdminTransactionEvent({
          event: "created",
          source: "Affial",
          status,
          offerName: labelName,
          grossCommission: split.grossCommission,
          userCashback: split.userCashback,
          platformProfit: split.platformProfit,
          userEmail: user?.email,
          hasAssignedUser: Boolean(txResult.targetUserId),
          orderAmount: orderAmountCzk,
          affiliateId,
        });
        if (
          user?.email &&
          status === TransactionStatus.PENDING &&
          split.userCashback > 0
        ) {
          await sendPendingCashbackEmail({
            email: user.email,
            amount: split.userCashback,
            offerName: labelName,
          }).catch(() => {});
        }
      } else if (txResult.action === "updated") {
        updatedCount++;
        if (txResult.previousStatus && txResult.previousStatus !== status) {
          await notifyAdminTransactionEvent({
            event: "status_changed",
            source: "Affial",
            status,
            previousStatus: txResult.previousStatus,
            offerName: labelName,
            grossCommission: split.grossCommission,
            userCashback: split.userCashback,
            platformProfit: split.platformProfit,
            userEmail: user?.email,
            hasAssignedUser: Boolean(txResult.targetUserId),
            orderAmount: orderAmountCzk,
            affiliateId,
          });
        }
      } else {
        skippedCount++;
      }

      if (txResult.newlyApproved && txResult.targetUserId) {
        await evaluateUserBonusUnlocks(txResult.targetUserId).catch(() => {});
      }
    }

    const message = `Affial sync hotov: staženo ${fetchedCount}, vytvořeno ${createdCount}, aktualizováno ${updatedCount}, přeskočeno ${skippedCount}.`;

    await prisma.ehubSyncLog
      .create({
        data: {
          trigger: `${trigger}-affial`,
          status: "success",
          fetchedCount,
          createdCount,
          updatedCount,
          skippedCount,
          message,
        },
      })
      .catch(() => {});

    return {
      success: true,
      fetchedCount,
      createdCount,
      updatedCount,
      skippedCount,
      message,
    };
  } catch (err) {
    const message = `Chyba Affial sync: ${err instanceof Error ? err.message : "Neznámá chyba"}`;
    await prisma.ehubSyncLog
      .create({
        data: {
          trigger: `${trigger}-affial`,
          status: "error",
          fetchedCount,
          createdCount,
          updatedCount,
          skippedCount,
          message,
        },
      })
      .catch(() => {});

    return {
      success: false,
      fetchedCount,
      createdCount,
      updatedCount,
      skippedCount,
      message,
    };
  }
}
