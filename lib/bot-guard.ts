import { NextRequest, NextResponse } from "next/server";

const BOT_UA_PATTERN =
  /meta-externalagent|facebookexternalhit|facebot|googlebot|adsbot|mediapartners|bingbot|bingpreview|msnbot|slurp|duckduckbot|baiduspider|yandex|seznambot|applebot|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|gptbot|oai-searchbot|chatgpt-user|claudebot|anthropic-ai|perplexitybot|ccbot|amazonbot|whatsapp|telegrambot|discordbot|slackbot|twitterbot|linkedinbot|pinterestbot|headlesschrome|phantomjs|playwright|puppeteer|selenium|curl\/|wget\/|python-requests|python-urllib|httpx|aiohttp|axios\/|node-fetch|undici|go-http-client|java\/|okhttp|apache-httpclient|lighthouse|pagespeed|gtmetrix|uptimerobot|pingdom|statuscake|screaming frog|\bcrawler\b|\bspider\b|\bbot\b/i;

const MIN_CHROME_MAJOR_VERSION = 110;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minut
const RATE_LIMIT_MAX_REQUESTS = 25;
const ipHits = new Map<string, number[]>();

function isRateLimited(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const ip =
    forwarded.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "";
  if (!ip) return false;

  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (ipHits.get(ip) || []).filter((ts) => ts > cutoff);
  recent.push(now);
  ipHits.set(ip, recent);

  // Lehké pročištění mapy proti růstu paměti
  if (ipHits.size > 1000) {
    for (const [key, timestamps] of ipHits.entries()) {
      if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
        ipHits.delete(key);
      }
    }
  }

  return recent.length > RATE_LIMIT_MAX_REQUESTS;
}

export interface BotCheckResult {
  blocked: boolean;
  reason?: string;
}

/**
 * Chrání výstupní affiliate redirect endpointy (/go/[slug] a /go/promo/[slug]) před boty,
 * AI crawlery (např. meta-externalagent), headless prohlížeči a prefetchem, aby nezkreslovaly
 * statistiky a nesnižovaly konverzní poměr v eHUB / CJ.com / eSpolupráci.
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

  // 2b. Zastaralý Chromium/Chrome UA (typický pro headless crawlery, např. Chrome/99.0.4844.51)
  const chromeMatch = ua.match(/\bChrome\/(\d+)\./);
  if (chromeMatch) {
    const major = Number(chromeMatch[1]);
    if (Number.isFinite(major) && major < MIN_CHROME_MAJOR_VERSION) {
      return { blocked: true, reason: "outdated_chrome_ua" };
    }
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

  // 5. Lehký IP rate-limit proti masovému procházení /go/*
  if (isRateLimited(request)) {
    return { blocked: true, reason: "rate_limited" };
  }

  return { blocked: false };
}

export const HUMAN_COOKIE_NAME = "ziskly_h";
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
 * Přechodová ověřovací stránka pro přímé přístupy na /go/* bez cookie `ziskly_h=1`:
 * - Reálný uživatel procházející web má už cookie `ziskly_h=1` z GaTrackeru a tuto stránku vůbec nevidí.
 * - Při přímém vstupu (např. z e-mailu/záložky) stačí 1 kliknutí na tlačítko „Pokračovat do obchodu“.
 * - Headless crawlery a HTTP scrapery (i když spouští JS) tlačítko nekliknou -> nezapíšou se do Click ani eHUB/CJ!
 */
export function createJsHumanChallengeResponse(): NextResponse {
  const html = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Přesměrování do obchodu | ZISKLY</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1220;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
    .box{text-align:center;padding:32px 24px;max-width:420px}
    h1{margin:0 0 10px;font-size:20px;font-weight:700}
    p{margin:0 0 20px;font-size:14px;line-height:1.5;color:#cbd5e1}
    button{appearance:none;border:0;border-radius:10px;background:#22c55e;color:#052e16;font-size:15px;font-weight:700;padding:12px 22px;cursor:pointer}
    button:hover{background:#4ade80}
    a{color:#4ade80;font-size:13px}
    .back{margin-top:16px;display:block}
  </style>
</head>
<body>
  <div class="box">
    <h1>Přecházíte do partnerského obchodu</h1>
    <p>Pro dokončení přesměrování klikněte na tlačítko níže.</p>
    <button id="go-btn" type="button">Pokračovat do obchodu →</button>
    <noscript><p style="margin-top:14px">Pro přechod do obchodu povolte JavaScript nebo se vraťte na <a href="/nabidky">ZISKLY.cz</a>.</p></noscript>
    <a class="back" href="/nabidky">Zpět na nabídky ZISKLY</a>
  </div>
  <script>
    (function(){
      var btn = document.getElementById("go-btn");
      if (!btn) return;
      btn.addEventListener("click", function(ev){
        if (!ev.isTrusted || navigator.webdriver) return;
        try {
          var sec = location.protocol === "https:" ? "; Secure" : "";
          document.cookie = "${HUMAN_COOKIE_NAME}=1; Path=/; Max-Age=86400; SameSite=Lax" + sec;
          var u = new URL(location.href);
          u.searchParams.set("${HUMAN_QUERY_PARAM}", "1");
          location.replace(u.toString());
        } catch (e) {}
      });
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
