/**
 * Centrální konfigurace prohlížečového rozšíření ZISKLY Asistent.
 * Jakmile je rozšíření schváleno v Chrome Web Store, stačí nastavit
 * proměnnou prostředí NEXT_PUBLIC_CHROME_EXTENSION_URL (např. na Vercelu)
 * a všechna CTA na webu se automaticky přepnou na 1-klik instalaci ze Storu.
 */
export const CHROME_WEB_STORE_URL: string | null =
  process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL?.trim() || null;

export const EXTENSION_VERSION = "1.0.1";
export const EXTENSION_ZIP_PATH = "/downloads/ziskly-asistent-chrome.zip";
