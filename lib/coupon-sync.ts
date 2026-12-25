import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { sanitizeCodeFromCopy } from "@/lib/promo-display";
import { areCouponsAllowedForOffer } from "@/lib/offer-seo";
import {
  fetchDognetAdChannels,
  fetchActiveDognetCoupons,
} from "@/lib/dognet-api";
import { fetchActiveAffiliatePortCoupons } from "@/lib/affiliateport-api";

const EHUB_API_BASE = "https://api.ehub.cz/v3";
const DEFAULT_EHUB_PUBLISHER_ID = "2eb84bd5";
const DEFAULT_CJ_WEBSITE_ID = "101942549";

export interface NetworkCouponSyncStats {
  configured: boolean;
  success: boolean;
  skipped?: boolean;
  fetchedCount: number;
  matchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  touchedOfferSlugs?: string[];
  error?: string;
}

export interface CouponSyncResult {
  success: boolean;
  ehub: NetworkCouponSyncStats;
  cj: NetworkCouponSyncStats;
  dognet: NetworkCouponSyncStats;
  affiliateport: NetworkCouponSyncStats;
  touchedOfferSlugs: string[];
  totalActiveCodes: number;
  totalActivePromos: number;
  message: string;
}

interface RawEhubVoucher {
  id?: number | string;
  campaignId?: string | null;
  campaignName?: string | null;
  code?: string | null;
  type?: string | null;
  rules?: string | null;
  url?: string | null;
  destinationUrl?: string | null;
  validFrom?: string | null;
  validTill?: string | null;
  isValid?: boolean;
}

interface ParsedCjLink {
  linkId: string;
  advertiserId: string;
  advertiserName: string;
  linkName: string;
  description: string;
  couponCode: string | null;
  clickUrl: string;
  destination: string;
  promotionStartDate: string | null;
  promotionEndDate: string | null;
  language: string;
}

interface OfferCandidate {
  id: string;
  slug: string;
  name: string;
  ehubCampaignId: string | null;
  affiliateUrl: string | null;
  referralUrl: string;
  partnerNetwork: string | null;
}

function stripDiacritics(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeBrandKey(input: string): string {
  return stripDiacritics(input)
    .toLowerCase()
    .replace(/\b(cz|sk|com|eu|net|org|czech republic|cesko|affiliate|program|eshop|e-shop|shop|official)\b/g, " ")
    .replace(/\.(cz|sk|com|eu|net|org)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function extractRootDomain(urlStr?: string | null): string | null {
  if (!urlStr) return null;
  try {
    const u = new URL(urlStr.startsWith("http") ? urlStr : `https://${urlStr}`);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    // Ignorovat domény samotných affiliate sítí
    if (
      host.includes("ehub.") ||
      host.includes("anrdoezrs.") ||
      host.includes("dpbolvw.") ||
      host.includes("jdoqocy.") ||
      host.includes("kqzyfj.") ||
      host.includes("tkqlhce.") ||
      host.includes("cj.com") ||
      host.includes("espoluprace.") ||
      host.includes("track.") ||
      host.includes("go.")
    ) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

function isSlovakOnlyVoucher(voucher: RawEhubVoucher): boolean {
  const dest = (voucher.destinationUrl || "").toLowerCase();
  const name = (voucher.campaignName || "").toLowerCase();
  const rules = (voucher.rules || "").toLowerCase();

  // Pokud je cílová URL výhradně .sk (a neobsahuje .cz)
  if (dest.includes(".sk/") || dest.endsWith(".sk")) {
    if (!dest.includes(".cz")) return true;
  }

  // Pokud název kampaně jasně končí na " sk" (bez "cz")
  if (/\bsk\b/.test(name) && !/\bcz\b/.test(name) && !name.includes(".cz")) {
    return true;
  }

  // Pokud pravidla zmiňují jen .sk doménu (např. "platí na Kryteo.sk") a nezmiňují .cz
  if (/\.[a-z0-9-]+\.sk\b|\b[a-z0-9-]+\.sk\b/.test(rules) && !/\.cz\b/.test(rules)) {
    return true;
  }

  return false;
}

function parseEndDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;

  // Formát YYYY-MM-DD (eHUB i CJ)
  const ymd = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    const dt = new Date(`${ymd[1]}-${ymd[2]}-${ymd[3]}T23:59:59.000Z`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function extractBadge(text: string, hasCode: boolean): string {
  const interestMatch = text.match(
    /(?:úrok\w*\s*(?:až\s*)?|sazb\w*\s*(?:až\s*)?)(\d{1,2}(?:[,.]\d{1,2})?)\s*%/i
  );
  if (interestMatch || /\bp\.?\s*a\.?\b/i.test(text)) {
    const rateMatch = interestMatch || text.match(/(\d{1,2}(?:[,.]\d{1,2})?)\s*%/i);
    if (rateMatch) {
      return `Úrok ${rateMatch[1].replace(".", ",")} % p.a.`;
    }
  }
  const pctMatch = text.match(/(až\s*)?(\d{1,2}(?:[,.]\d{1,2})?)\s*%/i);
  if (pctMatch) {
    const prefix = pctMatch[1] ? "Až -" : "Sleva ";
    return `${prefix}${pctMatch[2].replace(".", ",")} %`;
  }

  const czkMatch = text.match(/(\d{1,3}(?:[\s\u00a0.]?\d{3})*)\s*(?:Kč|CZK)/i);
  if (czkMatch) {
    const amount = czkMatch[1].replace(/[\s\u00a0.]+/g, " ").trim();
    return `Sleva ${amount} Kč`;
  }

  if (/doprava\s+zdarma|free\s+shipping/i.test(text)) {
    return "Doprava zdarma";
  }

  if (/1\s*\+\s*1|2\s*\+\s*1|3\s*\+\s*1/i.test(text)) {
    const combo = text.match(/(1\s*\+\s*1|2\s*\+\s*1|3\s*\+\s*1)/i);
    if (combo) return `Akce ${combo[1].replace(/\s+/g, "")}`;
  }

  if (/dárek\s+zdarma|zdarma/i.test(text)) {
    return "Výhodná akce";
  }

  return hasCode ? "Slevový kód" : "Akce";
}

function cleanText(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/\r?\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function buildTitleAndDescription(
  rawTitle: string,
  rawDesc: string,
  brandName: string,
  code: string | null
): { title: string; description: string | null } {
  const t = sanitizeCodeFromCopy(cleanText(rawTitle), code);
  const d = sanitizeCodeFromCopy(cleanText(rawDesc), code);

  let title =
    t ||
    d ||
    (code ? `Ověřený slevový kód pro ${brandName}` : `Aktuální akce na ${brandName}`);
  let description: string | null = d && d !== title ? d : null;

  if (title.length > 135) {
    description = description ? `${title} ${description}` : title;
    title = `${title.slice(0, 132).replace(/\s+\S*$/, "")}…`;
  }

  return { title, description };
}

function buildOfferMatcher(offers: OfferCandidate[]) {
  const byCampaignId = new Map<string, OfferCandidate>();
  const byExactSlug = new Map<string, OfferCandidate>();
  const byNormalizedKey = new Map<string, OfferCandidate>();
  const byDomain = new Map<string, OfferCandidate>();

  for (const offer of offers) {
    if (offer.ehubCampaignId) {
      byCampaignId.set(offer.ehubCampaignId.trim().toLowerCase(), offer);
    }
    byExactSlug.set(offer.slug.toLowerCase(), offer);

    const nameKey = normalizeBrandKey(offer.name);
    if (nameKey && !byNormalizedKey.has(nameKey)) {
      byNormalizedKey.set(nameKey, offer);
    }
    const slugKey = normalizeBrandKey(offer.slug);
    if (slugKey && !byNormalizedKey.has(slugKey)) {
      byNormalizedKey.set(slugKey, offer);
    }

    for (const urlCandidate of [offer.referralUrl, offer.affiliateUrl]) {
      const host = extractRootDomain(urlCandidate);
      if (host) {
        byDomain.set(host, offer);
        const hostBase = host.replace(/\.(cz|sk|com|eu|net|org)$/, "").replace(/[^a-z0-9]/g, "");
        if (hostBase.length >= 4 && !byNormalizedKey.has(hostBase)) {
          byNormalizedKey.set(hostBase, offer);
        }
      }
    }
  }

  return function matchOffer(params: {
    campaignId?: string | null;
    brandName?: string | null;
    destinationUrl?: string | null;
  }): OfferCandidate | null {
    if (params.campaignId) {
      const hit = byCampaignId.get(params.campaignId.trim().toLowerCase());
      if (hit) return hit;
    }

    if (params.destinationUrl) {
      const host = extractRootDomain(params.destinationUrl);
      if (host) {
        const hit = byDomain.get(host);
        if (hit) return hit;
        const czHost = host.replace(/\.sk$/, ".cz");
        const czHit = byDomain.get(czHost);
        if (czHit) return czHit;
      }
    }

    if (params.brandName) {
      const normalized = normalizeBrandKey(params.brandName);
      if (normalized) {
        const exact = byNormalizedKey.get(normalized);
        if (exact) return exact;
      }
      // Zkusit první část před lomítkem (např. "Kryteo.cz/.sk")
      const firstPart = params.brandName.split(/[\/|–—-]/)[0]?.trim();
      if (firstPart) {
        const key = normalizeBrandKey(firstPart);
        if (key) {
          const hit = byNormalizedKey.get(key);
          if (hit) return hit;
        }
      }
    }

    return null;
  };
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function extractXmlTag(block: string, tag: string): string {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = block.match(regex);
  return match ? decodeXml(match[1]) : "";
}

function parseCjLinksXml(xml: string): { totalMatched: number; links: ParsedCjLink[] } {
  const totalMatch = xml.match(/total-matched="(\d+)"/i);
  const totalMatched = totalMatch ? parseInt(totalMatch[1], 10) : 0;

  const linkBlocks = [...xml.matchAll(/<link>([\s\S]*?)<\/link>/gi)];
  const links: ParsedCjLink[] = [];

  for (const match of linkBlocks) {
    const block = match[1];
    const linkId = extractXmlTag(block, "link-id");
    const advertiserId = extractXmlTag(block, "advertiser-id");
    const advertiserName = extractXmlTag(block, "advertiser-name");
    const linkName = extractXmlTag(block, "link-name");
    const description = extractXmlTag(block, "description");
    const couponCodeRaw = extractXmlTag(block, "coupon-code");
    const clickUrl = extractXmlTag(block, "clickUrl");
    const destination = extractXmlTag(block, "destination");
    const promotionStartDate = extractXmlTag(block, "promotion-start-date") || null;
    const promotionEndDate = extractXmlTag(block, "promotion-end-date") || null;
    const language = extractXmlTag(block, "language");

    if (!linkId || !clickUrl) continue;

    links.push({
      linkId,
      advertiserId,
      advertiserName,
      linkName,
      description,
      couponCode: couponCodeRaw ? couponCodeRaw.trim() : null,
      clickUrl,
      destination,
      promotionStartDate,
      promotionEndDate,
      language,
    });
  }

  return { totalMatched, links };
}

/**
 * Stáhne všechny aktuálně platné kupóny a promo akce z eHUB API v3
 * (`GET /v3/publishers/{id}/vouchers?isValid=1`) a idempotentně je propíše do `OfferPromo`.
 */
export async function syncEhubCoupons(
  offers: OfferCandidate[]
): Promise<NetworkCouponSyncStats> {
  const apiKey = process.env.EHUB_API_KEY?.trim();
  const publisherId = (process.env.EHUB_PUBLISHER_ID || DEFAULT_EHUB_PUBLISHER_ID).trim();

  if (!apiKey) {
    return {
      configured: false,
      success: true,
      fetchedCount: 0,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      error: "EHUB_API_KEY není nastaven",
    };
  }

  const matchOffer = buildOfferMatcher(offers);
  const now = new Date();
  const vouchers: RawEhubVoucher[] = [];

  try {
    for (let page = 1; page <= 10; page++) {
      const url = `${EHUB_API_BASE}/publishers/${encodeURIComponent(
        publisherId
      )}/vouchers?apiKey=${encodeURIComponent(apiKey)}&isValid=1&perPage=100&page=${page}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`eHUB Vouchers API HTTP ${res.status}`);
      }
      const data = (await res.json()) as { vouchers?: RawEhubVoucher[] };
      const batch = Array.isArray(data.vouchers) ? data.vouchers : [];
      vouchers.push(...batch);
      if (batch.length < 100) break;
    }
  } catch (err) {
    return {
      configured: true,
      success: false,
      fetchedCount: vouchers.length,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      error: err instanceof Error ? err.message : "Chyba komunikace s eHUB Vouchers API",
    };
  }

  const existingPromos = await prisma.offerPromo.findMany({
    select: {
      id: true,
      offerId: true,
      trackingSlug: true,
      code: true,
      title: true,
      description: true,
      badge: true,
      validUntil: true,
      affiliateUrl: true,
      active: true,
    },
  });

  const byTrackingSlug = new Map(existingPromos.map((p) => [p.trackingSlug, p]));
  const byOfferCode = new Map<string, (typeof existingPromos)[number]>();
  const byOfferTitle = new Map<string, (typeof existingPromos)[number]>();

  for (const p of existingPromos) {
    if (p.code) {
      byOfferCode.set(`${p.offerId}::${p.code.trim().toUpperCase()}`, p);
    }
    byOfferTitle.set(`${p.offerId}::${p.title.trim().toLowerCase()}`, p);
  }

  let matchedCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const touchedOfferSlugs = new Set<string>();

  for (const v of vouchers) {
    if (!v.id || v.isValid === false) {
      skippedCount++;
      continue;
    }
    if (isSlovakOnlyVoucher(v)) {
      skippedCount++;
      continue;
    }

    const validUntil = parseEndDate(v.validTill);
    if (validUntil && validUntil < now) {
      skippedCount++;
      continue;
    }

    const offer = matchOffer({
      campaignId: v.campaignId,
      brandName: v.campaignName,
      destinationUrl: v.destinationUrl,
    });
    if (!offer) {
      skippedCount++;
      continue;
    }

    matchedCount++;

    const code = v.code?.trim() ? v.code.trim() : null;
    const trackingSlug = `ehub-v-${v.id}`;
    const affiliateUrl = v.url?.trim() || offer.affiliateUrl || offer.referralUrl;
    const rawRules = cleanText(v.rules);
    const { title, description } = buildTitleAndDescription(rawRules, "", offer.name, code);
    const badge = extractBadge(`${title} ${description || ""}`, Boolean(code));

    const existingBySlug = byTrackingSlug.get(trackingSlug);
    if (existingBySlug) {
      const sameValid =
        (existingBySlug.validUntil?.getTime() ?? null) === (validUntil?.getTime() ?? null);
      if (
        existingBySlug.active &&
        existingBySlug.title === title &&
        (existingBySlug.description ?? null) === (description ?? null) &&
        (existingBySlug.badge ?? null) === (badge ?? null) &&
        (existingBySlug.code ?? null) === (code ?? null) &&
        sameValid &&
        existingBySlug.affiliateUrl === affiliateUrl
      ) {
        skippedCount++;
        continue;
      }
      await prisma.offerPromo.update({
        where: { id: existingBySlug.id },
        data: {
          title,
          description,
          badge,
          code,
          validUntil,
          affiliateUrl,
          active: true,
        },
      });
      updatedCount++;
      touchedOfferSlugs.add(offer.slug);
      continue;
    }

    // Deduplikace proti ručně importovanému kupónu se stejným kódem u téže nabídky
    if (code) {
      const codeKey = `${offer.id}::${code.toUpperCase()}`;
      const existingSameCode = byOfferCode.get(codeKey);
      if (existingSameCode) {
        if (validUntil && (!existingSameCode.validUntil || validUntil > existingSameCode.validUntil)) {
          await prisma.offerPromo.update({
            where: { id: existingSameCode.id },
            data: { validUntil, active: true },
          });
          updatedCount++;
          touchedOfferSlugs.add(offer.slug);
        } else {
          skippedCount++;
        }
        continue;
      }
    } else {
      const titleKey = `${offer.id}::${title.toLowerCase()}`;
      if (byOfferTitle.has(titleKey)) {
        skippedCount++;
        continue;
      }
    }

    const created = await prisma.offerPromo.create({
      data: {
        offerId: offer.id,
        title,
        description,
        badge,
        code,
        validUntil,
        affiliateUrl,
        trackingSlug,
        active: true,
        order: code ? 10 : 30,
      },
    });

    const record = {
      id: created.id,
      offerId: created.offerId,
      trackingSlug: created.trackingSlug,
      code: created.code,
      title: created.title,
      description: created.description,
      badge: created.badge,
      validUntil: created.validUntil,
      affiliateUrl: created.affiliateUrl,
      active: created.active,
    };
    byTrackingSlug.set(trackingSlug, record);
    if (code) {
      byOfferCode.set(`${offer.id}::${code.toUpperCase()}`, record);
    } else {
      byOfferTitle.set(`${offer.id}::${title.toLowerCase()}`, record);
    }
    createdCount++;
    touchedOfferSlugs.add(offer.slug);
  }

  return {
    configured: true,
    success: true,
    fetchedCount: vouchers.length,
    matchedCount,
    createdCount,
    updatedCount,
    skippedCount,
    touchedOfferSlugs: Array.from(touchedOfferSlugs),
  };
}

/**
 * Stáhne platné kupóny a slevové akce ze všech schválených CJ.com programů
 * (`GET https://link-search.api.cj.com/v2/link-search?advertiser-ids=joined&promotion-type=coupon`)
 * a idempotentně je propíše do `OfferPromo`.
 */
export async function syncCjCoupons(
  offers: OfferCandidate[]
): Promise<NetworkCouponSyncStats> {
  const token = process.env.CJ_PERSONAL_ACCESS_TOKEN?.trim();
  const websiteId = (process.env.CJ_WEBSITE_ID || DEFAULT_CJ_WEBSITE_ID).trim();

  if (!token) {
    return {
      configured: false,
      success: true,
      fetchedCount: 0,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      error: "CJ_PERSONAL_ACCESS_TOKEN není nastaven",
    };
  }

  const matchOffer = buildOfferMatcher(offers);
  const now = new Date();
  const allLinks: ParsedCjLink[] = [];
  const seenLinkIds = new Set<string>();

  try {
    for (const promoType of ["coupon", "sale/discount", "free shipping"]) {
      for (let page = 1; page <= 4; page++) {
        const params = new URLSearchParams({
          "website-id": websiteId,
          "advertiser-ids": "joined",
          "promotion-type": promoType,
          "records-per-page": "100",
          "page-number": String(page),
        });
        let res: Response | null = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
          res = await fetch(
            `https://link-search.api.cj.com/v2/link-search?${params.toString()}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/xml",
              },
              cache: "no-store",
            }
          );
          if (res.ok) break;
          if (attempt < 2 && (res.status === 401 || res.status === 429 || res.status >= 500)) {
            await new Promise((resolve) => setTimeout(resolve, 1500));
            continue;
          }
          break;
        }

        if (!res || !res.ok) {
          const status = res?.status ?? 0;
          const body = res ? await res.text().catch(() => "") : "";
          throw new Error(`CJ Link Search API HTTP ${status}: ${body.slice(0, 140)}`);
        }

        const xml = await res.text();
        const { links } = parseCjLinksXml(xml);
        for (const link of links) {
          if (seenLinkIds.has(link.linkId)) continue;
          seenLinkIds.add(link.linkId);
          allLinks.push(link);
        }

        if (links.length < 100) break;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  } catch (err) {
    return {
      configured: true,
      success: false,
      fetchedCount: allLinks.length,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      error: err instanceof Error ? err.message : "Chyba komunikace s CJ Link Search API",
    };
  }

  const existingPromos = await prisma.offerPromo.findMany({
    select: {
      id: true,
      offerId: true,
      trackingSlug: true,
      code: true,
      title: true,
      description: true,
      badge: true,
      validUntil: true,
      affiliateUrl: true,
      active: true,
    },
  });

  const byTrackingSlug = new Map(existingPromos.map((p) => [p.trackingSlug, p]));
  const byOfferCode = new Map<string, (typeof existingPromos)[number]>();
  const byOfferTitle = new Map<string, (typeof existingPromos)[number]>();

  for (const p of existingPromos) {
    if (p.code) {
      byOfferCode.set(`${p.offerId}::${p.code.trim().toUpperCase()}`, p);
    }
    byOfferTitle.set(`${p.offerId}::${p.title.trim().toLowerCase()}`, p);
  }

  let matchedCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const touchedOfferSlugs = new Set<string>();

  for (const link of allLinks) {
    const validUntil = parseEndDate(link.promotionEndDate);
    if (validUntil && validUntil < now) {
      skippedCount++;
      continue;
    }

    const startDate = parseEndDate(link.promotionStartDate);
    if (startDate && startDate.getTime() > now.getTime() + 7 * 86_400_000) {
      // Budoucí akce až za více než týden ještě nezobrazovat
      skippedCount++;
      continue;
    }

    const offer = matchOffer({
      brandName: link.advertiserName,
      destinationUrl: link.destination,
    });
    if (!offer) {
      skippedCount++;
      continue;
    }

    matchedCount++;

    const code = link.couponCode?.trim() ? link.couponCode.trim() : null;
    const trackingSlug = `cj-c-${link.linkId}`;
    const { title, description } = buildTitleAndDescription(
      link.linkName,
      link.description,
      offer.name,
      code
    );
    const badge = extractBadge(`${title} ${description || ""}`, Boolean(code));

    const existingBySlug = byTrackingSlug.get(trackingSlug);
    if (existingBySlug) {
      const sameValid =
        (existingBySlug.validUntil?.getTime() ?? null) === (validUntil?.getTime() ?? null);
      if (
        existingBySlug.active &&
        existingBySlug.title === title &&
        (existingBySlug.description ?? null) === (description ?? null) &&
        (existingBySlug.badge ?? null) === (badge ?? null) &&
        (existingBySlug.code ?? null) === (code ?? null) &&
        sameValid &&
        existingBySlug.affiliateUrl === link.clickUrl
      ) {
        skippedCount++;
        continue;
      }
      await prisma.offerPromo.update({
        where: { id: existingBySlug.id },
        data: {
          title,
          description,
          badge,
          code,
          validUntil,
          affiliateUrl: link.clickUrl,
          active: true,
        },
      });
      updatedCount++;
      touchedOfferSlugs.add(offer.slug);
      continue;
    }

    if (code) {
      const codeKey = `${offer.id}::${code.toUpperCase()}`;
      const existingSameCode = byOfferCode.get(codeKey);
      if (existingSameCode) {
        if (validUntil && (!existingSameCode.validUntil || validUntil > existingSameCode.validUntil)) {
          await prisma.offerPromo.update({
            where: { id: existingSameCode.id },
            data: { validUntil, active: true },
          });
          updatedCount++;
          touchedOfferSlugs.add(offer.slug);
        } else {
          skippedCount++;
        }
        continue;
      }
    } else {
      const titleKey = `${offer.id}::${title.toLowerCase()}`;
      if (byOfferTitle.has(titleKey)) {
        skippedCount++;
        continue;
      }
    }

    const created = await prisma.offerPromo.upsert({
      where: { trackingSlug },
      update: {
        offerId: offer.id,
        title,
        description,
        badge,
        code,
        validUntil,
        affiliateUrl: link.clickUrl,
        active: true,
      },
      create: {
        offerId: offer.id,
        title,
        description,
        badge,
        code,
        validUntil,
        affiliateUrl: link.clickUrl,
        trackingSlug,
        active: true,
        order: code ? 10 : 30,
      },
    });

    const record = {
      id: created.id,
      offerId: created.offerId,
      trackingSlug: created.trackingSlug,
      code: created.code,
      title: created.title,
      description: created.description,
      badge: created.badge,
      validUntil: created.validUntil,
      affiliateUrl: created.affiliateUrl,
      active: created.active,
    };
    byTrackingSlug.set(trackingSlug, record);
    if (code) {
      byOfferCode.set(`${offer.id}::${code.toUpperCase()}`, record);
    } else {
      byOfferTitle.set(`${offer.id}::${title.toLowerCase()}`, record);
    }
    createdCount++;
    touchedOfferSlugs.add(offer.slug);
  }

  return {
    configured: true,
    success: true,
    fetchedCount: allLinks.length,
    matchedCount,
    createdCount,
    updatedCount,
    skippedCount,
    touchedOfferSlugs: Array.from(touchedOfferSlugs),
  };
}

function mapDognetCouponBadge(type: number, code: string | null): string {
  if (code) return "Slevový kód";
  switch (type) {
    case 1:
      return "Sleva";
    case 2:
      return "Dárek";
    case 3:
      return "Výprodej";
    case 5:
      return "Doprava zdarma";
    default:
      return "Akce";
  }
}

function extractDognetTargetHost(dognetUrl?: string | null): string | null {
  if (!dognetUrl) return null;
  try {
    const parsed = new URL(dognetUrl);
    const inner = parsed.searchParams.get("url");
    if (inner) return extractRootDomain(inner);
    return extractRootDomain(dognetUrl);
  } catch {
    return null;
  }
}

async function syncDognetCoupons(
  activeOffers: OfferCandidate[]
): Promise<NetworkCouponSyncStats> {
  if (!process.env.DOGNET_EMAIL?.trim() || !process.env.DOGNET_PASSWORD?.trim()) {
    return {
      configured: false,
      success: true,
      fetchedCount: 0,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
    };
  }

  try {
    const channels = await fetchDognetAdChannels();
    const channel = channels.find((c) => c.status === 1) || channels[0];
    if (!channel) {
      return {
        configured: true,
        success: false,
        fetchedCount: 0,
        matchedCount: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        error: "Nenalezen aktivní Dognet ad channel",
      };
    }

    const coupons = await fetchActiveDognetCoupons(channel.id);

    // Preferujeme Dognet nabídky při párování podle domény nebo normalizovaného názvu
    const sortedOffers = [...activeOffers].sort((a, b) =>
      a.partnerNetwork === "dognet" && b.partnerNetwork !== "dognet"
        ? -1
        : b.partnerNetwork === "dognet" && a.partnerNetwork !== "dognet"
          ? 1
          : 0
    );

    const byHost = new Map<string, OfferCandidate>();
    const byBrandKey = new Map<string, OfferCandidate>();
    for (const o of sortedOffers) {
      const h = extractRootDomain(o.referralUrl) || extractRootDomain(o.affiliateUrl);
      if (h && !byHost.has(h)) byHost.set(h, o);
      const bk = normalizeBrandKey(o.name);
      if (bk && !byBrandKey.has(bk)) byBrandKey.set(bk, o);
      const sk = normalizeBrandKey(o.slug);
      if (sk && !byBrandKey.has(sk)) byBrandKey.set(sk, o);
    }

    const existingDognetPromos = await prisma.offerPromo.findMany({
      where: { trackingSlug: { startsWith: "dognet-" } },
      select: { id: true, trackingSlug: true, title: true, code: true, validUntil: true, active: true },
    });
    const existingBySlug = new Map(existingDognetPromos.map((p) => [p.trackingSlug, p]));
    const activeSlugsSeen = new Set<string>();

    let matchedCount = 0;
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const touchedOfferSlugs = new Set<string>();

    for (const cp of coupons) {
      const targetHost = extractDognetTargetHost(cp.url);
      const cleanCampName = (cp.campaign?.name || "")
        .replace(/\s*\([^)]*\)\s*/g, " ")
        .replace(/\/(cs-cz|cs-CZ|cz\/cs|cs\/cze|cz|cs)\/?$/i, "")
        .trim();
      const campBrandKey = normalizeBrandKey(cleanCampName);

      const offer =
        (targetHost ? byHost.get(targetHost) : undefined) ||
        (campBrandKey ? byBrandKey.get(campBrandKey) : undefined);

      if (!offer) {
        skippedCount++;
        continue;
      }

      matchedCount++;
      const trackingSlug = `dognet-${offer.slug}-${cp.id}`;
      activeSlugsSeen.add(trackingSlug);

      const code = cp.code?.trim() || null;
      const rawTitle = (cp.description || "").trim();
      const title =
        rawTitle.length > 0
          ? sanitizeCodeFromCopy(rawTitle, code).slice(0, 140) || rawTitle.slice(0, 140)
          : code
            ? `Slevový kód ${code} na ${offer.name}`
            : `Akční nabídka ${offer.name}`;
      const description =
        cp.detailed_description?.trim() ||
        (rawTitle.length > 140 ? rawTitle : null);
      const badge = mapDognetCouponBadge(cp.type, code);
      const validRaw = cp.valid_to ? new Date(`${cp.valid_to}T23:59:59Z`) : null;
      const validUntil = validRaw && !Number.isNaN(validRaw.getTime()) ? validRaw : null;
      const affiliateUrl = cp.url?.trim() || offer.affiliateUrl || offer.referralUrl;

      const existing = existingBySlug.get(trackingSlug);
      if (existing) {
        const sameValid =
          (existing.validUntil?.getTime() ?? null) === (validUntil?.getTime() ?? null);
        if (
          existing.active &&
          existing.title === title &&
          existing.code === code &&
          sameValid
        ) {
          skippedCount++;
          continue;
        }
        await prisma.offerPromo.update({
          where: { id: existing.id },
          data: {
            title,
            description,
            badge,
            code,
            validUntil,
            affiliateUrl,
            active: true,
          },
        });
        updatedCount++;
        touchedOfferSlugs.add(offer.slug);
      } else {
        await prisma.offerPromo.create({
          data: {
            offerId: offer.id,
            trackingSlug,
            title,
            description,
            badge,
            code,
            validUntil,
            affiliateUrl,
            active: true,
            order: code ? 10 : 30,
          },
        });
        createdCount++;
        touchedOfferSlugs.add(offer.slug);
      }
    }

    // Deaktivujeme vypršelé / stažené Dognet kupóny, které už API nevrací jako platné
    const staleIds = existingDognetPromos
      .filter((p) => p.active && !activeSlugsSeen.has(p.trackingSlug))
      .map((p) => p.id);
    if (staleIds.length > 0) {
      await prisma.offerPromo.updateMany({
        where: { id: { in: staleIds } },
        data: { active: false },
      });
    }

    return {
      configured: true,
      success: true,
      fetchedCount: coupons.length,
      matchedCount,
      createdCount,
      updatedCount,
      skippedCount,
      touchedOfferSlugs: Array.from(touchedOfferSlugs),
    };
  } catch (err) {
    return {
      configured: true,
      success: false,
      fetchedCount: 0,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      error: err instanceof Error ? err.message : "Neznámá chyba Dognet API",
    };
  }
}

/**
 * Synchronizuje aktivní české slevové kódy a promo akce ze záložky Coupons na AffiliatePort.eu
 * (`board.affiliateclub.cz/plugin/coupons/dashboard`).
 */
async function syncAffiliatePortCoupons(
  activeOffers: OfferCandidate[]
): Promise<NetworkCouponSyncStats> {
  if (!process.env.AFFILIATEPORT_COUPONS_REF?.trim()) {
    return {
      configured: false,
      success: true,
      fetchedCount: 0,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
    };
  }

  try {
    const coupons = await fetchActiveAffiliatePortCoupons({ lang: "cs" });

    // Preferujeme AffiliatePort nabídky při párování podle normalizovaného názvu/domény
    const sortedOffers = [...activeOffers].sort((a, b) =>
      a.partnerNetwork === "affiliateport" && b.partnerNetwork !== "affiliateport"
        ? -1
        : b.partnerNetwork === "affiliateport" && a.partnerNetwork !== "affiliateport"
          ? 1
          : 0
    );

    const byBrandKey = new Map<string, OfferCandidate>();
    for (const o of sortedOffers) {
      const bk = normalizeBrandKey(o.name);
      if (bk && !byBrandKey.has(bk)) byBrandKey.set(bk, o);
      const sk = normalizeBrandKey(o.slug);
      if (sk && !byBrandKey.has(sk)) byBrandKey.set(sk, o);
    }

    const existingAfpPromos = await prisma.offerPromo.findMany({
      where: { trackingSlug: { startsWith: "afp-" } },
      select: {
        id: true,
        trackingSlug: true,
        title: true,
        description: true,
        code: true,
        validUntil: true,
        active: true,
      },
    });
    const existingOtherNetworkCodes = await prisma.offerPromo.findMany({
      where: {
        active: true,
        code: { not: null },
        NOT: { trackingSlug: { startsWith: "afp-" } },
      },
      select: { offerId: true, code: true },
    });
    const otherCodeKeys = new Set(
      existingOtherNetworkCodes.map(
        (p) => `${p.offerId}::${(p.code || "").trim().toUpperCase()}`
      )
    );
    const existingBySlug = new Map(existingAfpPromos.map((p) => [p.trackingSlug, p]));
    const activeSlugsSeen = new Set<string>();

    let matchedCount = 0;
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const touchedOfferSlugs = new Set<string>();

    for (const cp of coupons) {
      const cleanShop = cp.shopName
        .replace(/\s*\([^)]*\)\s*/g, " ")
        .replace(/\s+(CZ|EU|CEE|Global|SK)\b/gi, "")
        .trim();
      const brandKey = normalizeBrandKey(cleanShop);
      const offer = brandKey ? byBrandKey.get(brandKey) : undefined;

      if (!offer) {
        skippedCount++;
        continue;
      }

      // Respektujeme zákaz kupónů u vybraných značek a vyhneme se duplicitě kódu z jiné sítě
      if (cp.code && !areCouponsAllowedForOffer(offer.slug)) {
        skippedCount++;
        continue;
      }
      if (cp.code && otherCodeKeys.has(`${offer.id}::${cp.code.trim().toUpperCase()}`)) {
        skippedCount++;
        continue;
      }

      matchedCount++;

      const hash = crypto
        .createHash("sha1")
        .update(`${offer.slug}|${cp.title}|${cp.code || ""}|${cp.validTo || ""}`)
        .digest("hex")
        .slice(0, 10);
      const trackingSlug = `afp-${offer.slug}-${hash}`;
      if (activeSlugsSeen.has(trackingSlug)) {
        skippedCount++;
        continue;
      }
      activeSlugsSeen.add(trackingSlug);

      const code = cp.code?.trim() || null;
      const title =
        sanitizeCodeFromCopy(cp.title, code).slice(0, 140) || cp.title.slice(0, 140);
      const description = cp.description
        ? sanitizeCodeFromCopy(cp.description, code).slice(0, 320)
        : cp.title.length > 140
          ? cp.title
          : null;
      const badge = extractBadge(`${cp.title} ${cp.description || ""}`, Boolean(code));
      const validUntil = parseEndDate(cp.validTo);
      const affiliateUrl = offer.affiliateUrl || offer.referralUrl;

      const existing = existingBySlug.get(trackingSlug);
      if (existing) {
        const sameValid =
          (existing.validUntil?.getTime() ?? null) === (validUntil?.getTime() ?? null);
        if (
          existing.active &&
          existing.title === title &&
          existing.description === description &&
          existing.code === code &&
          sameValid
        ) {
          skippedCount++;
          continue;
        }
        await prisma.offerPromo.update({
          where: { id: existing.id },
          data: {
            title,
            description,
            badge,
            code,
            validUntil,
            affiliateUrl,
            active: true,
          },
        });
        updatedCount++;
        touchedOfferSlugs.add(offer.slug);
      } else {
        await prisma.offerPromo.create({
          data: {
            offerId: offer.id,
            trackingSlug,
            title,
            description,
            badge,
            code,
            validUntil,
            affiliateUrl,
            active: true,
            order: code ? 10 : 30,
          },
        });
        createdCount++;
        touchedOfferSlugs.add(offer.slug);
      }
    }

    // Deaktivujeme vypršelé / stažené AffiliatePort kupóny
    const staleIds = existingAfpPromos
      .filter((p) => p.active && !activeSlugsSeen.has(p.trackingSlug))
      .map((p) => p.id);
    if (staleIds.length > 0) {
      await prisma.offerPromo.updateMany({
        where: { id: { in: staleIds } },
        data: { active: false },
      });
    }

    return {
      configured: true,
      success: true,
      fetchedCount: coupons.length,
      matchedCount,
      createdCount,
      updatedCount,
      skippedCount,
      touchedOfferSlugs: Array.from(touchedOfferSlugs),
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Neznámá chyba AffiliatePort Coupons";
    if (msg.startsWith("AFFILIATEPORT_COUPONS_REF_EXPIRED:")) {
      return {
        configured: true,
        success: true,
        skipped: true,
        fetchedCount: 0,
        matchedCount: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        error: msg.replace("AFFILIATEPORT_COUPONS_REF_EXPIRED:", "").trim(),
      };
    }
    return {
      configured: true,
      success: false,
      fetchedCount: 0,
      matchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      error: msg,
    };
  }
}

/**
 * Spustí kompletní synchronizaci slevových kupónů a promo akcí ze všech
 * nakonfigurovaných affiliate sítí (eHUB + CJ.com + Dognet + AffiliatePort).
 */
export async function syncAllCoupons(options?: {
  trigger?: "cron" | "manual";
}): Promise<CouponSyncResult> {
  const trigger = options?.trigger ?? "manual";

  const activeOffers = await prisma.offer.findMany({
    where: { active: true },
    select: {
      id: true,
      slug: true,
      name: true,
      ehubCampaignId: true,
      affiliateUrl: true,
      referralUrl: true,
      partnerNetwork: true,
    },
  });

  const [ehub, cj, dognet, affiliateport] = await Promise.all([
    syncEhubCoupons(activeOffers),
    syncCjCoupons(activeOffers),
    syncDognetCoupons(activeOffers),
    syncAffiliatePortCoupons(activeOffers),
  ]);

  const now = new Date();
  const [totalActiveCodes, totalActivePromos] = await Promise.all([
    prisma.offerPromo.count({
      where: {
        active: true,
        offer: { active: true },
        code: { not: null },
        OR: [{ validUntil: null }, { validUntil: { gte: now } }],
      },
    }),
    prisma.offerPromo.count({
      where: {
        active: true,
        offer: { active: true },
        OR: [{ validUntil: null }, { validUntil: { gte: now } }],
      },
    }),
  ]);

  const totalCreated =
    ehub.createdCount + cj.createdCount + dognet.createdCount + affiliateport.createdCount;
  const totalUpdated =
    ehub.updatedCount + cj.updatedCount + dognet.updatedCount + affiliateport.updatedCount;
  const totalFetched =
    ehub.fetchedCount + cj.fetchedCount + dognet.fetchedCount + affiliateport.fetchedCount;
  const totalSkipped =
    ehub.skippedCount + cj.skippedCount + dognet.skippedCount + affiliateport.skippedCount;

  const success =
    (ehub.configured ? ehub.success : true) &&
    (cj.configured ? cj.success : true) &&
    (dognet.configured ? dognet.success : true) &&
    (affiliateport.configured ? affiliateport.success : true);

  const parts: string[] = [];
  if (ehub.configured) {
    parts.push(
      ehub.success
        ? `eHUB: +${ehub.createdCount} nových / ${ehub.updatedCount} akt. (z ${ehub.matchedCount} spárovaných)`
        : `eHUB chyba: ${ehub.error}`
    );
  }
  if (cj.configured) {
    parts.push(
      cj.success
        ? `CJ: +${cj.createdCount} nových / ${cj.updatedCount} akt. (z ${cj.matchedCount} spárovaných)`
        : `CJ chyba: ${cj.error}`
    );
  }
  if (dognet.configured) {
    parts.push(
      dognet.success
        ? `Dognet: +${dognet.createdCount} nových / ${dognet.updatedCount} akt. (z ${dognet.matchedCount} spárovaných)`
        : `Dognet chyba: ${dognet.error}`
    );
  }
  if (affiliateport.configured) {
    parts.push(
      affiliateport.skipped
        ? `AffiliatePort přeskočen (${affiliateport.error})`
        : affiliateport.success
          ? `AffiliatePort: +${affiliateport.createdCount} nových / ${affiliateport.updatedCount} akt. (z ${affiliateport.matchedCount} spárovaných)`
          : `AffiliatePort chyba: ${affiliateport.error}`
    );
  }

  const message = `Kupóny synchronizovány (${parts.join(" · ") || "žádné API klíče"}). Celkem aktivních: ${totalActiveCodes} kódů / ${totalActivePromos} akcí.`;

  await prisma.ehubSyncLog
    .create({
      data: {
        trigger: `${trigger}-coupons`,
        status: success ? "success" : "error",
        fetchedCount: totalFetched,
        createdCount: totalCreated,
        updatedCount: totalUpdated,
        skippedCount: totalSkipped,
        message,
      },
    })
    .catch(() => {});

  const touchedOfferSlugs = Array.from(
    new Set([
      ...(ehub.touchedOfferSlugs ?? []),
      ...(cj.touchedOfferSlugs ?? []),
      ...(dognet.touchedOfferSlugs ?? []),
      ...(affiliateport.touchedOfferSlugs ?? []),
    ])
  );

  return {
    success,
    ehub,
    cj,
    dognet,
    affiliateport,
    touchedOfferSlugs,
    totalActiveCodes,
    totalActivePromos,
    message,
  };
}
