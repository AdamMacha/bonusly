import { TransactionStatus } from "@prisma/client";
import { getTransactionSourceMeta } from "@/lib/admin-notifications";
import { getBaseUrl } from "@/lib/seo";

const DEFAULT_NTFY_SERVER_URL = "https://ntfy.sh";

export interface SendNtfyOptions {
  title: string;
  message: string;
  priority?: 1 | 2 | 3 | 4 | 5;
  tags?: string[];
  clickUrl?: string;
}

export interface AdminTransactionNotificationParams {
  event: "created" | "status_changed";
  source: string;
  status: TransactionStatus;
  previousStatus?: TransactionStatus | null;
  offerName: string;
  grossCommission: number;
  userCashback: number;
  platformProfit: number;
  userEmail?: string | null;
  hasAssignedUser?: boolean;
  orderAmount?: number | null;
  affiliateId?: string | null;
}

function formatCzk(value: number): string {
  const rounded = Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
  return `${rounded.toLocaleString("cs-CZ", {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} Kč`;
}

function getStatusLabel(status: TransactionStatus): string {
  switch (status) {
    case TransactionStatus.APPROVED:
      return "Schváleno";
    case TransactionStatus.REJECTED:
      return "Zamítnuto";
    case TransactionStatus.PENDING:
    default:
      return "Čeká na schválení";
  }
}

/**
 * Odešle push notifikaci přes ntfy JSON API (bez problémů s UTF-8 diakritikou a emoji).
 * Nikdy nevyhodí výjimku, aby nikdy neblokovala synchronizaci transakcí ani webhooky.
 */
export async function sendNtfyNotification({
  title,
  message,
  priority = 3,
  tags,
  clickUrl,
}: SendNtfyOptions): Promise<boolean> {
  const topic = process.env.NTFY_TOPIC?.trim();
  if (!topic) {
    return false;
  }

  const serverUrl = (process.env.NTFY_SERVER_URL?.trim() || DEFAULT_NTFY_SERVER_URL).replace(
    /\/+$/,
    ""
  );
  const token = process.env.NTFY_TOKEN?.trim();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(serverUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        topic,
        title,
        message,
        priority,
        ...(tags?.length ? { tags } : {}),
        ...(clickUrl ? { click: clickUrl } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[ntfy] HTTP ${res.status}: ${errText.slice(0, 200)}`);
      return false;
    }

    return true;
  } catch (err) {
    console.warn("[ntfy] Nepodařilo se odeslat notifikaci:", err);
    return false;
  }
}

/**
 * Pošle notifikaci adminovi na telefon při nově příchozí affiliate transakci
 * nebo při změně stavu existující transakce (schválení / zamítnutí).
 */
export async function notifyAdminTransactionEvent(
  params: AdminTransactionNotificationParams
): Promise<boolean> {
  if (
    params.event === "status_changed" &&
    (!params.previousStatus || params.previousStatus === params.status)
  ) {
    return false;
  }

  const sourceLabel = getTransactionSourceMeta(params.source).label;
  const statusLabel = getStatusLabel(params.status);
  const grossText = formatCzk(params.grossCommission);
  const userText = formatCzk(params.userCashback);
  const profitText = formatCzk(params.platformProfit);

  let title: string;
  let priority: 1 | 2 | 3 | 4 | 5 = 3;
  let tags: string[];

  if (params.event === "created") {
    if (params.status === TransactionStatus.APPROVED) {
      title = `Nová schválená · ${sourceLabel} (+${grossText})`;
      priority = 4;
      tags = ["white_check_mark", "moneybag"];
    } else if (params.status === TransactionStatus.REJECTED) {
      title = `Nová zamítnutá · ${sourceLabel} (${grossText})`;
      priority = 2;
      tags = ["x"];
    } else {
      title = `Nová transakce · ${sourceLabel} (${grossText})`;
      priority = params.grossCommission >= 500 ? 4 : 3;
      tags = ["moneybag"];
    }
  } else {
    if (params.status === TransactionStatus.APPROVED) {
      title = `Schváleno · ${sourceLabel} (+${grossText})`;
      priority = 4;
      tags = ["white_check_mark"];
    } else if (params.status === TransactionStatus.REJECTED) {
      title = `Zamítnuto · ${sourceLabel} (${grossText})`;
      priority = 3;
      tags = ["x"];
    } else {
      const prevLabel = params.previousStatus ? getStatusLabel(params.previousStatus) : "?";
      title = `Změna stavu · ${sourceLabel} (${prevLabel} → ${statusLabel})`;
      priority = 2;
      tags = ["hourglass_flowing_sand"];
    }
  }

  const lines: string[] = [];
  const orderSuffix =
    params.orderAmount && params.orderAmount > 0 ? ` · obj. ${formatCzk(params.orderAmount)}` : "";
  lines.push(`${params.offerName}${orderSuffix}`);
  lines.push(`Provize: ${grossText} | Uživatel: ${userText} | ZISKLY: ${profitText}`);

  if (params.event === "status_changed" && params.previousStatus) {
    lines.push(`Stav: ${getStatusLabel(params.previousStatus)} → ${statusLabel}`);
  } else {
    lines.push(`Stav: ${statusLabel}`);
  }

  const who = params.userEmail || (params.hasAssignedUser ? "přiřazený účet" : "anonymní proklik");
  const idPart = params.affiliateId ? ` · #${params.affiliateId}` : "";
  lines.push(`Účet: ${who}${idPart}`);

  return sendNtfyNotification({
    title,
    message: lines.join("\n"),
    priority,
    tags,
    clickUrl: `${getBaseUrl()}/admin/transakce`,
  });
}
