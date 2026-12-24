import { areCouponsAllowedForOffer, getOfferCashbackLabel } from "@/lib/offer-seo";
import { extractCookieDuration } from "@/lib/offer-terms";
import { sanitizeCodeFromCopy } from "@/lib/promo-display";

const AFFILIATE_TRACKER_HOSTS = [
  "ehub.cz",
  "kqzyfj.com",
  "dpbolvw.net",
  "jdoqocy.com",
  "tkqlhce.com",
  "anrdoezrs.net",
  "tracking.affiliateport.eu",
  "go.dognet.com",
  "espolupracecz.go2cloud.org",
  "c.trackmytarget.com",
  "affial.com",
  "ziskly.cz",
];

const EXPLICIT_MERCHANT_DOMAINS: Record<string, string[]> = {
  allegro: ["allegro.cz"],
  samsung: ["samsung.com"],
  adidas: ["adidas.cz"],
  lidl: ["lidl.cz", "lidl-shop.cz"],
  huawei: ["huawei.com"],
  aliexpress: ["aliexpress.com"],
  banggood: ["banggood.com"],
  superzoo: ["superzoo.cz"],
  "myprotein-cz-sk": ["myprotein.cz"],
  marshall: ["marshall.com"],
  tous: ["tous.com"],
  ecoflow: ["ecoflow.com"],
  foreo: ["foreo.com"],
  suunto: ["suunto.com"],
  kinguin: ["kinguin.net"],
  lekarnalemon: ["lekarnalemon.cz"],
  "yves-rocher": ["yves-rocher.cz"],
  eximtours: ["eximtours.cz"],
  nordvpn: ["nordvpn.com"],
  nordpass: ["nordpass.com"],
  kaspersky: ["kaspersky.cz", "kaspersky.com"],
  "leo-express": ["leoexpress.com"],
  "lounge-by-zalando": ["zalando-lounge.cz", "lounge.zalando.cz"],
  "axa-assistance": ["axa-assistance.cz"],
  "csob-pojistovna": ["csobpoj.cz"],
  raiffeisenbank: ["rb.cz"],
  "raiffeisenbank-pujcka": ["rb.cz"],
  "raiffeisenbank-kreditni-karta": ["rb.cz"],
  "raiffeisenbank-podnikatelsky-ucet": ["rb.cz"],
  mbank: ["mbank.cz"],
  "mbank-sporici-ucet": ["mbank.cz"],
  "air-bank": ["airbank.cz"],
  revolut: ["revolut.com"],
  "trading-212": ["trading212.com"],
  investown: ["investown.cz"],
  rondainvest: ["rondainvest.cz"],
  portu: ["portu.cz"],
  "portu-gallery": ["portugallery.cz"],
  "patria-finance": ["patria.cz"],
  roier: ["roier.cz"],
  bondster: ["bondster.com"],
  "zonky-pujcka": ["zonky.cz"],
  "home-credit": ["homecredit.cz"],
  "direct-fondee-cz": ["fondee.cz"],
  epojisteni: ["epojisteni.cz"],
  mutumutu: ["mutumutu.cz"],
  telly: ["telly.cz"],
  provident: ["provident.cz"],
  acema: ["acema.cz"],
  canalplus: ["canalplus.cz"],
  petexpert: ["petexpert.cz"],
  diablochairs: ["diablochairs.cz"],
  kancelarskestolicky: ["kancelarskestolicky.com"],
  hubatacernoska: ["hubatacernoska.cz"],
  nabytekpaul: ["nabytekpaul.cz"],
  bamchocolate: ["bamchocolate.com"],
  byrokko: ["byrokko.com"],
  "paragon-software": ["paragon-software.com"],
  "kidtown-cz-sk": ["kidtown.cz"],
  "najada-games-cz": ["najada.games"],
  "mychef-kitchen": ["mychef.kitchen"],
  royalfashion: ["royalfashion.cz"],
  gunsandtuxedos: ["gunsandtuxedos.com"],
  lubiwood: ["lubiwood.com"],
  // Dec 24 batch (CJ & Dognet & eHUB)
  sportisimo: ["sportisimo.cz"],
  dedoles: ["dedoles.cz"],
  "4camping": ["4camping.cz"],
  aukro: ["aukro.cz"],
  sanitino: ["sanitino.cz"],
  grilykrby: ["grilykrby.cz"],
  libristo: ["libristo.cz", "nejlevnejsi-knihy.cz"],
  spa: ["spa.cz"],
  steelseries: ["steelseries.com"],
  ezidle: ["ezidle.cz"],
  musclesupplements: ["musclesupplements.eu"],
  ecosupplements: ["ecosupplements.cz"],
  novakid: ["novakidschool.com"],
  rukahore: ["rukahore.cz"],
  ploom: ["ploom.cz"],
  lumories: ["lumories.cz"],
  applemix: ["applemix.cz"],
  cheesehouse: ["cheesehouse.cz"],
  kouzelnesvicky: ["kouzelnesvicky.cz"],
  lorooro: ["lorooro.cz"],
  // Dec 24 extra batch (AffiliatePort & Affial)
  starlink: ["starlink.com"],
  "shop-telly": ["shop.telly.cz"],
  hairburst: ["hairburst.com"],
};

/** Partneři, u kterých podmínky výslovně zakazují prohlížečové pluginy/rozšíření. */
const NO_EXTENSION_OFFER_SLUGS = new Set([
  "berserkr",
  "hotdiamonds",
]);

function stripAccents(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().trim().replace(/^www\./, "");
}

function isAffiliateTrackerHost(hostname: string): boolean {
  const norm = normalizeHostname(hostname);
  return AFFILIATE_TRACKER_HOSTS.some((h) => norm === h || norm.endsWith(`.${h}`));
}

export function extractMerchantDomains(offer: {
  slug: string;
  name: string;
  referralUrl: string;
  affiliateUrl?: string | null;
}): string[] {
  const domains = new Set<string>(EXPLICIT_MERCHANT_DOMAINS[offer.slug] || []);

  for (const rawUrl of [offer.referralUrl, offer.affiliateUrl]) {
    if (!rawUrl) continue;
    try {
      const parsed = new URL(rawUrl);
      const nestedUrl = parsed.searchParams.get("url") || parsed.searchParams.get("r");
      if (nestedUrl && nestedUrl.startsWith("http")) {
        const nestedParsed = new URL(nestedUrl);
        if (!isAffiliateTrackerHost(nestedParsed.hostname)) {
          domains.add(normalizeHostname(nestedParsed.hostname));
        }
      }
      if (!isAffiliateTrackerHost(parsed.hostname)) {
        domains.add(normalizeHostname(parsed.hostname));
      }
    } catch {
      // Ignoruje nevalidní URL
    }
  }

  const normalizedName = stripAccents(offer.name).toLowerCase();
  const domainMatch = normalizedName.match(
    /\b([a-z0-9][a-z0-9-]*\.(?:cz|sk|com|eu|net|io|org|shop|store|games|kitchen))\b/
  );
  if (domainMatch?.[1]) {
    domains.add(normalizeHostname(domainMatch[1]));
  }

  return [...domains];
}

export interface ExtensionMerchantPayload {
  domain: string;
  aliases: string[];
  slug: string;
  name: string;
  category: string;
  trackingSlug: string;
  cashbackLabel: string | null;
  bonus: string | null;
  cookieDuration: string | null;
  couponsAllowed: boolean;
  promoCount: number;
  codeCount: number;
  topDeals: Array<{
    title: string;
    code: string | null;
    revealUrl: string;
  }>;
}

export function buildExtensionMerchantPayload(offer: {
  slug: string;
  name: string;
  bonus: string | null;
  promoCode: string | null;
  promoCodeNote: string | null;
  partnerNetwork: string | null;
  partnerCommissionRate: string | null;
  cashbackAllowed: boolean;
  userCashbackLabel: string | null;
  rewardAmount: number | null;
  referralUrl: string;
  affiliateUrl: string | null;
  trackingSlug: string;
  category: { name: string };
  promos: Array<{
    title: string;
    code: string | null;
    trackingSlug: string;
  }>;
}): ExtensionMerchantPayload | null {
  if (NO_EXTENSION_OFFER_SLUGS.has(offer.slug)) return null;
  const domains = extractMerchantDomains(offer);
  if (domains.length === 0) return null;

  const [primaryDomain, ...aliases] = domains;
  const cashbackLabel = getOfferCashbackLabel({
    cashbackAllowed: offer.cashbackAllowed,
    userCashbackLabel: offer.userCashbackLabel,
    rewardAmount: offer.rewardAmount,
  });
  const couponsAllowed = areCouponsAllowedForOffer(offer.slug);
  const directReferral = offer.partnerNetwork?.trim().toLowerCase() === "direct";

  const topDeals: ExtensionMerchantPayload["topDeals"] = [];
  for (const promo of offer.promos.slice(0, 4)) {
    const safeTitle = directReferral
      ? promo.title
      : sanitizeCodeFromCopy(promo.title, promo.code);
    topDeals.push({
      title: safeTitle,
      code: couponsAllowed && directReferral && promo.code?.trim() ? promo.code.trim() : null,
      revealUrl: `/go/promo/${promo.trackingSlug}`,
    });
  }

  const codeCount = couponsAllowed
    ? offer.promos.filter((p) => Boolean(p.code?.trim())).length +
      (offer.promoCode?.trim() ? 1 : 0)
    : 0;

  return {
    domain: primaryDomain,
    aliases,
    slug: offer.slug,
    name: offer.name,
    category: offer.category.name,
    trackingSlug: offer.trackingSlug,
    cashbackLabel,
    bonus: offer.bonus
      ? directReferral
        ? offer.bonus
        : sanitizeCodeFromCopy(offer.bonus, offer.promoCode)
      : null,
    cookieDuration: extractCookieDuration(offer.partnerCommissionRate),
    couponsAllowed,
    promoCount: offer.promos.length,
    codeCount,
    topDeals,
  };
}
