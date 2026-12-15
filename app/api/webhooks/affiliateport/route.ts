import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { upsertAffiliatePortConversion } from "@/lib/affiliateport-api";

function parseAmount(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  if (!raw) return 0;
  const cleaned = String(raw).replace(",", ".").replace(/[^0-9.-]/g, "");
  const val = parseFloat(cleaned);
  return Number.isNaN(val) ? 0 : Math.max(0, val);
}

/**
 * S2S Global Postback webhook endpoint (GET i POST) pro AffiliatePort.eu (Scaleo).
 *
 * Doporučená Global Postback URL pro nastavení v AffiliatePort.eu (/affiliate/tools/global-postbacks):
 * https://ziskly.cz/api/webhooks/affiliateport?secret=VAS_TAJNY_KLIC&transaction_id={transaction_id}&offer_id={offer_id}&offer_name={offer_name}&payout={payout}&sale_amount={amount}&currency={offer_currency}&sub_id1={sub_id1}&sub_id2={sub_id2}&aff_click_id={aff_click_id}&status={conv_status}&order_id={adv_order_id}
 */
async function handlePostback(request: NextRequest) {
  const url = new URL(request.url);

  const secret = process.env.AFFILIATEPORT_WEBHOOK_SECRET?.trim();
  if (secret) {
    const provided =
      url.searchParams.get("secret") || request.headers.get("x-affiliateport-secret");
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
    // Ignoruj nevyplněná Scaleo makra typu "{sub_id1}"
    if (!raw || /^\{[a-z0-9_]+\}$/i.test(raw.trim())) return undefined;
    return raw.trim();
  };

  const affiliateId =
    getParam("transaction_id") ||
    getParam("conversion_id") ||
    getParam("id") ||
    `afp-${Date.now()}`;

  const sub1 = getParam("sub_id1") || getParam("user_id") || null;
  const clickId = getParam("sub_id2") || getParam("aff_click_id") || getParam("click_id") || null;
  const offerIdParam = getParam("offer_id") || null;
  const offerName = getParam("offer_name") || null;
  const grossCommission = parseAmount(getParam("payout") || getParam("commission") || 0);
  const saleAmount = parseAmount(getParam("sale_amount") || getParam("amount") || 0);
  const currency = getParam("currency") || getParam("offer_currency") || "CZK";
  const rawStatus = getParam("status") || getParam("conv_status") || "pending";
  const orderId = getParam("order_id") || getParam("adv_order_id") || null;

  try {
    const result = await upsertAffiliatePortConversion({
      affiliateId,
      userIdOrEmail: sub1,
      clickId,
      offerIdParam,
      offerName,
      grossCommission,
      saleAmount,
      currency,
      rawStatus,
      orderId,
    });

    revalidatePath("/dashboard");
    revalidatePath("/admin");
    revalidatePath("/admin/provize");

    return NextResponse.json({
      success: true,
      action: result.action,
      transactionId: result.transactionId,
    });
  } catch (err) {
    console.error("AffiliatePort webhook error:", err);
    return NextResponse.json(
      { error: "Chyba při zpracování AffiliatePort postbacku" },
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
