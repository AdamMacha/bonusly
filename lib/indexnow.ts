import { getBaseUrl } from "@/lib/seo";

const DEFAULT_INDEXNOW_KEY = "8b0ff27a91f7421981303fa04f57562b";

/**
 * Odešle změněné URL přes protokol IndexNow (Bing + Seznam).
 * Běží bezpečně na pozadí s krátkým timeoutem — chyba sítě nikdy nezablokuje uložení v adminu.
 */
export async function submitIndexNow(pathsOrUrls: string[]): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;

  const baseUrl = getBaseUrl();
  let host: string;
  try {
    host = new URL(baseUrl).hostname;
  } catch {
    return;
  }

  // Neposíláme z lokálního prostředí ani z Vercel preview domén
  if (
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".vercel.app")
  ) {
    return;
  }

  const key = process.env.INDEXNOW_KEY || DEFAULT_INDEXNOW_KEY;
  const keyLocation = `${baseUrl}/${key}.txt`;

  const normalized = pathsOrUrls
    .map((item) => {
      if (item.startsWith("http://") || item.startsWith("https://")) {
        return item;
      }
      const path = item.startsWith("/") ? item : `/${item}`;
      return `${baseUrl}${path}`;
    })
    .filter((u) => {
      try {
        return new URL(u).hostname === host;
      } catch {
        return false;
      }
    });

  const urlList = Array.from(new Set(normalized)).slice(0, 10000);
  if (urlList.length === 0) return;

  try {
    const res = await fetch("https://api.indexnow.org/IndexNow", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList,
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      console.warn(`[IndexNow] Ping vrátil HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn("[IndexNow] Ping selhal:", err);
  }
}
