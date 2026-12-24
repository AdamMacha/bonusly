import { prisma } from "@/lib/db";
import { calculateCashbackSplit } from "@/lib/cashback";
import { getResendClient } from "@/lib/resend";
import { sendPendingCashbackEmail } from "@/lib/email";
import { notifyAdminTransactionEvent } from "@/lib/ntfy";
import { evaluateUserBonusUnlocks, getMinCashoutAmount } from "@/lib/rewards";
import { TransactionStatus } from "@prisma/client";

const CJ_GRAPHQL_ENDPOINT = "https://commissions.api.cj.com/query";
const CJ_ACCOUNTS_GRAPHQL_ENDPOINT = "https://accounts.api.cj.com/graphql";
const CJ_PROGRAMS_GRAPHQL_ENDPOINT = "https://programs.api.cj.com/query";
const DEFAULT_CJ_COMPANY_ID = "8138753";
const DEFAULT_CJ_WEBSITE_ID = "101942549";

export interface CjSyncResult {
  success: boolean;
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  message: string;
}

interface CjCommissionRecord {
  commissionId?: string | null;
  orderId?: string | null;
  advertiserId?: string | null;
  advertiserName?: string | null;
  actionStatus?: string | null;
  actionType?: string | null;
  shopperId?: string | null;
  pubCommissionAmountPubCurrency?: string | number | null;
  pubCommissionAmountUsd?: string | number | null;
  saleAmountPubCurrency?: string | number | null;
  saleAmountUsd?: string | number | null;
  postingDate?: string | null;
  eventDate?: string | null;
  isCrossDevice?: boolean | null;
}

function parseNumber(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const cleaned = val.replace(",", ".").replace(/[^0-9.-]/g, "");
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/**
 * Normalizuje stav provize z CJ.com Commission Detail API:
 * - "locked" / "closed" = inzerent schválil provizi -> APPROVED
 * - záporná korekce / "reversed" / "declined" -> REJECTED
 * - "new" / "extended" -> PENDING
 */
export function normalizeCjStatus(
  rawStatus?: string | null,
  commissionAmount?: number
): TransactionStatus {
  if (typeof commissionAmount === "number" && commissionAmount < 0) {
    return TransactionStatus.REJECTED;
  }
  const s = (rawStatus || "").toLowerCase().trim();
  if (s === "locked" || s === "closed" || s === "approved") {
    return TransactionStatus.APPROVED;
  }
  if (s === "reversed" || s === "declined" || s === "rejected" || s === "cancelled") {
    return TransactionStatus.REJECTED;
  }
  return TransactionStatus.PENDING;
}

/**
 * Rozparsuje CJ parametr `sid` (`shopperId`), který generujeme v lib/affiliate.ts:
 * - `<userId>_<clickId>` (přihlášený uživatel)
 * - `<userId>` nebo `<clickId>` (pokud byl zkrácen nebo šlo o anonymní klik)
 */
export function parseCjSid(sid?: string | null): {
  userIdCandidate: string | null;
  clickIdCandidate: string | null;
} {
  const cleaned = sid?.trim();
  if (!cleaned) return { userIdCandidate: null, clickIdCandidate: null };

  if (cleaned.includes("_")) {
    const [first, ...rest] = cleaned.split("_");
    return {
      userIdCandidate: first?.trim() || null,
      clickIdCandidate: rest.join("_").trim() || null,
    };
  }

  return { userIdCandidate: cleaned, clickIdCandidate: cleaned };
}

async function runCjCommissionsQuery(
  token: string,
  publisherId: string,
  sinceIso: string,
  beforeIso: string
): Promise<{ records: CjCommissionRecord[]; errors?: string[] }> {
  const safePubId = publisherId.replace(/[^0-9]/g, "");
  const safeSince = sinceIso.replace(/[^0-9T:.\-Z]/g, "");
  const safeBefore = beforeIso.replace(/[^0-9T:.\-Z]/g, "");

  // DŮLEŽITÉ: CJ Commission Detail API kontroluje oprávnění forPublishers přímo z query AST
  // před substitucí GraphQL proměnných — při použití $cid vrací "No authorized publisher ids".
  // Proto posíláme validované literály přímo v těle dotazu dle oficiální dokumentace CJ.
  const query = `{
    publisherCommissions(
      forPublishers: ["${safePubId}"]
      sincePostingDate: "${safeSince}"
      beforePostingDate: "${safeBefore}"
    ) {
      count
      payloadComplete
      records {
        commissionId
        orderId
        advertiserId
        advertiserName
        actionStatus
        actionType
        shopperId
        pubCommissionAmountPubCurrency
        pubCommissionAmountUsd
        saleAmountPubCurrency
        saleAmountUsd
        postingDate
        eventDate
      }
    }
  }`;

  const res = await fetch(CJ_GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ query }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`CJ GraphQL HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    data?: {
      publisherCommissions?: {
        records?: CjCommissionRecord[];
      };
    };
    errors?: Array<{ message?: string }>;
  };

  if (json.errors && json.errors.length > 0) {
    return {
      records: [],
      errors: json.errors.map((e) => e.message || "unknown"),
    };
  }

  return { records: json.data?.publisherCommissions?.records ?? [] };
}

async function resolveCjCompanyIdFromWebsite(
  token: string,
  websiteId: string
): Promise<string | null> {
  const safeWebsiteId = websiteId.replace(/[^0-9]/g, "");
  if (!safeWebsiteId) return null;

  try {
    const res = await fetch(CJ_ACCOUNTS_GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: `{ promotionalProperty(id: "${safeWebsiteId}") { id publisherId } }`,
      }),
      cache: "no-store",
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      data?: { promotionalProperty?: { publisherId?: string | null } | null };
    };
    const cid = json.data?.promotionalProperty?.publisherId?.trim();
    return cid && /^[0-9]+$/.test(cid) ? cid : null;
  } catch {
    return null;
  }
}

async function fetchCjWindow(
  token: string,
  companyId: string,
  sinceIso: string,
  beforeIso: string
): Promise<{ records: CjCommissionRecord[]; resolvedCompanyId: string }> {
  const primary = await runCjCommissionsQuery(token, companyId, sinceIso, beforeIso);
  if (!primary.errors) {
    return { records: primary.records, resolvedCompanyId: companyId };
  }

  const primaryErr = primary.errors.join("; ");

  if (/No authorized publisher ids/i.test(primaryErr)) {
    const websiteId = process.env.CJ_WEBSITE_ID?.trim() || DEFAULT_CJ_WEBSITE_ID;
    const discoveredCid = await resolveCjCompanyIdFromWebsite(token, websiteId);

    const candidates = Array.from(
      new Set([discoveredCid, DEFAULT_CJ_COMPANY_ID, websiteId].filter((id): id is string => Boolean(id)))
    ).filter((id) => id !== companyId);

    for (const candidateId of candidates) {
      const retry = await runCjCommissionsQuery(token, candidateId, sinceIso, beforeIso);
      if (!retry.errors) {
        return { records: retry.records, resolvedCompanyId: candidateId };
      }
    }
  }

  throw new Error(`CJ GraphQL chyba: ${primaryErr}`);
}

/**
 * Stáhne provize z CJ.com Commission Detail GraphQL API za posledních N dní
 * (rozděleno po 30denních oknech dle limitu CJ API) a idempotentně je propíše
 * do tabulky Transaction s rozpočtem 50/50.
 */
export async function syncCjTransactions(options?: {
  trigger?: "cron" | "manual";
  lookbackDays?: number;
}): Promise<CjSyncResult> {
  const lookbackDays = Math.min(Math.max(options?.lookbackDays ?? 90, 1), 180);
  const token = process.env.CJ_PERSONAL_ACCESS_TOKEN?.trim();
  const companyId = process.env.CJ_COMPANY_ID?.trim() || DEFAULT_CJ_COMPANY_ID;
  // Výchozí kurz pokud účet v CJ vrací USD místo CZK (lze přepsat env proměnnou CJ_CURRENCY_TO_CZK)
  const currencyMultiplier = Number(process.env.CJ_CURRENCY_TO_CZK || "1");
  const safeMultiplier =
    Number.isFinite(currencyMultiplier) && currencyMultiplier > 0 ? currencyMultiplier : 1;

  if (!token) {
    return {
      success: false,
      fetchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      message: "Chybí CJ_PERSONAL_ACCESS_TOKEN v proměnných prostředí.",
    };
  }

  const allRecords: CjCommissionRecord[] = [];
  const now = new Date();
  const chunkDays = 30;
  let activeCompanyId = companyId;

  try {
    let cursorEnd = new Date(now);
    let remaining = lookbackDays;

    while (remaining > 0) {
      const span = Math.min(chunkDays, remaining);
      const cursorStart = new Date(cursorEnd.getTime() - span * 86_400_000);
      const { records, resolvedCompanyId } = await fetchCjWindow(
        token,
        activeCompanyId,
        cursorStart.toISOString(),
        cursorEnd.toISOString()
      );
      activeCompanyId = resolvedCompanyId;
      allRecords.push(...records);
      cursorEnd = cursorStart;
      remaining -= span;
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Neznámá chyba CJ API";
    console.error("[CJ Sync Error]:", err);
    return {
      success: false,
      fetchedCount: allRecords.length,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      message: msg,
    };
  }

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  // Deduplikace podle commissionId
  const uniqueById = new Map<string, CjCommissionRecord>();
  for (const r of allRecords) {
    const key = r.commissionId?.trim() || r.orderId?.trim();
    if (!key) continue;
    uniqueById.set(key, r);
  }

  const minCashout = getMinCashoutAmount();
  const resendClient = getResendClient();

  for (const [affiliateId, row] of uniqueById.entries()) {
    const { userIdCandidate, clickIdCandidate } = parseCjSid(row.shopperId);

    // 1. Zkusit dohledat proklik (pro přesné napojení offerId i userId)
    const matchedClick = clickIdCandidate
      ? await prisma.click.findUnique({
          where: { id: clickIdCandidate },
          select: { id: true, offerId: true, userId: true },
        })
      : null;

    const resolvedUserId = matchedClick?.userId || userIdCandidate;
    const user = resolvedUserId
      ? await prisma.user.findUnique({
          where: { id: resolvedUserId },
          select: { id: true, email: true },
        })
      : null;

    // 2. Dohledat nabídku (přes Click nebo název inzerenta)
    const offer = matchedClick?.offerId
      ? await prisma.offer.findUnique({
          where: { id: matchedClick.offerId },
          select: { id: true, name: true, cashbackAllowed: true, cashbackSharePct: true },
        })
      : row.advertiserName
        ? await prisma.offer.findFirst({
            where: {
              partnerNetwork: "cj",
              name: { contains: row.advertiserName.split(" ")[0], mode: "insensitive" },
            },
            select: { id: true, name: true, cashbackAllowed: true, cashbackSharePct: true },
          })
        : null;

    const rawPubComm = parseNumber(row.pubCommissionAmountPubCurrency);
    const rawUsdComm = parseNumber(row.pubCommissionAmountUsd);
    const grossRaw = rawPubComm !== 0 ? rawPubComm * safeMultiplier : rawUsdComm * 23.5;
    const status = normalizeCjStatus(row.actionStatus, grossRaw);
    const grossCommission = Math.max(0, grossRaw);

    const rawPubSale = parseNumber(row.saleAmountPubCurrency);
    const rawUsdSale = parseNumber(row.saleAmountUsd);
    const orderAmount = Math.max(
      0,
      rawPubSale !== 0 ? rawPubSale * safeMultiplier : rawUsdSale * 23.5
    );

    const cashbackEnabledForTx = Boolean(user) && !(offer && !offer.cashbackAllowed);
    const split = calculateCashbackSplit(
      grossCommission,
      cashbackEnabledForTx ? offer?.cashbackSharePct : 0
    );
    const description = row.advertiserName
      ? `Cashback ${row.advertiserName} (CJ #${affiliateId})`
      : `CJ.com konverze #${affiliateId}`;

    try {
      const txResult = await prisma.$transaction(async (tx) => {
        const existingTx = await tx.transaction.findFirst({
          where: { affiliateId, source: "CJ" },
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

          const updated = await tx.transaction.update({
            where: { id: existingTx.id },
            data: {
              userId: targetUserId,
              offerId: offer?.id ?? existingTx.offerId,
              clickId: matchedClick?.id ?? existingTx.clickId,
              orderId: row.orderId || existingTx.orderId,
              orderAmount: orderAmount > 0 ? orderAmount : existingTx.orderAmount,
              grossCommission:
                split.grossCommission > 0 ? split.grossCommission : existingTx.grossCommission,
              cashbackSharePct: split.cashbackSharePct,
              amount: nextAmount,
              platformProfit: split.platformProfit,
              status,
              payoutStatus: row.actionStatus || existingTx.payoutStatus,
              description,
            },
          });

          return {
            action: "updated" as const,
            newlyApproved,
            amount: updated.amount,
            previousStatus: oldStatus,
            targetUserId,
          };
        }

        const created = await tx.transaction.create({
          data: {
            userId: user?.id ?? null,
            offerId: offer?.id ?? null,
            clickId: matchedClick?.id ?? null,
            orderId: row.orderId || null,
            orderAmount: orderAmount > 0 ? orderAmount : null,
            grossCommission: split.grossCommission,
            cashbackSharePct: split.cashbackSharePct,
            amount: split.userCashback,
            platformProfit: split.platformProfit,
            status,
            payoutStatus: row.actionStatus || null,
            source: "CJ",
            affiliateId,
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
          newlyApproved,
          amount: created.amount,
          previousStatus: null,
          targetUserId: user?.id ?? null,
        };
      });

      if (txResult.action === "created") createdCount++;
      else updatedCount++;

      if (
        txResult.action === "created" ||
        (txResult.previousStatus && txResult.previousStatus !== status)
      ) {
        await notifyAdminTransactionEvent({
          event: txResult.action === "created" ? "created" : "status_changed",
          source: "CJ",
          status,
          previousStatus: txResult.previousStatus,
          offerName: offer?.name || row.advertiserName || description,
          grossCommission: split.grossCommission,
          userCashback: txResult.amount,
          platformProfit: split.platformProfit,
          userEmail: user?.email,
          hasAssignedUser: Boolean(txResult.targetUserId),
          orderAmount: orderAmount > 0 ? orderAmount : null,
          affiliateId,
        });
      }

      if (user && txResult.newlyApproved && txResult.amount > 0) {
        try {
          await evaluateUserBonusUnlocks(user.id);
        } catch (unlockErr) {
          console.warn("[CJ Sync] Chyba při vyhodnocení vstupního/referral bonusu:", unlockErr);
        }

        if (resendClient && user.email) {
          try {
            await resendClient.emails.send({
              from: process.env.EMAIL_FROM || "ZISKLY <onboarding@resend.dev>",
              to: user.email,
              subject: `Cashback +${txResult.amount} Kč byl připsán | ZISKLY`,
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0B1220;">
                  <h2 style="color: #16A34A;">Cashback +${txResult.amount.toLocaleString("cs-CZ")} Kč schválen!</h2>
                  <p>Dobrý den,</p>
                  <p>vaše odměna za <strong>${offer?.name || row.advertiserName || "nákup přes CJ partnera"}</strong> byla schválena a připsána do vaší ZISKLY peněženky.</p>
                  <p>Výplatu na bankovní účet si můžete vyžádat v <a href="https://ziskly.cz/dashboard">peněžence ZISKLY</a> už od ${minCashout} Kč.</p>
                </div>
              `,
            });
          } catch (mailErr) {
            console.warn("[CJ Sync] E-mail o schválení nebyl odeslán:", mailErr);
          }
        }
      } else if (
        user &&
        txResult.action === "created" &&
        status === TransactionStatus.PENDING &&
        user.email &&
        txResult.amount > 0
      ) {
        await sendPendingCashbackEmail({
          email: user.email,
          amount: txResult.amount,
          offerName: offer?.name || row.advertiserName || "partnerský obchod",
        });
      }
    } catch (err) {
      console.error(`[CJ Sync] Chyba při ukládání ${affiliateId}:`, err);
      skippedCount++;
    }
  }

  return {
    success: true,
    fetchedCount: uniqueById.size,
    createdCount,
    updatedCount,
    skippedCount,
    message: `CJ.com sync hotový: staženo ${uniqueById.size}, nově vytvořeno ${createdCount}, aktualizováno ${updatedCount}, přeskočeno ${skippedCount}.`,
  };
}

export interface CjActiveContract {
  advertiserId: string;
  status: string;
  startTime: string | null;
  programName: string | null;
  actionSummary: string[];
}

/**
 * Stáhne všechny aktivní schválené programy a jejich provizní podmínky z CJ.com
 * Program Terms GraphQL API (`https://programs.api.cj.com/query`).
 */
export async function fetchCjActiveContracts(options?: {
  onlyActive?: boolean;
}): Promise<{ totalCount: number; contracts: CjActiveContract[] }> {
  const token = process.env.CJ_PERSONAL_ACCESS_TOKEN?.trim();
  const companyId = (process.env.CJ_COMPANY_ID?.trim() || DEFAULT_CJ_COMPANY_ID).replace(
    /[^0-9]/g,
    ""
  );
  if (!token) {
    throw new Error("CJ_PERSONAL_ACCESS_TOKEN není nastaven.");
  }

  const onlyActive = options?.onlyActive ?? true;
  const contracts: CjActiveContract[] = [];
  let totalCount = 0;
  let offset = 0;
  const limit = 100;

  for (let page = 0; page < 10; page++) {
    const query = `{
      publisher {
        contracts(publisherId: "${companyId}", limit: ${limit}, offset: ${offset}) {
          count
          totalCount
          resultList {
            advertiserId
            status
            startTime
            programTerms {
              name
              actionTerms {
                id
                actionTracker { name type }
                commissions {
                  rate { value type }
                }
              }
            }
          }
        }
      }
    }`;

    const res = await fetch(CJ_PROGRAMS_GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query }),
      cache: "no-store",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`CJ Program Terms API HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }

    const json = (await res.json()) as {
      data?: {
        publisher?: {
          contracts?: {
            count?: number;
            totalCount?: number;
            resultList?: Array<{
              advertiserId?: string | null;
              status?: string | null;
              startTime?: string | null;
              programTerms?: {
                name?: string | null;
                actionTerms?: Array<{
                  actionTracker?: { name?: string | null; type?: string | null } | null;
                  commissions?: Array<{
                    rate?: { value?: number | null; type?: string | null } | null;
                  }> | null;
                }> | null;
              } | null;
            }>;
          };
        };
      };
      errors?: Array<{ message?: string }>;
    };

    if (json.errors && json.errors.length > 0) {
      throw new Error(`CJ Program Terms API chyba: ${json.errors.map((e) => e.message).join("; ")}`);
    }

    const block = json.data?.publisher?.contracts;
    const list = block?.resultList ?? [];
    totalCount = block?.totalCount ?? totalCount;

    for (const item of list) {
      if (!item.advertiserId) continue;
      if (onlyActive && item.status !== "ACTIVE") continue;

      const actionSummary = (item.programTerms?.actionTerms ?? []).map((at) => {
        const rates = (at.commissions ?? [])
          .map((c) => c.rate)
          .filter((r): r is { value: number; type?: string | null } => typeof r?.value === "number")
          .map((r) => (r.type === "PERCENT" ? `${r.value} %` : `${r.value} ${r.type || ""}`.trim()));
        const uniqueRates = [...new Set(rates)];
        const tracker = at.actionTracker?.name || at.actionTracker?.type || "action";
        return `${tracker}: ${uniqueRates.join(" / ") || "—"}`;
      });

      contracts.push({
        advertiserId: item.advertiserId,
        status: item.status || "UNKNOWN",
        startTime: item.startTime || null,
        programName: item.programTerms?.name || null,
        actionSummary,
      });
    }

    offset += list.length;
    if (list.length < limit || offset >= totalCount) break;
  }

  return { totalCount, contracts };
}
