(async () => {
  const HOST_ID = "ziskly-assistant-root";
  const hostname = window.location.hostname;
  if (!hostname || hostname === "ziskly.cz" || hostname.endsWith(".ziskly.cz")) {
    return;
  }

  let response;
  try {
    response = await chrome.runtime.sendMessage({
      type: "CHECK_HOSTNAME",
      hostname,
    });
  } catch {
    return;
  }

  const merchant = response?.merchant;
  if (!merchant) return;
  if (response.isDismissed && !response.isActivated) return;

  const existing = document.getElementById(HOST_ID);
  if (existing) existing.remove();

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("popover", "manual");
  host.style.cssText =
    "position:fixed;inset:auto;top:16px;right:16px;bottom:auto;left:auto;margin:0;padding:0;border:0;background:transparent;overflow:visible;width:auto;height:auto;max-width:none;max-height:none;z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;";
  const shadow = host.attachShadow({ mode: "open" });

  let cornerCheckTimer = null;
  let domObserver = null;

  const stopVisibilityWatchers = () => {
    if (cornerCheckTimer) {
      clearTimeout(cornerCheckTimer);
      cornerCheckTimer = null;
    }
    if (domObserver) {
      domObserver.disconnect();
      domObserver = null;
    }
  };

  const promoteToTopLayer = () => {
    if (!host.isConnected || typeof host.showPopover !== "function") return;
    try {
      const rect = host.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const cx = Math.min(window.innerWidth - 4, Math.max(4, rect.left + rect.width / 2));
        const cy = Math.min(window.innerHeight - 4, Math.max(4, rect.top + rect.height / 2));
        const topEl = document.elementFromPoint(cx, cy);
        if (topEl && topEl !== host && !host.contains(topEl)) {
          if (host.matches(":popover-open")) {
            host.hidePopover();
          }
          host.showPopover();
          return;
        }
      }
      if (!host.matches(":popover-open")) {
        host.showPopover();
      }
    } catch {
      // Fallback na z-index: 2147483647
    }
  };

  const avoidCornerCollision = () => {
    if (!host.isConnected) return;
    try {
      const probePoints = [
        [Math.max(16, window.innerWidth - 70), 64],
        [Math.max(16, window.innerWidth - 160), 96],
        [Math.max(16, window.innerWidth - 220), 48],
      ];
      let blockerRect = null;

      for (const [probeX, probeY] of probePoints) {
        const stacked = document.elementsFromPoint(probeX, probeY);
        for (const el of stacked) {
          if (
            !el ||
            el === host ||
            host.contains(el) ||
            el === document.documentElement ||
            el === document.body
          ) {
            continue;
          }
          const style = window.getComputedStyle(el);
          if (style.position !== "fixed" && style.position !== "sticky") continue;
          const rect = el.getBoundingClientRect();
          if (
            rect.width >= 150 &&
            rect.width <= 480 &&
            rect.height >= 90 &&
            rect.top >= -20 &&
            rect.top <= 180 &&
            rect.right >= window.innerWidth - 120
          ) {
            blockerRect = rect;
            break;
          }
        }
        if (blockerRect) break;
      }

      if (blockerRect && window.innerWidth >= 760) {
        const nextRight = Math.min(480, Math.round(window.innerWidth - blockerRect.left + 14));
        host.style.top = "16px";
        host.style.right = `${Math.max(16, nextRight)}px`;
      } else if (blockerRect) {
        const nextTop = Math.min(380, Math.round(blockerRect.bottom + 12));
        host.style.top = `${Math.max(16, nextTop)}px`;
        host.style.right = "16px";
      } else {
        host.style.top = "16px";
        host.style.right = "16px";
      }
    } catch {
      // Ponechá výchozí pozici v pravém horním rohu
    }
    promoteToTopLayer();
  };

  const scheduleVisibilitySync = () => {
    if (cornerCheckTimer) clearTimeout(cornerCheckTimer);
    cornerCheckTimer = setTimeout(() => {
      requestAnimationFrame(avoidCornerCollision);
    }, 80);
  };

  const buildUrl = (path) => {
    const clean = path.startsWith("/") ? path : `/${path}`;
    const sep = clean.includes("?") ? "&" : "?";
    return `https://ziskly.cz${clean}${sep}utm_source=extension&utm_medium=chrome&utm_campaign=floating_bar`;
  };

  const escapeHtml = (str) =>
    String(str || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

  const renderCollapsedPill = () => {
    shadow.innerHTML = `
      <style>
        .pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #0F172A;
          color: #FFFFFF;
          border: 1px solid rgba(16, 185, 129, 0.45);
          border-radius: 999px;
          padding: 8px 14px;
          font-size: 13px;
          font-weight: 700;
          box-shadow: 0 12px 30px rgba(15, 23, 42, 0.25);
          cursor: pointer;
        }
        .dot {
          width: 8px;
          height: 8px;
          border-radius: 999px;
          background: #10B981;
          display: inline-block;
        }
        .close {
          background: none;
          border: none;
          color: #94A3B8;
          cursor: pointer;
          font-size: 15px;
          line-height: 1;
          padding: 0 0 0 4px;
        }
        .close:hover { color: #FFFFFF; }
      </style>
      <div class="pill" role="region" aria-label="ZISKLY Asistent stav">
        <span class="dot" aria-hidden="true"></span>
        <span>${escapeHtml(merchant.cashbackLabel || "ZISKLY")} aktivní</span>
        <button type="button" class="close" id="z-pill-hide" aria-label="Skrýt odznak">×</button>
      </div>
    `;
    const pill = shadow.querySelector(".pill");
    const closeBtn = shadow.getElementById("z-pill-hide");
    pill?.addEventListener("click", (e) => {
      if (e.target === closeBtn) return;
      renderFullCard(true);
    });
    closeBtn?.addEventListener("click", () => {
      stopVisibilityWatchers();
      host.remove();
    });
  };

  const renderFullCard = (alreadyActivated) => {
    const badgeText = merchant.cashbackLabel || merchant.bonus || "Ověřené akce";
    const dealsHtml = Array.isArray(merchant.topDeals) && merchant.topDeals.length > 0
      ? merchant.topDeals
          .slice(0, 3)
          .map(
            (d) => `
          <a class="deal-row" href="${escapeHtml(buildUrl(d.revealUrl))}" data-reveal="${escapeHtml(buildUrl(d.revealUrl))}">
            <span class="deal-title">${escapeHtml(d.title)}</span>
            <span class="deal-action">${d.code ? escapeHtml(d.code) : "Otevřít →"}</span>
          </a>
        `
          )
          .join("")
      : "";

    shadow.innerHTML = `
      <style>
        * { box-sizing: border-box; }
        .card {
          width: 320px;
          max-width: calc(100vw - 32px);
          background: #FFFFFF;
          color: #0F172A;
          border-radius: 16px;
          border: 1px solid #E2E8F0;
          box-shadow: 0 20px 45px rgba(15, 23, 42, 0.22);
          overflow: hidden;
          font-size: 13px;
          line-height: 1.45;
        }
        .head {
          background: #0F172A;
          color: #FFFFFF;
          padding: 12px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 8px;
          font-weight: 800;
          font-size: 13px;
          letter-spacing: 0.02em;
        }
        .logo {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 6px;
          background: #10B981;
          color: #0F172A;
          font-weight: 900;
          font-size: 14px;
        }
        .close {
          background: none;
          border: none;
          color: #94A3B8;
          cursor: pointer;
          font-size: 18px;
          line-height: 1;
          padding: 2px 4px;
        }
        .close:hover { color: #FFFFFF; }
        .body { padding: 14px; }
        .store-name {
          font-size: 15px;
          font-weight: 800;
          color: #0F172A;
          margin: 0 0 4px;
        }
        .reward-pill {
          display: inline-block;
          background: #ECFDF5;
          color: #047857;
          border: 1px solid #A7F3D0;
          border-radius: 8px;
          padding: 4px 10px;
          font-weight: 800;
          font-size: 13px;
          margin-bottom: 10px;
        }
        .meta {
          font-size: 11px;
          color: #64748B;
          margin: 0 0 12px;
        }
        .btn-primary {
          display: block;
          width: 100%;
          text-align: center;
          background: #10B981;
          color: #0F172A;
          font-weight: 800;
          font-size: 13px;
          border: none;
          border-radius: 10px;
          padding: 11px 14px;
          cursor: pointer;
          text-decoration: none;
          transition: background 0.15s ease;
        }
        .btn-primary:hover { background: #34D399; }
        .deals {
          margin-top: 12px;
          padding-top: 10px;
          border-top: 1px solid #F1F5F9;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .deals-label {
          font-size: 11px;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .deal-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 6px 8px;
          border-radius: 8px;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          text-decoration: none;
          color: #0F172A;
          font-size: 12px;
        }
        .deal-row:hover {
          border-color: #10B981;
          background: #ECFDF5;
        }
        .deal-title {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-weight: 600;
        }
        .deal-action {
          flex-shrink: 0;
          white-space: nowrap;
          font-weight: 800;
          color: #047857;
          font-size: 11px;
        }
        .foot {
          margin-top: 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 11px;
          color: #64748B;
        }
        .foot a {
          color: #0F172A;
          font-weight: 600;
          text-decoration: none;
        }
        .foot a:hover { text-decoration: underline; }
      </style>
      <div class="card" role="dialog" aria-label="ZISKLY Asistent nabídka">
        <div class="head">
          <div class="brand">
            <span class="logo" aria-hidden="true">Z</span>
            <span>ZISKLY Asistent</span>
          </div>
          <button type="button" class="close" id="z-close" aria-label="Zavřít upozornění">×</button>
        </div>
        <div class="body">
          <p class="store-name">${escapeHtml(merchant.name)}</p>
          <span class="reward-pill">${escapeHtml(badgeText)}</span>
          <p class="meta">
            ${alreadyActivated ? "✓ Aktivováno v této relaci" : "Klikněte pro zápis měřicí cookie"}
            ${merchant.cookieDuration ? ` · Cookie ${escapeHtml(merchant.cookieDuration)}` : ""}
            ${merchant.codeCount > 0 ? ` · ${merchant.codeCount} ověřené kódy` : ""}
          </p>
          <button type="button" class="btn-primary" id="z-activate">
            ${alreadyActivated ? "Znovu aktivovat cashback →" : "Aktivovat cashback & přejít →"}
          </button>
          ${
            dealsHtml
              ? `<div class="deals"><div class="deals-label">Aktuální akce</div>${dealsHtml}</div>`
              : ""
          }
          <div class="foot">
            <a href="https://ziskly.cz/nabidky/${escapeHtml(merchant.slug)}#cashback-podminky" target="_blank" rel="noopener">Výluky a podmínky →</a>
            <a href="https://ziskly.cz/prihlaseni" target="_blank" rel="noopener">Můj účet</a>
          </div>
        </div>
      </div>
    `;

    shadow.getElementById("z-close")?.addEventListener("click", async () => {
      stopVisibilityWatchers();
      await chrome.runtime.sendMessage({
        type: "DISMISS_DOMAIN",
        domain: merchant.domain,
      });
      host.remove();
    });

    shadow.getElementById("z-activate")?.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({
        type: "ACTIVATE_MERCHANT",
        domain: merchant.domain,
        url: buildUrl(`/go/${merchant.trackingSlug}`),
      });
      renderCollapsedPill();
    });

    const dealLinks = shadow.querySelectorAll(".deal-row");
    for (const link of dealLinks) {
      link.addEventListener("click", async (e) => {
        e.preventDefault();
        const revealUrl = link.getAttribute("data-reveal");
        await chrome.runtime.sendMessage({
          type: "ACTIVATE_MERCHANT",
          domain: merchant.domain,
          url: revealUrl || buildUrl(`/go/${merchant.trackingSlug}`),
        });
        renderCollapsedPill();
      });
    }
  };

  requestAnimationFrame(() => {
    if (!document.body) return;
    document.body.appendChild(host);
    if (response.isActivated) {
      renderCollapsedPill();
    } else {
      renderFullCard(false);
    }
    avoidCornerCollision();
    setTimeout(() => requestAnimationFrame(avoidCornerCollision), 350);
    setTimeout(() => requestAnimationFrame(avoidCornerCollision), 1100);
    setTimeout(() => requestAnimationFrame(avoidCornerCollision), 2600);

    if (typeof MutationObserver !== "undefined") {
      domObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE && node !== host) {
              scheduleVisibilitySync();
              return;
            }
          }
        }
      });
      domObserver.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(() => {
        if (domObserver) {
          domObserver.disconnect();
          domObserver = null;
        }
      }, 12000);
    }
  });
})();
