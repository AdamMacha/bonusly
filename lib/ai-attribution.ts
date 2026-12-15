export const AI_REFERRAL_STORAGE_KEY = "ziskly_ai_source";

const AI_SOURCE_RULES: Array<{ test: RegExp; canonical: string }> = [
  { test: /(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)/i, canonical: "chatgpt.com" },
  { test: /(^|\.)perplexity\.ai/i, canonical: "perplexity.ai" },
  { test: /(^|\.)copilot\.microsoft\.com/i, canonical: "copilot.microsoft.com" },
  { test: /(^|\.)claude\.ai/i, canonical: "claude.ai" },
  { test: /(^|\.)(gemini\.google\.com|bard\.google\.com)/i, canonical: "gemini.google.com" },
];

export function matchAiSourceLabel(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  let hostOrValue = trimmed;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      hostOrValue = new URL(trimmed).hostname.toLowerCase();
    } catch {
      hostOrValue = trimmed;
    }
  }

  for (const rule of AI_SOURCE_RULES) {
    if (rule.test.test(hostOrValue)) {
      return rule.canonical;
    }
  }
  return null;
}

export function isAiAttributionClick(click: {
  utmSource?: string | null;
  referrer?: string | null;
}): boolean {
  if (matchAiSourceLabel(click.utmSource)) return true;
  if (!click.referrer) return false;
  if (matchAiSourceLabel(click.referrer)) return true;
  try {
    const u = new URL(click.referrer);
    return Boolean(matchAiSourceLabel(u.searchParams.get("utm_source")));
  } catch {
    return /utm_source=(?:chatgpt\.com|perplexity\.ai|copilot\.microsoft\.com|claude\.ai|gemini\.google\.com)/i.test(
      click.referrer
    );
  }
}

export function detectAiSourceFromBrowser(
  search?: string,
  referrer?: string
): string | null {
  if (search) {
    try {
      const utmSource = new URLSearchParams(search).get("utm_source");
      const matched = matchAiSourceLabel(utmSource);
      if (matched) return matched;
    } catch {
      // ignore malformed search
    }
  }
  if (referrer) {
    const matched = matchAiSourceLabel(referrer);
    if (matched) return matched;
  }
  return null;
}

export function persistAiSource(source: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(AI_REFERRAL_STORAGE_KEY, source);
  } catch {
    // ignore private browsing restrictions
  }
}

export function getStoredAiSource(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return matchAiSourceLabel(window.sessionStorage.getItem(AI_REFERRAL_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function appendAiSourceToGoUrl(rawHref: string, aiSource: string): string {
  if (!rawHref.startsWith("/go/")) return rawHref;
  try {
    const u = new URL(rawHref, "https://ziskly.cz");
    if (!u.searchParams.has("utm_source")) {
      u.searchParams.set("utm_source", aiSource);
    }
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return rawHref;
  }
}
