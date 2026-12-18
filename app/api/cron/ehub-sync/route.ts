import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { syncEhubTransactions } from "@/lib/ehub-api";
import { syncCjTransactions } from "@/lib/cj-api";
import { syncEspolupraceTransactions } from "@/lib/espoluprace-api";
import { syncDognetTransactions } from "@/lib/dognet-api";
import { syncAffiliatePortTransactions } from "@/lib/affiliateport-api";
import { syncAffialTransactions } from "@/lib/affial-api";
import { syncAllCoupons } from "@/lib/coupon-sync";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { error: "Unauthorized cron invocation" },
      { status: 401 }
    );
  }

  const ehub = await syncEhubTransactions({
    trigger: "cron",
    lookbackDays: 90,
  });

  const cj = process.env.CJ_PERSONAL_ACCESS_TOKEN?.trim()
    ? await syncCjTransactions({ trigger: "cron", lookbackDays: 90 })
    : { skipped: true, reason: "CJ_PERSONAL_ACCESS_TOKEN not configured" };

  const espoluprace = process.env.ESPOLUPRACE_API_KEY?.trim()
    ? await syncEspolupraceTransactions({ trigger: "cron", lookbackDays: 90 })
    : { skipped: true, reason: "ESPOLUPRACE_API_KEY not configured" };

  const dognet =
    process.env.DOGNET_EMAIL?.trim() && process.env.DOGNET_PASSWORD?.trim()
      ? await syncDognetTransactions({ trigger: "cron", lookbackDays: 90 })
      : { skipped: true, reason: "DOGNET_EMAIL/DOGNET_PASSWORD not configured" };

  const affiliateport = process.env.AFFILIATEPORT_API_KEY?.trim()
    ? await syncAffiliatePortTransactions({ trigger: "cron", lookbackDays: 90 })
    : { skipped: true, reason: "AFFILIATEPORT_API_KEY not configured" };

  const affial =
    process.env.AFFIAL_EMAIL?.trim() && process.env.AFFIAL_PASSWORD?.trim()
      ? await syncAffialTransactions({ trigger: "cron", lookbackDays: 90 })
      : { skipped: true, reason: "AFFIAL_EMAIL/AFFIAL_PASSWORD not configured" };

  const coupons = await syncAllCoupons({ trigger: "cron" });

  const changed =
    ehub.createdCount > 0 ||
    ehub.updatedCount > 0 ||
    ("createdCount" in cj && (cj.createdCount > 0 || cj.updatedCount > 0)) ||
    ("createdCount" in espoluprace &&
      (espoluprace.createdCount > 0 || espoluprace.updatedCount > 0)) ||
    ("createdCount" in dognet &&
      (dognet.createdCount > 0 || dognet.updatedCount > 0)) ||
    ("createdCount" in affiliateport &&
      (affiliateport.createdCount > 0 || affiliateport.updatedCount > 0)) ||
    ("createdCount" in affial &&
      (affial.createdCount > 0 || affial.updatedCount > 0));

  const couponsChanged =
    coupons.ehub.createdCount > 0 ||
    coupons.ehub.updatedCount > 0 ||
    coupons.cj.createdCount > 0 ||
    coupons.cj.updatedCount > 0 ||
    coupons.dognet.createdCount > 0 ||
    coupons.dognet.updatedCount > 0 ||
    coupons.affiliateport.createdCount > 0 ||
    coupons.affiliateport.updatedCount > 0;

  if (changed) {
    revalidatePath("/dashboard");
    revalidatePath("/admin");
    revalidatePath("/admin/provize");
    revalidatePath("/admin/uzivatele");
  }

  if (couponsChanged) {
    revalidatePath("/");
    revalidatePath("/akce-a-kupony");
    for (const slug of coupons.touchedOfferSlugs) {
      revalidatePath(`/nabidky/${slug}`);
    }
    revalidatePath("/kategorie/[slug]", "page");
    revalidatePath("/admin");
    revalidatePath("/admin/provize");
  }

  return NextResponse.json(
    {
      success: ehub.success && coupons.success,
      ehub,
      cj,
      espoluprace,
      dognet,
      affiliateport,
      affial,
      coupons,
    },
    { status: ehub.success ? 200 : 500 }
  );
}
