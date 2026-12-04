import { NextRequest, NextResponse } from "next/server";

const BOT_UA_PATTERN =
  /meta-externalagent|facebookexternalhit|facebot|googlebot|adsbot|mediapartners|bingbot|bingpreview|msnbot|slurp|duckduckbot|baiduspider|yandex|seznambot|applebot|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|gptbot|oai-searchbot|chatgpt-user|claudebot|anthropic-ai|perplexitybot|ccbot|amazonbot|whatsapp|telegrambot|discordbot|slackbot|twitterbot|linkedinbot|pinterestbot|headlesschrome|phantomjs|playwright|puppeteer|selenium|curl\/|wget\/|python-requests|python-urllib|httpx|aiohttp|axios\/|node-fetch|undici|go-http-client|java\/|okhttp|apache-httpclient|lighthouse|pagespeed|gtmetrix|uptimerobot|pingdom|statuscake|screaming frog|\bcrawler\b|\bspider\b|\bbot\b/i;

export interface BotCheckResult {
  blocked: boolean;
  reason?: string;
}

/**
 * Chrání výstupní affiliate redirect endpointy (/go/[slug] a /go/promo/[slug]) před boty,
 * AI crawlery (např. meta-externalagent) a prefetchem, aby nezkreslovaly statistiky
 * a nesnižovaly konverzní poměr v eHUB / CJ.com / eSpolupráci.
 *
 * Na obsahové stránky (/nabidky, /blog, /kategorie) nemá žádný vliv — SEO i GEO zůstávají 100 % otevřené.
 */
export function isAffiliateRedirectBot(request: NextRequest): BotCheckResult {
  // 1. Prefetch / preview hlavičky prohlížečů
  const purpose = (
    request.headers.get("sec-purpose") ||
    request.headers.get("purpose") ||
    request.headers.get("x-purpose") ||
    request.headers.get("x-moz") ||
    ""
  ).toLowerCase();
  if (
    purpose.includes("prefetch") ||
    purpose.includes("preview") ||
    purpose.includes("prerender") ||
    request.headers.has("next-router-prefetch")
  ) {
    return { blocked: true, reason: "prefetch" };
  }

  // 2. Chybějící nebo známý botí User-Agent
  const ua = (request.headers.get("user-agent") || "").trim();
  if (!ua || ua.length < 10) {
    return { blocked: true, reason: "empty_ua" };
  }
  if (BOT_UA_PATTERN.test(ua)) {
    return { blocked: true, reason: "known_bot_ua" };
  }

  // 3. Nepřirozený non-navigate fetch na redirect endpoint
  const secFetchMode = (request.headers.get("sec-fetch-mode") || "").toLowerCase();
  if (secFetchMode && secFetchMode !== "navigate") {
    return { blocked: true, reason: "non_navigate_fetch" };
  }

  // 4. Bezhlavičkový skript bez Accept-Language i bez Refereru (reálné prohlížeče vždy posílají Accept-Language)
  const acceptLanguage = request.headers.get("accept-language");
  const referer = request.headers.get("referer");
  if (!acceptLanguage && !referer) {
    return { blocked: true, reason: "missing_browser_headers" };
  }

  return { blocked: false };
}

export function createBotBlockedResponse(): NextResponse {
  return new NextResponse("Forbidden", {
    status: 403,
    headers: {
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
