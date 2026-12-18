import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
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

  const result = await syncAllCoupons({ trigger: "cron" });

  if (
    result.ehub.createdCount > 0 ||
    result.ehub.updatedCount > 0 ||
    result.cj.createdCount > 0 ||
    result.cj.updatedCount > 0 ||
    result.dognet.createdCount > 0 ||
    result.dognet.updatedCount > 0 ||
    result.affiliateport.createdCount > 0 ||
    result.affiliateport.updatedCount > 0
  ) {
    revalidatePath("/");
    revalidatePath("/akce-a-kupony");
    for (const slug of result.touchedOfferSlugs) {
      revalidatePath(`/nabidky/${slug}`);
    }
    revalidatePath("/kategorie/[slug]", "page");
    revalidatePath("/admin");
    revalidatePath("/admin/provize");
  }

  return NextResponse.json(result, {
    status: result.success ? 200 : 500,
  });
}
