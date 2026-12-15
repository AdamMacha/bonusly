function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildGoUrl(trackingSlug) {
  return `https://ziskly.cz/go/${encodeURIComponent(trackingSlug)}?utm_source=extension&utm_medium=chrome&utm_campaign=popup`;
}

function renderCurrentMerchant(merchant, isActivated) {
  const section = document.getElementById("current-store-section");
  if (!section) return;

  if (!merchant) {
    section.classList.add("hidden");
    section.innerHTML = "";
    return;
  }

  const chip = merchant.cashbackLabel || merchant.bonus || "Ověřený partner";
  section.classList.remove("hidden");
  section.innerHTML = `
    <div class="store-top">
      <div>
        <h2 class="store-title">${escapeHtml(merchant.name)}</h2>
        <p class="store-cat">
          ${escapeHtml(merchant.category)}
          ${merchant.cookieDuration ? ` · Cookie ${escapeHtml(merchant.cookieDuration)}` : ""}
        </p>
      </div>
      <span class="reward-chip">${escapeHtml(chip)}</span>
    </div>
    <button type="button" id="popup-activate-btn" class="btn-activate">
      ${isActivated ? "✓ Aktivní — znovu potvrdit odkaz →" : "Aktivovat cashback & přejít →"}
    </button>
    <div class="store-links">
      <a href="https://ziskly.cz/nabidky/${escapeHtml(merchant.slug)}#cashback-podminky" target="_blank" rel="noopener">
        Výluky a sazby (${merchant.promoCount} akcí) →
      </a>
      <a href="https://ziskly.cz/prihlaseni" target="_blank" rel="noopener">Přihlásit se</a>
    </div>
  `;

  document.getElementById("popup-activate-btn")?.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({
      type: "ACTIVATE_MERCHANT",
      domain: merchant.domain,
      url: buildGoUrl(merchant.trackingSlug),
    });
    renderCurrentMerchant(merchant, true);
  });
}

function renderMerchantList(merchants, query) {
  const listEl = document.getElementById("merchant-list");
  if (!listEl) return;

  const q = String(query || "").trim().toLowerCase();
  const filtered = q
    ? merchants.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.domain.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      )
    : merchants.slice(0, 12);

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state">Žádný obchod pro „${escapeHtml(query)}“ nebyl nalezen.</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .slice(0, 20)
    .map(
      (m) => `
      <button type="button" class="merchant-item" data-slug="${escapeHtml(m.slug)}" data-domain="${escapeHtml(m.domain)}" data-tracking="${escapeHtml(m.trackingSlug)}">
        <div>
          <div class="m-name">${escapeHtml(m.name)}</div>
          <div class="m-sub">${escapeHtml(m.domain)}${m.codeCount > 0 ? ` · ${m.codeCount} kódů` : ""}</div>
        </div>
        <span class="m-rate">${escapeHtml(m.cashbackLabel || m.bonus || "Detail →")}</span>
      </button>
    `
    )
    .join("");

  const buttons = listEl.querySelectorAll(".merchant-item");
  for (const btn of buttons) {
    btn.addEventListener("click", async () => {
      const slug = btn.getAttribute("data-slug");
      const domain = btn.getAttribute("data-domain");
      const tracking = btn.getAttribute("data-tracking");
      await chrome.runtime.sendMessage({
        type: "ACTIVATE_MERCHANT",
        domain,
        url: tracking ? buildGoUrl(tracking) : `https://ziskly.cz/nabidky/${slug}`,
      });
    });
  }
}

async function initPopup() {
  const syncEl = document.getElementById("sync-status");
  const searchEl = document.getElementById("merchant-search");
  const refreshBtn = document.getElementById("refresh-btn");

  const state = await chrome.runtime.sendMessage({ type: "GET_POPUP_STATE" });
  const merchants = Array.isArray(state?.merchants) ? state.merchants : [];

  if (syncEl) {
    syncEl.textContent = `${merchants.length} českých partnerů`;
  }

  renderCurrentMerchant(state?.currentMerchant || null, Boolean(state?.isActivated));
  renderMerchantList(merchants, "");

  searchEl?.addEventListener("input", () => {
    renderMerchantList(merchants, searchEl.value);
  });

  refreshBtn?.addEventListener("click", async () => {
    if (syncEl) syncEl.textContent = "Aktualizuji seznam…";
    const refreshed = await chrome.runtime.sendMessage({ type: "FORCE_REFRESH" });
    const nextState = await chrome.runtime.sendMessage({ type: "GET_POPUP_STATE" });
    const nextMerchants = Array.isArray(nextState?.merchants) ? nextState.merchants : merchants;
    if (syncEl) {
      syncEl.textContent = refreshed?.refreshed
        ? `Aktualizováno (${nextMerchants.length} partnerů)`
        : `Offline režim (${nextMerchants.length} partnerů)`;
    }
    renderCurrentMerchant(nextState?.currentMerchant || null, Boolean(nextState?.isActivated));
    renderMerchantList(nextMerchants, searchEl?.value || "");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initPopup();
});
