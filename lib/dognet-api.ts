import { prisma } from "@/lib/db";
import { calculateCashbackSplit } from "@/lib/cashback";
import { sendPendingCashbackEmail } from "@/lib/email";
import { notifyAdminTransactionEvent } from "@/lib/ntfy";
import { evaluateUserBonusUnlocks } from "@/lib/rewards";
import { TransactionStatus } from "@prisma/client";

/**
 * Oficiální klient pro Dognet 2.0 Publisher REST API (https://api.app.dognet.com/api/v1).
 * Podporuje autentizaci (Bearer token platný 24 h), načítání ad channelů,
 * schválených kampaní, platných kupónů, generování affiliate odkazů a transakcí.
 */

const DOGNET_API_BASE = "https://api.app.dognet.com/api/v1";

export interface DognetAdChannel {
  id: number;
  original_id: string;
  ad_channel_type_id: number;
  status: number;
  code: string;
  name: string;
  url: string;
  default_link: string;
}

export interface DognetMetaItem {
  id: number;
  owner_id: number;
  type: string;
  name: string;
  value: string | null;
}

export interface DognetCampaign {
  id: number;
  original_id: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  url: string | null;
  metas?: DognetMetaItem[];
  campaign_categories?: Array<{ id: number; name: string; parent_id?: number | null }>;
  countries?: Array<{ id: number; code?: string; name?: string }>;
  ad_channel_types?: Array<{ id: number; name?: string }>;
  ad_channels_in_campaign?: Array<{
    ad_channel_id: number;
    ad_channel_name?: string;
    status: number;
  }>;
}

export interface DognetCoupon {
  id: number;
  original_id: string | null;
  campaign_id: number;
  form: number; // 1-Public, 2-Affiliate, 3-Action, 5-Tracking
  type: number; // 1-Discount, 2-Gift, 3-Sale, 4-Other, 5-Free shipping
  code: string | null;
  url: string | null;
  valid_from: string | null;
  valid_to: string | null;
  discount_value: string | null;
  description: string | null;
  detailed_description: string | null;
  campaign?: {
    id: number;
    name: string;
  };
}

let cachedToken: { token: string; expiresAt: number } | null = null;

export async function getDognetToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const email = process.env.DOGNET_EMAIL?.trim();
  const password = process.env.DOGNET_PASSWORD?.trim();
  if (!email || !password) {
    throw new Error("Chybí DOGNET_EMAIL nebo DOGNET_PASSWORD v prostředí.");
  }

  const res = await fetch(`${DOGNET_API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Dognet auth/login selhal (${res.status})`);
  }

  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    throw new Error("Dognet auth/login nevrátil token.");
  }

  // Token je platný 24 h; pro jistotu obnovujeme po 20 h
  cachedToken = {
    token: data.token,
    expiresAt: Date.now() + 20 * 60 * 60 * 1000,
  };
  return data.token;
}

async function dognetFetch<T>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown } = {}
): Promise<T> {
  const token = await getDognetToken();
  const res = await fetch(`${DOGNET_API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Dognet API ${path} selhalo (${res.status}): ${text.slice(0, 300)}`);
  }

  return (await res.json()) as T;
}

export async function fetchDognetAdChannels(): Promise<DognetAdChannel[]> {
  const res = await dognetFetch<{ data: DognetAdChannel[] }>("/ad-channels");
  return res.data ?? [];
}

/**
 * Načte všechny schválené kampaně (status = 1) pro daný ad_channel_id.
 * Respektuje limit max 500 záznamů na stránku a rate limit 10 req/min.
 */
export async function fetchApprovedDognetCampaigns(
  adChannelId: number
): Promise<DognetCampaign[]> {
  const all: DognetCampaign[] = [];
  let page = 1;

  while (true) {
    const res = await dognetFetch<{
      data: DognetCampaign[];
      meta?: { current_page?: number; last_page?: number };
    }>(
      "/campaigns/mine/filter?expand=metas,campaignCategories,countries,adChannelTypes",
      {
        method: "POST",
        body: {
          filter: [
            { ad_channel_id: { eq: adChannelId } },
            { ad_channel_in_campaign_status: { eq: 1 } },
          ],
          "per-page": 500,
          page,
        },
      }
    );

    const batch = res.data ?? [];
    all.push(...batch);

    const lastPage = res.meta?.last_page ?? 1;
    if (page >= lastPage || batch.length === 0) break;
    page += 1;
  }

  return all;
}

/**
 * Načte všechny aktuálně platné akce a kupóny pro zapojené kampaně.
 */
export async function fetchActiveDognetCoupons(
  adChannelId: number
): Promise<DognetCoupon[]> {
  const all: DognetCoupon[] = [];
  let page = 1;

  while (true) {
    const res = await dognetFetch<{
      data: DognetCoupon[];
      meta?: { current_page?: number; last_page?: number };
    }>("/coupons/filter", {
      method: "POST",
      body: {
        ad_channel_id: adChannelId,
        from_joined_campaigns: true,
        filter: [{ validity: { eq: "present" } }],
        expand: "campaign",
        "per-page": 500,
        page,
      },
    });

    const batch = res.data ?? [];
    all.push(...batch);

    const lastPage = res.meta?.last_page ?? 1;
    if (page >= lastPage || batch.length === 0) break;
    page += 1;
  }

  return all;
}

/**
 * Sestaví standardní Dognet affiliate odkaz pro daný ad channel kód a cílovou URL.
 */
export function buildDognetAffiliateUrl(adChannelCode: string, targetUrl: string): string {
  return `https://go.dognet.com/?chid=${encodeURIComponent(adChannelCode)}&url=${encodeURIComponent(targetUrl)}`;
}

/**
 * Vygeneruje affiliate odkaz přes oficiální Dognet API endpoint.
 */
export async function generateDognetAffiliateLink(params: {
  adChannelId: number;
  campaignId: number;
  url: string;
  data1?: string;
  data2?: string;
  urlType?: 1 | 2 | 3;
}): Promise<string> {
  const res = await dognetFetch<{ url: string }>("/campaigns/links/generate", {
    method: "POST",
    body: {
      ad_channel_id: params.adChannelId,
      campaign_id: params.campaignId,
      url: params.url,
      ...(params.data1 ? { data1: params.data1 } : {}),
      ...(params.data2 ? { data2: params.data2 } : {}),
      url_type: params.urlType ?? 3,
    },
  });
  return res.url;
}

export interface RawDognetTransaction {
  id: number;
  transaction_id?: number | null;
  campaign_id?: number | null;
  ad_channel_id?: number | null;
  order_id?: string | null;
  rstatus?: string | null; // A - approved, P - pending, D - declined
  rtype?: string | null; // S - sale, A - action, B - bonus
  payout_status?: string | null;
  total_cost?: number | string | null;
  commission?: number | string | null;
  data1?: string | null;
  data2?: string | null;
  last_click_data1?: string | null;
  last_click_data2?: string | null;
  original_currency_code?: string | null;
  original_currency_value?: number | string | null;
  created_at?: string | null;
  date_approved?: string | null;
}

export interface DognetSyncResult {
  success: boolean;
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  message: string;
}

export function normalizeDognetStatus(raw?: string | null): TransactionStatus {
  if (!raw) return TransactionStatus.PENDING;
  const s = raw.toUpperCase().trim();
  if (s === "A" || s === "APPROVED") return TransactionStatus.APPROVED;
  if (s === "D" || s === "DECLINED" || s === "REJECTED") return TransactionStatus.REJECTED;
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

function formatDognetDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

/**
 * Stáhne konverze z Dognet 2.0 API (POST /api/v1/raw-transactions/filter) za posledních N dní,
 * převede EUR na CZK, spáruje s uživatelem (d1) a kliknutím (d2) a idempotentně propíše
 * do tabulky Transaction včetně 50/50 splitu, aktualizace peněženky a e-mail notifikace.
 */
export async function syncDognetTransactions(options?: {
  trigger?: "cron" | "manual";
  lookbackDays?: number;
}): Promise<DognetSyncResult> {
  const trigger = options?.trigger ?? "manual";
  const lookbackDays = options?.lookbackDays ?? 90;

  if (!process.env.DOGNET_EMAIL?.trim() || !process.env.DOGNET_PASSWORD?.trim()) {
    return {
      success: false,
      fetchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      message: "Chybí DOGNET_EMAIL nebo DOGNET_PASSWORD v prostředí.",
    };
  }

  const eurToCzk = parseFloat(process.env.DOGNET_EUR_TO_CZK || "25") || 25;
  const fromDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
  const fromStr = formatDognetDateTime(fromDate);

  let fetchedCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  try {
    const allRows: RawDognetTransaction[] = [];
    let lastId: number | undefined = undefined;

    // Stránkování přes last_id dle Dognet API dokumentace (max 500 záznamů / request)
    for (let pageGuard = 0; pageGuard < 20; pageGuard++) {
      const body: Record<string, unknown> = {
        filter: [
          { rstatus: { in: ["A", "P", "D"] } },
          { created_at: { gte: fromStr } },
        ],
        "per-page": 500,
      };
      if (lastId !== undefined) {
        body.last_id = lastId;
      }

      const res = await dognetFetch<{
        data?: RawDognetTransaction[];
        meta?: { last_id?: number };
      }>("/raw-transactions/filter", {
        method: "POST",
        body,
      });

      const batch = res.data ?? [];
      if (batch.length === 0) break;
      allRows.push(...batch);

      if (batch.length < 500 || !res.meta?.last_id || res.meta.last_id === lastId) {
        break;
      }
      lastId = res.meta.last_id;
    }

    fetchedCount = allRows.length;

    for (const row of allRows) {
      // Přeskočíme interní publisher bonusy (rtype "B" bez kampaně)
      if (row.rtype === "B" && !row.campaign_id) {
        skippedCount++;
        continue;
      }

      const affiliateId = String(row.id);
      const clickIdRaw = (row.data2 || row.last_click_data2 || "").trim() || null;
      const userIdRaw = (row.data1 || row.last_click_data1 || "").trim() || null;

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
      const totalCostEur = parseNum(row.total_cost);
      const orderAmountCzk =
        totalCostEur > 0 ? Math.round(totalCostEur * eurToCzk * 100) / 100 : null;

      const cashbackEnabledForTx = Boolean(user) && !(offer && !offer.cashbackAllowed);
      const status = normalizeDognetStatus(row.rstatus);
      const split = calculateCashbackSplit(
        grossCommissionCzk,
        cashbackEnabledForTx ? offer?.cashbackSharePct : 0
      );

      const description = offer?.name
        ? `Cashback ${offer.name} (Dognet #${affiliateId})`
        : `Dognet konverze #${affiliateId}`;

      const txResult = await prisma.$transaction(async (tx) => {
        const existingTx = await tx.transaction.findFirst({
          where: { affiliateId, source: "Dognet" },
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

          // Pokud se nic nezměnilo, přeskočíme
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
              orderAmount: orderAmountCzk ?? existingTx.orderAmount,
              grossCommission:
                split.grossCommission > 0
                  ? split.grossCommission
                  : existingTx.grossCommission,
              cashbackSharePct: split.cashbackSharePct,
              amount: nextAmount,
              platformProfit: split.platformProfit,
              status,
              payoutStatus: row.payout_status || existingTx.payoutStatus,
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
            orderAmount: orderAmountCzk,
            grossCommission: split.grossCommission,
            cashbackSharePct: split.cashbackSharePct,
            amount: split.userCashback,
            platformProfit: split.platformProfit,
            status,
            source: "Dognet",
            affiliateId,
            payoutStatus: row.payout_status || null,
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
          source: "Dognet",
          status,
          offerName: offer?.name || description,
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
            offerName: offer?.name || "Dognet partner",
          }).catch(() => {});
        }
      } else if (txResult.action === "updated") {
        updatedCount++;
        if (txResult.previousStatus && txResult.previousStatus !== status) {
          await notifyAdminTransactionEvent({
            event: "status_changed",
            source: "Dognet",
            status,
            previousStatus: txResult.previousStatus,
            offerName: offer?.name || description,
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

    const message = `Dognet sync hotov: staženo ${fetchedCount}, vytvořeno ${createdCount}, aktualizováno ${updatedCount}, přeskočeno ${skippedCount}.`;

    await prisma.ehubSyncLog
      .create({
        data: {
          trigger: `${trigger}-dognet`,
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
    const message = `Chyba Dognet sync: ${err instanceof Error ? err.message : "Neznámá chyba"}`;
    await prisma.ehubSyncLog
      .create({
        data: {
          trigger: `${trigger}-dognet`,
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
