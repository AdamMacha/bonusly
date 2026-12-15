import { prisma } from "@/lib/db";
import { calculateCashbackSplit } from "@/lib/cashback";
import { sendPendingCashbackEmail } from "@/lib/email";
import { evaluateUserBonusUnlocks } from "@/lib/rewards";
import { TransactionStatus } from "@prisma/client";

/**
 * Oficiální klient pro AffiliatePort.eu (Scaleo Network API v2).
 * Base URL: https://affiliateport.sclapi.com/api/v2/affiliate
 * Autentizace: hlavička `X-API-Key`
 *
 * Podporuje načítání schválených nabídek, detailů (včetně cílů, povolených typů
 * návštěvnosti a tracking odkazů) a synchronizaci konverzí (reports/conversions)
 * i S2S postbacků.
 */

const AFFILIATEPORT_API_BASE = "https://affiliateport.sclapi.com/api/v2/affiliate";

export interface AffiliatePortGoal {
  goal_id: number;
  goal_name: string;
  goal_type?: number;
  goal_type_name?: string;
  is_default?: number;
  payout?: string | number;
  payout_for_affiliate?: string;
  goalType?: {
    id: number;
    title: string;
    type?: string;
  };
}

export interface AffiliatePortOfferLink {
  id: number;
  title: string;
  type: number;
  url: string;
  preview?: string;
}

export interface AffiliatePortCategory {
  id: number;
  title: string;
}

export interface AffiliatePortVisibleType {
  id: number;
  title: string;
  availability?: string;
  requests?: unknown[];
}

export interface AffiliatePortOfferSummary {
  id: number;
  title: string;
  description?: string | null;
  image?: string | null;
  currency?: string;
  aff_epc?: string | number;
  ar?: string | number;
  cr?: string | number;
  traffic_types_selected?: string;
  goals?: AffiliatePortGoal[];
  targeting?: {
    geo?: {
      allowed?: string;
      denied?: string;
    };
  };
  links?: AffiliatePortOfferLink[];
  visible_type_selected?: AffiliatePortVisibleType[];
  categories?: AffiliatePortCategory[];
}

export interface AffiliatePortOfferDetail extends AffiliatePortOfferSummary {
  tracking_link?: string;
  tracking_domain?: { id: number; domain: string };
  creatives_count?: number;
  creatives?: Array<{
    id: number;
    title: string;
    description?: string;
    type?: number;
    html_code?: string | null;
    plain_text?: string;
    xml_feed_url?: string;
  }>;
}

export interface RawAffiliatePortConversion {
  transaction_id?: string | number | null;
  id?: string | number | null;
  added_timestamp?: number | string | null;
  offer?: { id?: number; title?: string; value?: string } | string | null;
  offer_id?: number | string | null;
  offer_name?: string | null;
  status?: { id?: number; value?: string; title?: string } | string | null;
  conversion_status?: string | null;
  payout?: number | string | null;
  currency?: { code?: string; symbol?: string } | string | null;
  sub_id1?: string | null;
  sub_id2?: string | null;
  aff_click_id?: string | null;
  click_id?: string | null;
  order_id?: string | null;
  sale_amount?: number | string | null;
  amount?: number | string | null;
}

export interface AffiliatePortSyncResult {
  success: boolean;
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  message: string;
}

function getApiKey(): string {
  const key = process.env.AFFILIATEPORT_API_KEY?.trim();
  if (!key) {
    throw new Error("Chybí AFFILIATEPORT_API_KEY v prostředí.");
  }
  return key;
}

async function affiliatePortFetch<T>(
  path: string
): Promise<{ data: T; headers: Headers }> {
  const apiKey = getApiKey();
  const res = await fetch(`${AFFILIATEPORT_API_BASE}${path}`, {
    method: "GET",
    headers: {
      "X-API-Key": apiKey,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `AffiliatePort API ${path} selhalo (${res.status}): ${text.slice(0, 300)}`
    );
  }

  const data = (await res.json()) as T;
  return { data, headers: res.headers };
}

/**
 * Načte všechny schválené nabídky z AffiliatePort.eu API.
 */
export async function fetchApprovedAffiliatePortOffers(options?: {
  countryId?: number;
}): Promise<AffiliatePortOfferSummary[]> {
  const all: AffiliatePortOfferSummary[] = [];
  let page = 1;
  const countryParam = options?.countryId ? `&countries=${options.countryId}` : "";

  while (true) {
    const { data, headers } = await affiliatePortFetch<{
      info?: { offers?: AffiliatePortOfferSummary[] };
    }>(`/offers?perPage=200&page=${page}${countryParam}`);

    const batch = data?.info?.offers ?? [];
    all.push(...batch);

    const totalPages = Number(headers.get("x-pagination-page-count") || 1);
    if (page >= totalPages || batch.length === 0) break;
    page += 1;
  }

  return all.filter(
    (o) => o.visible_type_selected?.[0]?.availability === "approved"
  );
}

/**
 * Načte detail konkrétní nabídky z AffiliatePort.eu API (včetně `tracking_link` a `links`).
 */
export async function fetchAffiliatePortOfferDetail(
  offerId: number
): Promise<AffiliatePortOfferDetail | null> {
  const { data } = await affiliatePortFetch<{
    info?: { offer?: AffiliatePortOfferDetail };
  }>(`/offers/${offerId}`);
  return data?.info?.offer ?? null;
}

/**
 * Sestaví standardní AffiliatePort.eu (Scaleo) tracking odkaz.
 */
export function buildAffiliatePortTrackingUrl(
  offerId: number,
  affiliateId = process.env.AFFILIATEPORT_AFFILIATE_ID?.trim() || "8637"
): string {
  return `https://tracking.affiliateport.eu/click?o=${encodeURIComponent(String(offerId))}&a=${encodeURIComponent(affiliateId)}`;
}

export function parseAffiliatePortTrafficTypes(
  raw?: string | null
): Array<{ id: string; title: string }> {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((x): x is { id: string | number; title: string } => Boolean(x && typeof x === "object"))
        .map((x) => ({ id: String(x.id), title: String(x.title || "") }));
    }
  } catch {
    // ignore malformed JSON
  }
  return [];
}

export function normalizeAffiliatePortStatus(raw?: unknown): TransactionStatus {
  if (!raw) return TransactionStatus.PENDING;
  const val =
    typeof raw === "object" && raw !== null
      ? String(
          (raw as { value?: string; title?: string; id?: number }).value ||
            (raw as { title?: string }).title ||
            (raw as { id?: number }).id ||
            ""
        )
      : String(raw);
  const s = val.toLowerCase().trim();
  if (s === "approved" || s === "2" || s === "a" || s === "confirmed") {
    return TransactionStatus.APPROVED;
  }
  if (
    s === "rejected" ||
    s === "trash" ||
    s === "declined" ||
    s === "4" ||
    s === "5" ||
    s === "6"
  ) {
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

function getCurrencyRateToCzk(currencyCode?: string | null): number {
  const code = (currencyCode || "CZK").toUpperCase().trim();
  if (code === "CZK" || code === "KČ") return 1;
  if (code === "EUR" || code === "€") {
    return parseFloat(process.env.AFFILIATEPORT_EUR_TO_CZK || process.env.DOGNET_EUR_TO_CZK || "25") || 25;
  }
  if (code === "USD" || code === "$") {
    return parseFloat(process.env.AFFILIATEPORT_USD_TO_CZK || "23.5") || 23.5;
  }
  if (code === "PLN" || code === "ZŁ") {
    return parseFloat(process.env.AFFILIATEPORT_PLN_TO_CZK || "5.8") || 5.8;
  }
  if (code === "GBP" || code === "£") {
    return parseFloat(process.env.AFFILIATEPORT_GBP_TO_CZK || "29.5") || 29.5;
  }
  return 1;
}

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Idempotentně uloží nebo aktualizuje jednu konverzi z AffiliatePort.eu (API sync i S2S postback).
 */
export async function upsertAffiliatePortConversion(params: {
  affiliateId: string;
  userIdOrEmail: string | null;
  clickId: string | null;
  offerIdParam?: string | null;
  offerName?: string | null;
  grossCommission: number;
  saleAmount?: number | null;
  currency?: string | null;
  rawStatus?: unknown;
  orderId?: string | null;
}): Promise<{
  action: "created" | "updated" | "skipped";
  transactionId: string;
}> {
  const rate = getCurrencyRateToCzk(params.currency);
  const grossCommissionCzk = Math.round(params.grossCommission * rate * 100) / 100;
  const orderAmountCzk =
    params.saleAmount && params.saleAmount > 0
      ? Math.round(params.saleAmount * rate * 100) / 100
      : null;

  const matchedClick = params.clickId
    ? await prisma.click.findUnique({
        where: { id: params.clickId },
        select: { id: true, offerId: true, userId: true },
      })
    : null;

  const subId = matchedClick?.userId || params.userIdOrEmail;
  const user = subId
    ? await prisma.user.findFirst({
        where: { OR: [{ id: subId }, { email: subId }] },
        select: { id: true, email: true },
      })
    : null;

  let offer = matchedClick?.offerId
    ? await prisma.offer.findUnique({
        where: { id: matchedClick.offerId },
        select: { id: true, name: true, cashbackAllowed: true, cashbackSharePct: true },
      })
    : null;

  if (!offer && params.offerIdParam) {
    offer = await prisma.offer.findFirst({
      where: {
        partnerNetwork: "affiliateport",
        affiliateUrl: { contains: `o=${params.offerIdParam}` },
      },
      select: { id: true, name: true, cashbackAllowed: true, cashbackSharePct: true },
    });
  }

  const cashbackEnabledForTx = Boolean(user) && !(offer && !offer.cashbackAllowed);
  const status = normalizeAffiliatePortStatus(params.rawStatus);
  const split = calculateCashbackSplit(
    grossCommissionCzk,
    cashbackEnabledForTx ? offer?.cashbackSharePct : 0
  );

  const labelName = offer?.name || params.offerName || "AffiliatePort partner";
  const description = `Cashback ${labelName} (AffiliatePort #${params.affiliateId})`;

  const txResult = await prisma.$transaction(async (tx) => {
    const existingTx = await tx.transaction.findFirst({
      where: { affiliateId: params.affiliateId, source: "AffiliatePort" },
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
        return {
          action: "skipped" as const,
          transactionId: existingTx.id,
          newlyApproved: false,
          targetUserId,
        };
      }

      await tx.transaction.update({
        where: { id: existingTx.id },
        data: {
          userId: targetUserId,
          offerId: offer?.id ?? existingTx.offerId,
          clickId: matchedClick?.id ?? existingTx.clickId,
          orderId: params.orderId ?? existingTx.orderId,
          orderAmount: orderAmountCzk ?? existingTx.orderAmount,
          grossCommission:
            split.grossCommission > 0
              ? split.grossCommission
              : existingTx.grossCommission,
          cashbackSharePct: split.cashbackSharePct,
          amount: nextAmount,
          platformProfit: split.platformProfit,
          status,
          description,
        },
      });

      return {
        action: "updated" as const,
        transactionId: existingTx.id,
        newlyApproved,
        targetUserId,
      };
    }

    const created = await tx.transaction.create({
      data: {
        userId: user?.id ?? null,
        offerId: offer?.id ?? null,
        clickId: matchedClick?.id ?? null,
        orderId: params.orderId ?? null,
        orderAmount: orderAmountCzk,
        grossCommission: split.grossCommission,
        cashbackSharePct: split.cashbackSharePct,
        amount: split.userCashback,
        platformProfit: split.platformProfit,
        status,
        source: "AffiliatePort",
        affiliateId: params.affiliateId,
        description,
      },
      select: { id: true },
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
      transactionId: created.id,
      newlyApproved,
      targetUserId: user?.id ?? null,
    };
  });

  if (
    txResult.action === "created" &&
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

  if (txResult.newlyApproved && txResult.targetUserId) {
    await evaluateUserBonusUnlocks(txResult.targetUserId).catch(() => {});
  }

  return { action: txResult.action, transactionId: txResult.transactionId };
}

/**
 * Stáhne konverze z AffiliatePort.eu Scaleo API (`GET /reports/conversions`) za posledních N dní,
 * převede měnu na CZK, spáruje s uživatelem (`sub_id1`) a kliknutím (`sub_id2`/`aff_click_id`)
 * a idempotentně propíše do tabulky Transaction.
 */
export async function syncAffiliatePortTransactions(options?: {
  trigger?: "cron" | "manual";
  lookbackDays?: number;
}): Promise<AffiliatePortSyncResult> {
  const trigger = options?.trigger ?? "manual";
  const lookbackDays = options?.lookbackDays ?? 90;

  if (!process.env.AFFILIATEPORT_API_KEY?.trim()) {
    return {
      success: false,
      fetchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      message: "Chybí AFFILIATEPORT_API_KEY v prostředí.",
    };
  }

  const now = new Date();
  const fromDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
  const rangeFrom = formatIsoDate(fromDate);
  const rangeTo = formatIsoDate(now);

  let fetchedCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  try {
    const allRows: RawAffiliatePortConversion[] = [];
    let page = 1;
    const columns =
      "transaction_id,added_timestamp,offer,status,payout,currency,sub_id1,sub_id2,aff_click_id,order_id,sale_amount";

    for (let pageGuard = 0; pageGuard < 20; pageGuard++) {
      const { data, headers } = await affiliatePortFetch<{
        info?: { transactions?: RawAffiliatePortConversion[] };
      }>(
        `/reports/conversions?rangeFrom=${rangeFrom}&rangeTo=${rangeTo}&columns=${columns}&perPage=200&page=${page}`
      );

      const batch = data?.info?.transactions ?? [];
      if (batch.length === 0) break;
      allRows.push(...batch);

      const totalPages = Number(headers.get("x-pagination-page-count") || 1);
      if (page >= totalPages || batch.length < 200) break;
      page += 1;
    }

    fetchedCount = allRows.length;

    for (const row of allRows) {
      const affiliateId = String(row.transaction_id ?? row.id ?? "").trim();
      if (!affiliateId) {
        skippedCount++;
        continue;
      }

      const offerObj =
        row.offer && typeof row.offer === "object" ? row.offer : null;
      const offerIdParam =
        row.offer_id != null
          ? String(row.offer_id)
          : offerObj?.id != null
            ? String(offerObj.id)
            : null;
      const offerName =
        row.offer_name ||
        offerObj?.title ||
        offerObj?.value ||
        (typeof row.offer === "string" ? row.offer : null);

      const currencyCode =
        row.currency && typeof row.currency === "object"
          ? row.currency.code || row.currency.symbol || "CZK"
          : typeof row.currency === "string"
            ? row.currency
            : "CZK";

      const result = await upsertAffiliatePortConversion({
        affiliateId,
        userIdOrEmail: row.sub_id1?.trim() || null,
        clickId: row.sub_id2?.trim() || row.aff_click_id?.trim() || row.click_id?.trim() || null,
        offerIdParam,
        offerName,
        grossCommission: parseNum(row.payout),
        saleAmount: parseNum(row.sale_amount ?? row.amount),
        currency: currencyCode,
        rawStatus: row.status ?? row.conversion_status,
        orderId: row.order_id?.trim() || null,
      });

      if (result.action === "created") createdCount++;
      else if (result.action === "updated") updatedCount++;
      else skippedCount++;
    }

    const message = `AffiliatePort sync hotov: staženo ${fetchedCount}, vytvořeno ${createdCount}, aktualizováno ${updatedCount}, přeskočeno ${skippedCount}.`;

    await prisma.ehubSyncLog
      .create({
        data: {
          trigger: `${trigger}-affiliateport`,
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
    const message = `Chyba AffiliatePort sync: ${err instanceof Error ? err.message : "Neznámá chyba"}`;
    await prisma.ehubSyncLog
      .create({
        data: {
          trigger: `${trigger}-affiliateport`,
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
