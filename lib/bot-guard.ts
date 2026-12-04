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

export const HUMAN_COOKIE_NAME = "bonusly_h";
export const HUMAN_QUERY_PARAM = "_bh";

export function hasHumanVerification(
  request: NextRequest,
  userId: string | null
): boolean {
  if (userId) return true;
  if (request.cookies.get(HUMAN_COOKIE_NAME)?.value === "1") return true;
  if (request.nextUrl.searchParams.get(HUMAN_QUERY_PARAM) === "1") return true;
  return false;
}

/**
 * Lehká ~50ms JS přechodová stránka pro přímé přístupy bez cookie `bonusly_h=1`:
 * - Reálný prohlížeč (např. klik z e-mailu nebo záložky) spustí JS, nastaví cookie a ihned pokračuje do obchodu.
 * - Maskovaný HTTP scraper s falešným User-Agentem JS nespustí -> nezapíše se do Click ani do eHUB/CJ!
 */
export function createJsHumanChallengeResponse(): NextResponse {
  const html = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Přesměrovávám do obchodu… | BONUSLY</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1220;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
    .box{text-align:center;padding:24px}
    .spin{width:32px;height:32px;margin:0 auto 14px;border:3px solid rgba(34,197,94,.25);border-top-color:#22c55e;border-radius:50%;animation:s .7s linear infinite}
    @keyframes s{to{transform:rotate(360deg)}}
    p{margin:0;font-size:14px;color:#cbd5e1}
    a{color:#4ade80}
  </style>
</head>
<body>
  <div class="box">
    <div class="spin" aria-hidden="true"></div>
    <p>Přesměrovávám do obchodu…</p>
    <noscript><p style="margin-top:12px">Pro přechod do obchodu povolte JavaScript nebo se vraťte na <a href="/nabidky">BONUSLY.cz</a>.</p></noscript>
  </div>
  <script>
    (function(){
      try {
        var sec = location.protocol === "https:" ? "; Secure" : "";
        document.cookie = "${HUMAN_COOKIE_NAME}=1; Path=/; Max-Age=86400; SameSite=Lax" + sec;
        var u = new URL(location.href);
        u.searchParams.set("${HUMAN_QUERY_PARAM}", "1");
        location.replace(u.toString());
      } catch (e) {}
    })();
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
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
