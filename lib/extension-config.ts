/**
 * Centrální konfigurace prohlížečového rozšíření ZISKLY Asistent.
 * Rozšíření je schválené a veřejně publikované v Chrome Web Store.
 * Přes NEXT_PUBLIC_CHROME_EXTENSION_URL lze URL kdykoliv přepsat.
 */
export const EXTENSION_ID = "eegjoajgknpfhlbhemkiflkcijfakgdd";
export const DEFAULT_CHROME_WEB_STORE_URL =
  `https://chromewebstore.google.com/detail/${EXTENSION_ID}`;

export const CHROME_WEB_STORE_URL: string =
  process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL?.trim() || DEFAULT_CHROME_WEB_STORE_URL;

export const EXTENSION_VERSION = "1.0.1";
export const EXTENSION_ZIP_PATH = "/downloads/ziskly-asistent-chrome.zip";
