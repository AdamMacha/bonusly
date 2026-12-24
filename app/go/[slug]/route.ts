import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { auth } from "@/auth";
import {
  createBotBlockedResponse,
  createJsHumanChallengeResponse,
  hasHumanVerification,
  isAffiliateRedirectBot,
} from "@/lib/bot-guard";
import {
  isEhubUrl,
  appendEhubTracking,
  isCjUrl,
  appendCjTracking,
  isEspolupraceUrl,
  appendEspolupraceTracking,
  isDognetUrl,
  appendDognetTracking,
  isAffiliatePortUrl,
  appendAffiliatePortTracking,
  isAffialUrl,
  appendAffialTracking,
} from "@/lib/affiliate";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  if (isAffiliateRedirectBot(request).blocked) {
    return createBotBlockedResponse();
  }

  const { slug } = await params;

  const offer = await prisma.offer.findUnique({
    where: { trackingSlug: slug },
    select: {
      id: true,
      referralUrl: true,
      affiliateUrl: true,
      partnerNetwork: true,
      cashbackAllowed: true,
      active: true,
    },
  });

  // Sloučená kampaň mbank-sporici-ucet má 301 redirect na /nabidky/mbank,
  // ale staré odkazy na /go/mbank-sporici-ucet necháváme dál přesměrovávat přes eHUB.
  const ALLOWED_HIDDEN_TRACKING_SLUGS = new Set(["mbank-sporici-ucet"]);

  if (!offer || (!offer.active && !ALLOWED_HIDDEN_TRACKING_SLUGS.has(slug))) {
    return NextResponse.redirect(new URL("/nabidky", request.url));
  }

  // Identitu uživatele bereme bezpečně výhradně ze session (nelze podvrhnout přes URL query)
  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session?.user?.id || null;
  } catch {
    userId = null;
  }

  // Ochrana proti maskovaným HTTP scraperům s falešnými User-Agenty (nespouští JS -> nemají ziskly_h=1)
  if (!hasHumanVerification(request, userId)) {
    return createJsHumanChallengeResponse();
  }

  const url = new URL(request.url);
  const referrer = request.headers.get("referer") || null;
  const userAgent = request.headers.get("user-agent") || null;
  const utmSource = url.searchParams.get("utm_source");
  const utmMedium = url.searchParams.get("utm_medium");
  const utmCampaign = url.searchParams.get("utm_campaign");

  let clickId: string | null = null;
  try {
    const click = await prisma.click.create({
      data: {
        offerId: offer.id,
        userId: userId || undefined,
        referrer,
        utmSource,
        utmMedium,
        utmCampaign,
        userAgent,
      },
      select: { id: true },
    });
    clickId = click.id;
  } catch {
    console.error("Failed to track click for:", slug);
  }

  let targetUrl = offer.affiliateUrl || offer.referralUrl;

  // Pro eHUB odkazy přidáme data2=clickId (analytika + reklamace) a data1=userId
  // výhradně pokud je uživatel přihlášen A nabídka povoluje cashback!
  if (isEhubUrl(targetUrl, offer.partnerNetwork)) {
    targetUrl = appendEhubTracking(targetUrl, {
      userId: offer.cashbackAllowed ? userId : null,
      clickId,
    });
  } else if (isCjUrl(targetUrl, offer.partnerNetwork)) {
    targetUrl = appendCjTracking(targetUrl, {
      userId: offer.cashbackAllowed ? userId : null,
      clickId,
    });
  } else if (isEspolupraceUrl(targetUrl, offer.partnerNetwork)) {
    targetUrl = appendEspolupraceTracking(targetUrl, {
      userId: offer.cashbackAllowed ? userId : null,
      clickId,
    });
  } else if (isDognetUrl(targetUrl, offer.partnerNetwork)) {
    targetUrl = appendDognetTracking(targetUrl, {
      userId: offer.cashbackAllowed ? userId : null,
      clickId,
    });
  } else if (isAffiliatePortUrl(targetUrl, offer.partnerNetwork)) {
    targetUrl = appendAffiliatePortTracking(targetUrl, {
      userId: offer.cashbackAllowed ? userId : null,
      clickId,
    });
  } else if (isAffialUrl(targetUrl, offer.partnerNetwork)) {
    targetUrl = appendAffialTracking(targetUrl, {
      userId: offer.cashbackAllowed ? userId : null,
      clickId,
    });
  }

  const response = NextResponse.redirect(targetUrl);
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return response;
}
