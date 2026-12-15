/**
 * Detekuje, zda URL patří do affiliate sítě eHUB.
 */
export function isEhubUrl(url: string, partnerNetwork?: string | null): boolean {
  if (partnerNetwork?.toLowerCase() === "ehub") return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "ehub.cz" ||
      host.endsWith(".ehub.cz") ||
      host === "ehb.cz" ||
      host.endsWith(".ehb.cz") ||
      host.includes("track.ehub")
    );
  } catch {
    return false;
  }
}

/**
 * Připojí oficiální eHUB SubID parametry data1 (uživatel) a data2 (clickId)
 * k partnerskému odkazu bez narušení a_aid, a_bid nebo desturl.
 */
export function appendEhubTracking(
  url: string,
  params: { userId?: string | null; clickId?: string | null }
): string {
  const data1 = params.userId?.trim();
  const data2 = params.clickId?.trim();
  if (!data1 && !data2) return url;

  try {
    const parsed = new URL(url);
    if (data1) parsed.searchParams.set("data1", data1);
    if (data2) parsed.searchParams.set("data2", data2);
    return parsed.toString();
  } catch {
    const parts: string[] = [];
    if (data1) parts.push(`data1=${encodeURIComponent(data1)}`);
    if (data2) parts.push(`data2=${encodeURIComponent(data2)}`);
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}${parts.join("&")}`;
  }
}

/**
 * Zpětně kompatibilní helper pro přidání identifikátoru uživatele k eHUB odkazu.
 */
export function appendSubId(
  url: string,
  subId: string | null | undefined,
  clickId?: string | null
): string {
  return appendEhubTracking(url, { userId: subId, clickId });
}

/**
 * Detekuje, zda URL patří do affiliate sítě CJ.com (Commission Junction).
 */
export function isCjUrl(url: string, partnerNetwork?: string | null): boolean {
  if (partnerNetwork?.toLowerCase() === "cj") return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "tkqlhce.com" ||
      host.endsWith(".tkqlhce.com") ||
      host === "jdoqocy.com" ||
      host.endsWith(".jdoqocy.com") ||
      host === "dpbolvw.net" ||
      host.endsWith(".dpbolvw.net") ||
      host === "anrdoezrs.net" ||
      host.endsWith(".anrdoezrs.net") ||
      host === "kqzyfj.com" ||
      host.endsWith(".kqzyfj.com") ||
      host === "cj.com" ||
      host.endsWith(".cj.com")
    );
  } catch {
    return false;
  }
}

/**
 * Připojí oficiální CJ.com Shopper ID parametr `sid` (max 64 znaků)
 * ve formátu `<userId>_<clickId>` (přihlášený uživatel s povoleným cashbackem)
 * nebo `<clickId>` (anonymní proklik / analytika).
 */
export function appendCjTracking(
  url: string,
  params: { userId?: string | null; clickId?: string | null }
): string {
  const uid = params.userId?.trim();
  const cid = params.clickId?.trim();
  const sidRaw = uid && cid ? `${uid}_${cid}` : uid || cid;
  if (!sidRaw) return url;
  const sid = sidRaw.slice(0, 64);

  try {
    const parsed = new URL(url);
    parsed.searchParams.set("sid", sid);
    return parsed.toString();
  } catch {
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}sid=${encodeURIComponent(sid)}`;
  }
}

/**
 * Detekuje, zda URL patří do affiliate sítě eSpolupráce.cz (HasOffers / TUNE).
 */
export function isEspolupraceUrl(
  url: string,
  partnerNetwork?: string | null
): boolean {
  if (partnerNetwork?.toLowerCase() === "espoluprace") return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "go2cloud.org" ||
      host.endsWith(".go2cloud.org") ||
      host === "espoluprace.cz" ||
      host.endsWith(".espoluprace.cz")
    );
  } catch {
    return false;
  }
}

/**
 * Připojí oficiální eSpolupráce.cz (HasOffers/TUNE) SubID parametry
 * `aff_sub` (uživatel pro cashback) a `aff_click_id` (clickId pro analytiku a reklamace).
 */
export function appendEspolupraceTracking(
  url: string,
  params: { userId?: string | null; clickId?: string | null }
): string {
  const affSub = params.userId?.trim();
  const affClickId = params.clickId?.trim();
  if (!affSub && !affClickId) return url;

  try {
    const parsed = new URL(url);
    if (affSub) parsed.searchParams.set("aff_sub", affSub);
    if (affClickId) parsed.searchParams.set("aff_click_id", affClickId);
    return parsed.toString();
  } catch {
    const parts: string[] = [];
    if (affSub) parts.push(`aff_sub=${encodeURIComponent(affSub)}`);
    if (affClickId) parts.push(`aff_click_id=${encodeURIComponent(affClickId)}`);
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}${parts.join("&")}`;
  }
}

/**
 * Detekuje, zda URL patří do affiliate sítě Dognet 2.0.
 */
export function isDognetUrl(
  url: string,
  partnerNetwork?: string | null
): boolean {
  if (partnerNetwork?.toLowerCase() === "dognet") return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "go.dognet.com" ||
      host.endsWith(".dognet.com") ||
      host === "dognet.cz" ||
      host.endsWith(".dognet.cz")
    );
  } catch {
    return false;
  }
}

/**
 * Připojí oficiální Dognet 2.0 SubID parametry `d1` (uživatel pro cashback)
 * a `d2` (clickId pro analytiku a reklamace) k odkazu go.dognet.com.
 */
export function appendDognetTracking(
  url: string,
  params: { userId?: string | null; clickId?: string | null }
): string {
  const d1 = params.userId?.trim();
  const d2 = params.clickId?.trim();
  if (!d1 && !d2) return url;

  try {
    const parsed = new URL(url);
    if (d1) parsed.searchParams.set("d1", d1);
    if (d2) parsed.searchParams.set("d2", d2);
    return parsed.toString();
  } catch {
    const parts: string[] = [];
    if (d1) parts.push(`d1=${encodeURIComponent(d1)}`);
    if (d2) parts.push(`d2=${encodeURIComponent(d2)}`);
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}${parts.join("&")}`;
  }
}

/**
 * Detekuje, zda URL patří do affiliate sítě AffiliatePort.eu (Scaleo).
 */
export function isAffiliatePortUrl(
  url: string,
  partnerNetwork?: string | null
): boolean {
  if (partnerNetwork?.toLowerCase() === "affiliateport") return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "tracking.affiliateport.eu" ||
      host.endsWith(".affiliateport.eu") ||
      host === "affiliateport.eu"
    );
  } catch {
    return false;
  }
}

/**
 * Připojí oficiální Scaleo / AffiliatePort.eu SubID parametry:
 * `sub_id1` (uživatel pro cashback), `sub_id2` a `aff_click_id` (clickId pro analytiku, S2S postbacky a reklamace).
 */
export function appendAffiliatePortTracking(
  url: string,
  params: { userId?: string | null; clickId?: string | null }
): string {
  const sub1 = params.userId?.trim();
  const cid = params.clickId?.trim();
  if (!sub1 && !cid) return url;

  try {
    const parsed = new URL(url);
    if (sub1) parsed.searchParams.set("sub_id1", sub1);
    if (cid) {
      parsed.searchParams.set("sub_id2", cid);
      parsed.searchParams.set("aff_click_id", cid);
    }
    return parsed.toString();
  } catch {
    const parts: string[] = [];
    if (sub1) parts.push(`sub_id1=${encodeURIComponent(sub1)}`);
    if (cid) {
      parts.push(`sub_id2=${encodeURIComponent(cid)}`);
      parts.push(`aff_click_id=${encodeURIComponent(cid)}`);
    }
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}${parts.join("&")}`;
  }
}

/**
 * Detekuje, zda URL patří do affiliate sítě Affial.com (Post Affiliate Pro).
 */
export function isAffialUrl(
  url: string,
  partnerNetwork?: string | null
): boolean {
  if (partnerNetwork?.toLowerCase() === "affial") return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return host === "login.affial.com" || host.endsWith(".affial.com") || host === "affial.com";
  } catch {
    return false;
  }
}

/**
 * Připojí oficiální Affial.com (Post Affiliate Pro) SubID parametry
 * `data1` (uživatel pro cashback) a `data2` (clickId pro analytiku a reklamace).
 */
export function appendAffialTracking(
  url: string,
  params: { userId?: string | null; clickId?: string | null }
): string {
  const data1 = params.userId?.trim();
  const data2 = params.clickId?.trim();
  if (!data1 && !data2) return url;

  try {
    const parsed = new URL(url);
    if (data1) parsed.searchParams.set("data1", data1);
    if (data2) parsed.searchParams.set("data2", data2);
    return parsed.toString();
  } catch {
    const parts: string[] = [];
    if (data1) parts.push(`data1=${encodeURIComponent(data1)}`);
    if (data2) parts.push(`data2=${encodeURIComponent(data2)}`);
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}${parts.join("&")}`;
  }
}

/**
 * Sestaví interní přesměrovací odkaz /go/[trackingSlug].
 */
export function getOutboundLink(trackingSlug: string): string {
  return `/go/${trackingSlug}`;
}
