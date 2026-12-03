import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { upsertEspolupraceConversion } from "@/lib/espoluprace-api";

function parseAmount(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  if (!raw) return 0;
  const cleaned = String(raw).replace(",", ".").replace(/[^0-9.-]/g, "");
  const val = parseFloat(cleaned);
  return Number.isNaN(val) ? 0 : Math.max(0, val);
}

/**
 * S2S Postback webhook endpoint (GET i POST) pro eSpolupráce.cz (HasOffers / TUNE).
 *
 * Doporučená Postback URL pro nastavení v eSpolupráce.cz (Your Pixels/Postbacks -> Postback URL):
 * https://bonusly.cz/api/webhooks/espoluprace?secret=VAS_TAJNY_KLIC&transaction_id={transaction_id}&offer_id={offer_id}&offer_name={offer_name}&payout={payout}&sale_amount={sale_amount}&aff_sub={aff_sub}&aff_click_id={aff_click_id}&status=pending
 *
 * Poznámka: HasOffers posílá postback bez parametru status — výchozí stav je "pending"
 * (případně lze přes status=approved zapsat rovnou jako schválené, nebo změny stavů
 * automaticky synchronizovat přes ESPOLUPRACE_API_KEY).
 */
async function handlePostback(request: NextRequest) {
  const url = new URL(request.url);

  const secret = process.env.ESPOLUPRACE_WEBHOOK_SECRET?.trim();
  if (secret) {
    const provided =
      url.searchParams.get("secret") || request.headers.get("x-espoluprace-secret");
    if (provided !== secret) {
      return NextResponse.json(
        { error: "Neplatný nebo chybějící tajný klíč (secret)" },
        { status: 401 }
      );
    }
  }

  let bodyData: Record<string, unknown> = {};
  if (request.method === "POST") {
    try {
      const ct = request.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const parsed: unknown = await request.json();
        if (parsed && typeof parsed === "object") {
          bodyData = parsed as Record<string, unknown>;
        }
      } else if (ct.includes("application/x-www-form-urlencoded")) {
        const fd = await request.formData();
        bodyData = Object.fromEntries(fd.entries());
      }
    } catch {
      // parametry mohou být v query stringu
    }
  }

  const getParam = (key: string): string | undefined => {
    const raw =
      bodyData[key] !== undefined && bodyData[key] !== null
        ? String(bodyData[key])
        : url.searchParams.get(key) || undefined;
    // Ignoruj nevyplněná HasOffers makra typu "{aff_sub}"
    if (!raw || /^\{[a-z0-9_]+\}$/i.test(raw.trim())) return undefined;
    return raw.trim();
  };

  const affiliateId =
    getParam("transaction_id") ||
    getParam("conversion_id") ||
    getParam("id") ||
    `esp-${Date.now()}`;

  const affSub = getParam("aff_sub") || getParam("sub_id") || getParam("user_id") || null;
  const affClickId = getParam("aff_click_id") || getParam("click_id") || null;
  const offerIdParam = getParam("offer_id") || null;
  const offerName = getParam("offer_name") || null;
  const grossCommission = parseAmount(getParam("payout") || getParam("commission") || 0);
  const saleAmount = parseAmount(getParam("sale_amount") || getParam("order_amount") || 0);
  const rawStatus = getParam("status") || "pending";

  try {
    const result = await upsertEspolupraceConversion({
      affiliateId,
      userIdOrEmail: affSub,
      clickId: affClickId,
      offerIdParam,
      offerName,
      grossCommission,
      saleAmount,
      rawStatus,
    });

    if (result.skipped) {
      return NextResponse.json(
        { success: false, skipped: true, reason: result.reason },
        { status: 200 }
      );
    }

    revalidatePath("/dashboard");
    revalidatePath("/admin");
    revalidatePath("/admin/provize");

    return NextResponse.json(
      {
        success: true,
        action: result.action,
        transactionId: result.transaction.id,
        status: result.transaction.status,
        grossCommission: result.transaction.grossCommission,
        userCashback: result.transaction.amount,
        platformProfit: result.transaction.platformProfit,
        userId: result.userId,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    const details = err instanceof Error ? err.message : "Unknown error";
    console.error("[eSpolupráce Webhook Error]:", err);
    return NextResponse.json(
      { error: "Chyba při ukládání konverze z eSpolupráce.cz", details },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handlePostback(request);
}

export async function POST(request: NextRequest) {
  return handlePostback(request);
}
