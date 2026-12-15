const API_URL = "https://ziskly.cz/api/extension/merchants";
const REFRESH_ALARM = "ziskly_refresh_merchants";
const ACTIVATION_TTL_MS = 12 * 60 * 60 * 1000;
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000;

function normalizeHostname(hostname) {
  return String(hostname || "")
    .toLowerCase()
    .trim()
    .replace(/^www\./, "");
}

function buildDomainIndex(merchants) {
  const index = {};
  for (const merchant of merchants) {
    const keys = [merchant.domain, ...(Array.isArray(merchant.aliases) ? merchant.aliases : [])];
    for (const rawKey of keys) {
      const key = normalizeHostname(rawKey);
      if (key && !index[key]) {
        index[key] = merchant;
      }
    }
  }
  return index;
}

function findMerchantByHostname(hostname, merchants) {
  const norm = normalizeHostname(hostname);
  if (!norm || !Array.isArray(merchants) || merchants.length === 0) return null;

  const index = buildDomainIndex(merchants);
  if (index[norm]) return index[norm];

  // Zkusí nadřazenou doménu (např. shop.samsung.com -> samsung.com)
  const parts = norm.split(".");
  for (let i = 1; i <= parts.length - 2; i += 1) {
    const candidate = parts.slice(i).join(".");
    if (index[candidate]) return index[candidate];
  }
  return null;
}

async function ensureMerchantsLoaded() {
  const stored = await chrome.storage.local.get(["merchants", "merchantsUpdatedAt"]);
  if (Array.isArray(stored.merchants) && stored.merchants.length > 0) {
    return {
      merchants: stored.merchants,
      merchantsUpdatedAt: stored.merchantsUpdatedAt || null,
    };
  }

  try {
    const fallbackUrl = chrome.runtime.getURL("data/merchants-fallback.json");
    const response = await fetch(fallbackUrl);
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data?.merchants) && data.merchants.length > 0) {
        const updatedAt = Date.now();
        await chrome.storage.local.set({
          merchants: data.merchants,
          merchantsUpdatedAt: updatedAt,
        });
        return { merchants: data.merchants, merchantsUpdatedAt: updatedAt };
      }
    }
  } catch (err) {
    console.warn("[ZISKLY] Nepodařilo se načíst záložní seznam obchodů:", err);
  }

  return { merchants: [], merchantsUpdatedAt: null };
}

async function refreshMerchantsFromApi() {
  try {
    const response = await fetch(API_URL, { cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json();
    if (!Array.isArray(data?.merchants) || data.merchants.length === 0) return null;

    const updatedAt = Date.now();
    await chrome.storage.local.set({
      merchants: data.merchants,
      merchantsUpdatedAt: updatedAt,
    });
    return { merchants: data.merchants, merchantsUpdatedAt: updatedAt };
  } catch (err) {
    console.warn("[ZISKLY] Synchronizace obchodů ze ziskly.cz se nezdařila:", err);
    return null;
  }
}

async function updateBadgeForTab(tabId, urlString) {
  if (!tabId) return;

  let hostname = "";
  try {
    const parsed = new URL(String(urlString || ""));
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      await chrome.action.setBadgeText({ tabId, text: "" });
      return;
    }
    hostname = normalizeHostname(parsed.hostname);
  } catch {
    await chrome.action.setBadgeText({ tabId, text: "" });
    return;
  }

  if (!hostname || hostname === "ziskly.cz" || hostname.endsWith(".ziskly.cz")) {
    await chrome.action.setBadgeText({ tabId, text: "" });
    return;
  }

  const { merchants } = await ensureMerchantsLoaded();
  const merchant = findMerchantByHostname(hostname, merchants);
  if (!merchant) {
    await chrome.action.setBadgeText({ tabId, text: "" });
    return;
  }

  const { activatedDomains = {} } = await chrome.storage.local.get("activatedDomains");
  const activatedAt = activatedDomains[merchant.domain] || 0;
  const isActivated = Date.now() - activatedAt < ACTIVATION_TTL_MS;

  if (isActivated) {
    await chrome.action.setBadgeText({ tabId, text: "✓" });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#10B981" });
  } else {
    await chrome.action.setBadgeText({ tabId, text: merchant.cashbackLabel ? "%" : "★" });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#0F172A" });
  }
}

async function getActivationAndDismissState(domain) {
  const { activatedDomains = {}, dismissedDomains = {} } = await chrome.storage.local.get([
    "activatedDomains",
    "dismissedDomains",
  ]);
  const activatedAt = activatedDomains[domain] || 0;
  const dismissedUntil = dismissedDomains[domain] || 0;
  const now = Date.now();
  return {
    isActivated: now - activatedAt < ACTIVATION_TTL_MS,
    activatedAt: now - activatedAt < ACTIVATION_TTL_MS ? activatedAt : null,
    isDismissed: dismissedUntil > now,
    dismissedUntil: dismissedUntil > now ? dismissedUntil : null,
  };
}

chrome.runtime.onInstalled.addListener(async () => {
  await ensureMerchantsLoaded();
  await chrome.alarms.create(REFRESH_ALARM, { periodInMinutes: 360 });
  await refreshMerchantsFromApi();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureMerchantsLoaded();
  await chrome.alarms.create(REFRESH_ALARM, { periodInMinutes: 360 });
  await refreshMerchantsFromApi();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === REFRESH_ALARM) {
    await refreshMerchantsFromApi();
  }
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await updateBadgeForTab(tabId, tab?.url);
  } catch {
    // Tab mohl být mezitím zavřen
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === "complete") {
    await updateBadgeForTab(tabId, changeInfo.url || tab?.url);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message?.type === "CHECK_HOSTNAME") {
        const { merchants } = await ensureMerchantsLoaded();
        const merchant = findMerchantByHostname(message.hostname, merchants);
        if (!merchant) {
          sendResponse({ ok: true, merchant: null });
          return;
        }
        const status = await getActivationAndDismissState(merchant.domain);
        sendResponse({ ok: true, merchant, ...status });
        return;
      }

      if (message?.type === "GET_POPUP_STATE") {
        const { merchants, merchantsUpdatedAt } = await ensureMerchantsLoaded();
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        let hostname = "";
        try {
          if (activeTab?.url) {
            const parsed = new URL(activeTab.url);
            if (parsed.protocol === "https:" || parsed.protocol === "http:") {
              hostname = normalizeHostname(parsed.hostname);
            }
          }
        } catch {
          hostname = "";
        }

        const currentMerchant =
          hostname && hostname !== "ziskly.cz" && !hostname.endsWith(".ziskly.cz")
            ? findMerchantByHostname(hostname, merchants)
            : null;

        const status = currentMerchant
          ? await getActivationAndDismissState(currentMerchant.domain)
          : { isActivated: false, activatedAt: null, isDismissed: false, dismissedUntil: null };

        sendResponse({
          ok: true,
          currentMerchant,
          ...status,
          merchantsCount: merchants.length,
          merchantsUpdatedAt,
          merchants,
        });
        return;
      }

      if (message?.type === "ACTIVATE_MERCHANT") {
        const domain = normalizeHostname(message.domain);
        const goUrl = String(message.url || "");
        if (domain) {
          const { activatedDomains = {}, dismissedDomains = {} } = await chrome.storage.local.get([
            "activatedDomains",
            "dismissedDomains",
          ]);
          activatedDomains[domain] = Date.now();
          delete dismissedDomains[domain];
          await chrome.storage.local.set({ activatedDomains, dismissedDomains });
        }

        if (goUrl.startsWith("https://ziskly.cz/")) {
          await chrome.tabs.create({ url: goUrl, active: true });
        }

        const targetTabId = sender?.tab?.id;
        if (targetTabId && sender?.tab?.url) {
          await updateBadgeForTab(targetTabId, sender.tab.url);
        } else {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab?.id && activeTab?.url) {
            await updateBadgeForTab(activeTab.id, activeTab.url);
          }
        }

        sendResponse({ ok: true });
        return;
      }

      if (message?.type === "DISMISS_DOMAIN") {
        const domain = normalizeHostname(message.domain);
        if (domain) {
          const { dismissedDomains = {} } = await chrome.storage.local.get("dismissedDomains");
          dismissedDomains[domain] = Date.now() + DISMISS_TTL_MS;
          await chrome.storage.local.set({ dismissedDomains });
        }
        sendResponse({ ok: true });
        return;
      }

      if (message?.type === "FORCE_REFRESH") {
        const refreshed = await refreshMerchantsFromApi();
        const fallback = refreshed || (await ensureMerchantsLoaded());
        sendResponse({
          ok: true,
          count: fallback.merchants.length,
          merchantsUpdatedAt: fallback.merchantsUpdatedAt,
          refreshed: Boolean(refreshed),
        });
        return;
      }

      sendResponse({ ok: false, error: "Unknown message type" });
    } catch (err) {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : "Internal error" });
    }
  })();

  return true;
});
