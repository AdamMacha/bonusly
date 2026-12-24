import { cleanSeoTitle } from "@/lib/seo";
import { getSafePromoBadge, sanitizeCodeFromCopy } from "@/lib/promo-display";

const CZ_MONTHS_NOMINATIVE = [
  "leden",
  "únor",
  "březen",
  "duben",
  "květen",
  "červen",
  "červenec",
  "srpen",
  "září",
  "říjen",
  "listopad",
  "prosinec",
] as const;

const NON_ESHOP_CATEGORY_SLUGS = new Set([
  "banky",
  "finance",
  "pojisteni-a-sluzby",
  "extra-prijem",
  "bonusy",
]);

/**
 * Partneři, u kterých affiliate podmínky zakazují propagaci slevových kódů / kupónů.
 * U těchto značek nikdy nepíšeme „slevový kód“ v titulku, H1 ani v řádcích akcí.
 */
export const NO_COUPON_OFFER_SLUGS = new Set([
  "eximtours",
  "axa-assistance",
  "ooni",
  "appsumo",
  "ticombo",
  "adidas",
  "stradivarius",
  "dreamlux",
  // Affial — inzerenti se zákazem kupónových webů
  "remoska",
  "primulus",
  "feminus",
  "namaximum",
  "navlasil",
  "veganus",
  "noxilus",
  "kralux",
  "bentech",
  "jshop",
  "mixslim",
  "chiashake",
  "boruvkovykopecek",
  "tokrahome",
  "decohouse",
  "skinny",
  "wetyzo",
  "drinkcentrum",
  "designpropaganda",
]);

const TRAVEL_OFFER_SLUGS = new Set([
  "cedok",
  "fischer",
  "eximtours",
  "blue-style",
  "esky",
  "nev-dama",
]);

const FREE_SHIPPING_REGEX =
  /doprav[auy]\s+zdarma|poštovn[éé]\s+zdarma|free\s*shipping|doručení\s+(?:a\s+vrácení\s+(?:zboží\s+)?)?zdarma/i;

export interface OfferSeoInput {
  slug: string;
  name: string;
  shortDescription: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  cashbackAllowed: boolean;
  userCashbackLabel?: string | null;
  rewardAmount?: number | null;
  bonus?: string | null;
  bonusDescription?: string | null;
  promoCode?: string | null;
  promoCodeNote?: string | null;
  trackingSlug?: string;
  lastVerifiedAt?: Date | null;
  updatedAt?: Date | null;
  category: {
    slug: string;
    name: string;
  };
}

export interface OfferPromoSeoInput {
  id: string;
  title: string;
  description?: string | null;
  badge?: string | null;
  code?: string | null;
  trackingSlug: string;
  validUntil?: Date | null;
  order?: number;
}

export interface IntentFaqItem {
  question: string;
  answer: string;
}

export interface DiscountHighlight {
  type: "percent" | "czk";
  value: number;
  /** Krátký zápis, např. "50 %" nebo "1 000 Kč" */
  short: string;
  /** Fráze pro titulek/meta, např. "až 50 %" nebo "až 1 000 Kč" */
  phrase: string;
}

export interface OfferDealRow {
  id: string;
  /** Hodnota na levém kupónovém útržku, např. "25 %", "1 000 Kč", "4 %", "ZDARMA", "SLEVY" */
  stubValue: string;
  /** Malý štítek pod hodnotou, např. "SLEVA", "KÓD", "CASHBACK", "DOPRAVA", "AKCE", "BONUS" */
  stubLabel: string;
  tone: "discount" | "code" | "cashback" | "shipping" | "deal";
  title: string;
  description?: string | null;
  code?: string | null;
  revealUrl: string;
  revealId: string;
  ctaLabel: string;
  validUntil?: Date | null;
  validityText: string;
  verifiedDate: Date;
  showCashbackTag: boolean;
  isRealPromo: boolean;
}

/**
 * Vrátí aktuální český měsíc a rok v časové zóně Europe/Prague (např. "Prosinec 2026" / "prosinec 2026").
 */
export function getCzechMonthYear(date: Date = new Date()): {
  capitalized: string;
  lower: string;
  year: number;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);

  const monthIdx = Math.max(
    0,
    Math.min(11, Number(parts.find((p) => p.type === "month")?.value || date.getMonth() + 1) - 1)
  );
  const year = Number(parts.find((p) => p.type === "year")?.value || date.getFullYear());
  const monthLower = CZ_MONTHS_NOMINATIVE[monthIdx];
  const monthCap = monthLower.charAt(0).toUpperCase() + monthLower.slice(1);

  return {
    capitalized: `${monthCap} ${year}`,
    lower: `${monthLower} ${year}`,
    year,
  };
}

/**
 * Zformátuje datum jako kompaktní české datum "7. 12. 2026" v Europe/Prague.
 */
export function formatCzShortDate(date: Date): string {
  return date.toLocaleDateString("cs-CZ", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/Prague",
  });
}

/**
 * Určí, zda nabídka patří do e-shopové kategorie, kde uživatelé hledají
 * "[značka] slevový kód", "[značka] sleva", "[značka] doprava zdarma" a "[značka] cashback".
 */
export function isEshopCategory(categorySlug: string): boolean {
  return !NON_ESHOP_CATEGORY_SLUGS.has(categorySlug);
}

/**
 * Zjistí, zda lze u partnera bezpečně používat frázi „slevový kód“.
 */
export function areCouponsAllowedForOffer(slug: string): boolean {
  return !NO_COUPON_OFFER_SLUGS.has(slug);
}

/**
 * Zjistí, zda promo akce reprezentuje dopravu zdarma.
 */
export function isFreeShippingPromo(promo: {
  title: string;
  description?: string | null;
  badge?: string | null;
}): boolean {
  const haystack = `${promo.title} ${promo.badge || ""} ${promo.description || ""}`;
  return FREE_SHIPPING_REGEX.test(haystack);
}

/**
 * Najde první aktivní promo akci s dopravou zdarma.
 */
export function findFreeShippingPromo<T extends OfferPromoSeoInput>(
  promos: T[]
): T | null {
  return promos.find((p) => isFreeShippingPromo(p)) ?? null;
}

function isZisklyRewardText(label: string): boolean {
  return /odměn/i.test(label);
}

function stripLeadingCashbackWord(label: string): string {
  return label.replace(/^cashback\s+/i, "").trim();
}

/**
 * Vrátí čistou hodnotu cashbacku/odměny bez zdvojeného slova "Cashback" (např. "4 %", "1,5 %", "až 32 %", "310 Kč").
 */
export function getOfferCashbackShortValue(offer: OfferSeoInput): string | null {
  if (!offer.cashbackAllowed) return null;
  const trimmed = offer.userCashbackLabel?.trim();
  if (trimmed) {
    if (isZisklyRewardText(trimmed)) {
      const zisklyBefore = trimmed.match(/(\d{1,3}(?:[\s\u00a0]\d{3})*\s*Kč)\s+ZISKLY\s+odměn/i);
      if (zisklyBefore) return zisklyBefore[1].replace(/\u00a0/g, " ");
      const zisklyAfter = trimmed.match(/ZISKLY\s+odměn[ay]?\s+(?:až\s+)?(\d{1,3}(?:[\s\u00a0]\d{3})*\s*Kč)/i);
      if (zisklyAfter) return zisklyAfter[1].replace(/\u00a0/g, " ");
      const moneyMatch = trimmed.match(/(\d{1,3}(?:[\s\u00a0]\d{3})*\s*Kč)/i);
      return moneyMatch ? moneyMatch[1].replace(/\u00a0/g, " ") : trimmed;
    }
    return stripLeadingCashbackWord(trimmed);
  }
  if (offer.rewardAmount && offer.rewardAmount > 0) {
    return `${offer.rewardAmount.toLocaleString("cs-CZ")} Kč`;
  }
  return null;
}

/**
 * Vrátí plný štítek cashbacku/odměny pro badge (např. "Cashback 4 %", "Cashback 1,5 %", "ZISKLY odměna 2 000 Kč").
 * Nikdy nevytvoří zdvojené "Cashback Cashback ...".
 */
export function getOfferCashbackLabel(
  offer: Pick<OfferSeoInput, "cashbackAllowed" | "userCashbackLabel" | "rewardAmount">
): string | null {
  if (!offer.cashbackAllowed) return null;
  const trimmed = offer.userCashbackLabel?.trim();
  if (trimmed) {
    if (isZisklyRewardText(trimmed)) return trimmed;
    if (/^cashback\b/i.test(trimmed)) return trimmed;
    return `Cashback ${trimmed}`;
  }
  if (offer.rewardAmount && offer.rewardAmount > 0) {
    return `Cashback ${offer.rewardAmount.toLocaleString("cs-CZ")} Kč`;
  }
  return null;
}

/**
 * Vrátí přirozenou českou frázi do věty (např. "cashback 4 %" nebo "ZISKLY odměna 2 000 Kč").
 */
export function getOfferCashbackSentencePhrase(offer: OfferSeoInput): string | null {
  const full = getOfferCashbackLabel(offer);
  if (!full) return null;
  if (isZisklyRewardText(full)) return full;
  return `cashback ${stripLeadingCashbackWord(full)}`;
}

/**
 * Vyparsuje reálnou procentuální nebo korunovou slevu z textu (nikdy nevymýšlí neexistující čísla).
 * Ignoruje cashback procenta a minimální hodnoty nákupu ("nad 1 300 Kč", "od 1 990 Kč").
 */
function parseDiscountFromText(
  text: string,
  options: { ignoreCashbackPercent?: boolean } = {}
): DiscountHighlight | null {
  if (!text) return null;
  let cleaned = text.replace(/\u00a0/g, " ");

  if (options.ignoreCashbackPercent) {
    cleaned = cleaned.replace(
      /cashback\s+(?:až\s+)?\d+(?:[.,]\d+)?\s*(?:%|Kč)/gi,
      ""
    );
  }

  // 1. Procentuální sleva (5 % až 95 %, aby se nebralo "100 % přírodní" nebo drobné úroky)
  let bestPct = 0;
  let pctHasAz = false;
  const pctRegex = /(až\s*)?-?\s*(\d{1,2})\s*%/gi;
  for (const match of cleaned.matchAll(pctRegex)) {
    const val = Number(match[2]);
    if (val >= 5 && val <= 95 && val > bestPct) {
      bestPct = val;
      pctHasAz = Boolean(match[1]) || /až/i.test(cleaned);
    }
  }
  if (bestPct > 0) {
    const short = `${bestPct} %`;
    return {
      type: "percent",
      value: bestPct,
      short,
      phrase: pctHasAz ? `až ${short}` : `${short}`,
    };
  }

  // 2. Korunová sleva / bonus — ignorovat limity košíku ("nad 1 300 Kč", "od 1 990 Kč", "min. 500 Kč")
  const withoutThresholds = cleaned.replace(
    /(?:při\s+nákupu\s+|objednávk[uy]\s+|nákupu\s+|min\.?\s+|minimálně\s+)?(?:nad|od)\s+\d{1,3}(?:[\s.]\d{3})*\s*(?:Kč|CZK)/gi,
    ""
  );

  let bestCzk = 0;
  let czkHasAz = false;
  const czkRegex = /(až\s*)?-?\s*(\d{1,3}(?:[\s.]\d{3})*)\s*(?:Kč|CZK)/gi;
  for (const match of withoutThresholds.matchAll(czkRegex)) {
    const numeric = Number(match[2].replace(/[\s.]+/g, ""));
    if (numeric >= 50 && numeric <= 100_000 && numeric > bestCzk) {
      bestCzk = numeric;
      czkHasAz = Boolean(match[1]) || /až/i.test(withoutThresholds);
    }
  }
  if (bestCzk > 0) {
    const short = `${bestCzk.toLocaleString("cs-CZ")} Kč`;
    return {
      type: "czk",
      value: bestCzk,
      short,
      phrase: czkHasAz ? `až ${short}` : short,
    };
  }

  return null;
}

/**
 * Najde nejvyšší skutečnou slevu/bonus napříč aktivními promo akcemi a hlavním bonusem nabídky.
 */
export function extractBestDiscountHighlight(
  offer: OfferSeoInput,
  promos: OfferPromoSeoInput[]
): DiscountHighlight | null {
  let bestPct: DiscountHighlight | null = null;
  let bestCzk: DiscountHighlight | null = null;

  const inspect = (candidate: DiscountHighlight | null) => {
    if (!candidate) return;
    if (candidate.type === "percent") {
      if (!bestPct || candidate.value > bestPct.value) bestPct = candidate;
    } else if (!bestCzk || candidate.value > bestCzk.value) {
      bestCzk = candidate;
    }
  };

  for (const promo of promos) {
    inspect(parseDiscountFromText(`${promo.badge || ""} ${promo.title}`));
  }

  if (offer.bonus) {
    inspect(parseDiscountFromText(offer.bonus, { ignoreCashbackPercent: true }));
  }

  if (bestPct) {
    const p = bestPct as DiscountHighlight;
    return {
      ...p,
      phrase: `až ${p.short}`,
    };
  }
  return bestCzk;
}

function truncateMeta(text: string, maxLen = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 100 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:\-–]+$/, "")}…`;
}

const EDITORIAL_TITLE_SOFT_MAX = 58;
const ESHOP_TITLE_SOFT_MAX = 58;

function hasMatchingOrNoCashbackPercent(
  description: string,
  cashbackShort: string | null
): boolean {
  if (!cashbackShort) return true;
  const expectedMatch = cashbackShort.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (!expectedMatch) return true;
  const expectedVal = parseFloat(expectedMatch[1].replace(",", "."));
  if (!Number.isFinite(expectedVal)) return true;

  const mentionedMatches = [
    ...description.matchAll(/(\d+(?:[.,]\d+)?)\s*%\s*(?:cashback|zpět)/gi),
    ...description.matchAll(/cashback(?:em)?\s+(?:až\s+)?(\d+(?:[.,]\d+)?)\s*%/gi),
  ];
  if (mentionedMatches.length === 0) return true;

  return mentionedMatches.every((m) => {
    const val = parseFloat(m[1].replace(",", "."));
    return Number.isFinite(val) && Math.abs(val - expectedVal) < 0.01;
  });
}

function injectFreshMonthYearIntoEditorialTitle(
  rawTitle: string,
  monthYearLower: string,
  year: number
): string {
  const base = cleanSeoTitle(rawTitle).trim();
  // Pokud už obsahuje aktuální měsíc + rok (např. "prosinec 2026"), neměnit
  if (base.toLowerCase().includes(monthYearLower)) {
    return base;
  }
  const monthSuffix = ` – ${monthYearLower}`;
  // Nahradí koncové "(2026)" nebo "– 2026" za "– prosinec 2026", jen pokud zůstane čitelná délka
  if (/\s*\(20\d{2}\)\s*$/.test(base)) {
    const candidate = base.replace(/\s*\(20\d{2}\)\s*$/, monthSuffix);
    return candidate.length <= EDITORIAL_TITLE_SOFT_MAX ? candidate : base;
  }
  if (/\s*[–—-]\s*20\d{2}\s*$/.test(base)) {
    const candidate = base.replace(/\s*[–—-]\s*20\d{2}\s*$/, monthSuffix);
    return candidate.length <= EDITORIAL_TITLE_SOFT_MAX ? candidate : base;
  }
  // Pokud už titulek aktuální rok obsahuje uvnitř (např. "Revolut výhody 2026: ..."), nedělat duplicitní rok
  if (new RegExp(`\\b${year}\\b`).test(base)) {
    return base;
  }
  const candidate = `${base}${monthSuffix}`;
  return candidate.length <= EDITORIAL_TITLE_SOFT_MAX ? candidate : base;
}

function pickCompactTitle(candidates: string[], maxLen = ESHOP_TITLE_SOFT_MAX): string {
  for (const candidate of candidates) {
    if (candidate.length <= maxLen) return candidate;
  }
  return candidates[candidates.length - 1];
}

/**
 * Sestaví high-CTR Tipli-style SEO <title> a <meta description>:
 * Kombinuje "slevový kód", reálnou slevu i cashback (pokud je aktivní)
 * a drží délku tak, aby Google titulek neořezával na desktopu ani mobilu.
 */
export function buildOfferSeoMetadata(
  offer: OfferSeoInput,
  promos: OfferPromoSeoInput[],
  date: Date = new Date()
): { title: string; description: string } {
  const { lower: monthYearLower, year } = getCzechMonthYear(date);
  const cashbackPhrase = getOfferCashbackSentencePhrase(offer);
  const cashbackShort = getOfferCashbackShortValue(offer);
  const hasCashbackPctTitle =
    Boolean(cashbackShort) && !isZisklyRewardText(offer.userCashbackLabel || "");
  const bestDiscount = extractBestDiscountHighlight(offer, promos);
  const activeCodeCount =
    promos.filter((p) => Boolean(p.code?.trim())).length +
    (offer.promoCode &&
    !promos.some((p) => p.code?.trim().toLowerCase() === offer.promoCode?.trim().toLowerCase())
      ? 1
      : 0);
  const freeShippingPromo = findFreeShippingPromo(promos);
  const couponsAllowed = areCouponsAllowedForOffer(offer.slug);

  // Nefinanční / redakční kategorie (banky, finance, pojištění, extra příjem, bonusy):
  // Zachováme redakční titulek bez duplicitního roku a bez zbytečného přetékání přes ~58 znaků.
  if (!isEshopCategory(offer.category.slug)) {
    const baseTitle = cleanSeoTitle(
      offer.seoTitle ||
        (bestDiscount
          ? `${offer.name}: Sleva a bonus ${bestDiscount.phrase}`
          : `${offer.name}: Recenze, sleva a bonus ${year}`)
    );
    const title = injectFreshMonthYearIntoEditorialTitle(baseTitle, monthYearLower, year);
    const rawDesc = offer.seoDescription || offer.shortDescription;
    const hasCurrentFreshness =
      rawDesc.toLowerCase().includes(monthYearLower) ||
      new RegExp(`ověřeno\\s+${year}\\b`, "i").test(rawDesc);
    const description = truncateMeta(
      hasCurrentFreshness
        ? rawDesc
        : `${rawDesc.replace(/\.+$/, "")}. Ověřené podmínky pro ${monthYearLower}.`
    );
    return { title, description };
  }

  // E-shopy: kompaktní high-CTR vzorce, které zachovávají "cashback X %" i při existující slevě
  // a nepřidávají měsíc/rok, pokud by se titulek v SERP ořezával.
  let title: string;
  if (!couponsAllowed) {
    if (bestDiscount && hasCashbackPctTitle) {
      title = pickCompactTitle([
        `${offer.name} sleva ${bestDiscount.phrase}, cashback ${cashbackShort} – ${monthYearLower}`,
        `${offer.name} sleva ${bestDiscount.phrase} a cashback ${cashbackShort}`,
        `${offer.name} cashback ${cashbackShort} a sleva ${bestDiscount.phrase}`,
      ]);
    } else if (bestDiscount) {
      title = pickCompactTitle([
        `${offer.name} sleva ${bestDiscount.phrase} a akce – ${monthYearLower}`,
        `${offer.name} sleva ${bestDiscount.phrase} a aktuální akce`,
      ]);
    } else if (hasCashbackPctTitle) {
      title = pickCompactTitle([
        `${offer.name} slevy a cashback ${cashbackShort} – ${monthYearLower}`,
        `${offer.name} slevy a cashback ${cashbackShort}`,
      ]);
    } else {
      title = pickCompactTitle([
        `${offer.name} slevy a aktuální akce – ${monthYearLower}`,
        `${offer.name} slevy a aktuální akce`,
      ]);
    }
  } else if (bestDiscount && hasCashbackPctTitle) {
    title = pickCompactTitle([
      `${offer.name} slevový kód ${bestDiscount.phrase}, cashback ${cashbackShort}`,
      `${offer.name} slevový kód a cashback ${cashbackShort}`,
      `${offer.name} slevový kód ${bestDiscount.phrase} & cashback`,
    ]);
  } else if (bestDiscount) {
    title = pickCompactTitle([
      `${offer.name} slevový kód a sleva ${bestDiscount.phrase} – ${monthYearLower}`,
      `${offer.name} slevový kód a sleva ${bestDiscount.phrase}`,
    ]);
  } else if (hasCashbackPctTitle) {
    title = pickCompactTitle([
      `${offer.name} slevový kód a cashback ${cashbackShort} – ${monthYearLower}`,
      `${offer.name} slevový kód a cashback ${cashbackShort}`,
    ]);
  } else {
    title = pickCompactTitle([
      `${offer.name} slevový kód a slevy – ${monthYearLower}`,
      `${offer.name} slevový kód a slevy`,
    ]);
  }

  // Pokud nejsou aktivní kupóny a v DB je kvalitní seoDescription s aktuálním cashback %, použijeme ji
  // (např. Fielmann zmiňuje brýle i čočky + 3,5 % cashback + 50 Kč bonus místo obecné krátké věty).
  const curatedDesc = offer.seoDescription?.replace(/\s+/g, " ").trim() || "";
  if (
    activeCodeCount === 0 &&
    curatedDesc.length >= 100 &&
    hasMatchingOrNoCashbackPercent(curatedDesc, cashbackShort)
  ) {
    return {
      title: cleanSeoTitle(title),
      description: truncateMeta(curatedDesc, 158),
    };
  }

  const parts: string[] = [];
  if (!couponsAllowed) {
    parts.push(
      bestDiscount
        ? `Aktuální slevy ${bestDiscount.phrase} a ověřené akce u ${offer.name}`
        : `Aktuální slevy, výprodeje a ověřené akce u ${offer.name}`
    );
  } else if (activeCodeCount > 0) {
    const codeWord =
      activeCodeCount === 1
        ? "1 ověřený slevový kód"
        : activeCodeCount < 5
          ? `${activeCodeCount} ověřené slevové kódy`
          : `${activeCodeCount} ověřených slevových kódů`;
    parts.push(
      bestDiscount
        ? `${codeWord} a sleva ${bestDiscount.phrase} na ${offer.name}`
        : `${codeWord} a slevy na ${offer.name}`
    );
  } else if (bestDiscount) {
    parts.push(`Aktuální ${offer.name} slevový kód, výprodeje a sleva ${bestDiscount.phrase}`);
  } else {
    parts.push(`Aktuální ${offer.name} slevový kód, slevy a výprodeje`);
  }

  if (freeShippingPromo) {
    parts.push(freeShippingPromo.title);
  }

  if (cashbackPhrase) {
    parts.push(`${cashbackPhrase} přes ZISKLY`);
  }

  const suffix = ` Ověřeno pro ${monthYearLower}.`;
  const mainBody = `${parts.join(" · ")}.`;
  const description =
    mainBody.length + suffix.length <= 158
      ? `${mainBody}${suffix}`
      : `${truncateMeta(mainBody, 158 - suffix.length)}${suffix}`;

  return {
    title: cleanSeoTitle(title),
    description,
  };
}

/**
 * Vrátí úderný Tipli-style H1 nadpis stránky nabídky s dynamickým měsícem a rokem.
 */
export function buildOfferH1(
  offer: OfferSeoInput,
  date: Date = new Date()
): string {
  const { lower: monthYearLower } = getCzechMonthYear(date);

  if (!isEshopCategory(offer.category.slug)) {
    if (offer.category.slug === "pojisteni-a-sluzby") {
      return `${offer.name} sleva a aktuální akce – ${monthYearLower}`;
    }
    if (offer.promoCode) {
      return `${offer.name} bonus a kód – ${monthYearLower}`;
    }
    return `${offer.name} aktuální bonus a akce – ${monthYearLower}`;
  }

  if (!areCouponsAllowedForOffer(offer.slug)) {
    return `${offer.name} slevy a akce – ${monthYearLower}`;
  }

  return `${offer.name} slevový kód a slevy – ${monthYearLower}`;
}

function getEffectiveVerifiedDate(offer: OfferSeoInput, now: Date): Date {
  const candidates = [offer.lastVerifiedAt, offer.updatedAt].filter(
    (d): d is Date => d instanceof Date && !Number.isNaN(d.getTime()) && d.getTime() <= now.getTime()
  );
  if (candidates.length === 0) return now;
  candidates.sort((a, b) => b.getTime() - a.getTime());
  return candidates[0];
}

function normalizeForDedup(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildStubForPromo(promo: OfferPromoSeoInput): {
  stubValue: string;
  stubLabel: string;
  tone: OfferDealRow["tone"];
  sortScore: number;
} {
  const hasCode = Boolean(promo.code?.trim());
  const combined = `${promo.badge || ""} ${promo.title}`;
  const discount = parseDiscountFromText(combined);

  if (discount) {
    return {
      stubValue: discount.short,
      stubLabel: hasCode ? "KÓD" : "SLEVA",
      tone: hasCode ? "code" : "discount",
      sortScore:
        (hasCode ? 10_000 : 5_000) +
        (discount.type === "percent" ? discount.value * 20 : Math.min(discount.value, 5000) / 5),
    };
  }

  if (isFreeShippingPromo(promo)) {
    return {
      stubValue: "ZDARMA",
      stubLabel: "DOPRAVA",
      tone: "shipping",
      sortScore: hasCode ? 9_500 : 4_200,
    };
  }

  if (hasCode) {
    return {
      stubValue: "KÓD",
      stubLabel: "KUPÓN",
      tone: "code",
      sortScore: 9_000,
    };
  }

  const safeBadge = getSafePromoBadge(promo.badge, promo.code, promo.title);
  if (safeBadge && /výprodej|sale|outlet/i.test(`${safeBadge} ${promo.title}`)) {
    return {
      stubValue: "SLEVY",
      stubLabel: "VÝPRODEJ",
      tone: "discount",
      sortScore: 3_500,
    };
  }

  return {
    stubValue: "AKCE",
    stubLabel: "OVĚŘENO",
    tone: "deal",
    sortScore: 3_000,
  };
}

function buildCategoryEvergreenDeals(
  offer: OfferSeoInput,
  monthYearLower: string,
  verifiedDate: Date,
  hasFreeShippingAlready: boolean,
  hasCashback: boolean
): OfferDealRow[] {
  const trackingSlug = offer.trackingSlug || offer.slug;
  const revealUrl = `/go/${trackingSlug}`;
  const rows: OfferDealRow[] = [];

  const pushDeal = (
    suffix: string,
    stubValue: string,
    stubLabel: string,
    tone: OfferDealRow["tone"],
    title: string,
    description: string,
    ctaLabel = "Získat slevu"
  ) => {
    rows.push({
      id: `evergreen-${offer.slug}-${suffix}`,
      stubValue,
      stubLabel,
      tone,
      title,
      description,
      code: null,
      revealUrl,
      revealId: `${offer.slug}-deal-${suffix}`,
      ctaLabel,
      validUntil: null,
      validityText: "Platí do odvolání",
      verifiedDate,
      showCashbackTag: hasCashback,
      isRealPromo: false,
    });
  };

  if (TRAVEL_OFFER_SLUGS.has(offer.slug)) {
    pushDeal(
      "first-minute",
      "AKCE",
      "FIRST MINUTE",
      "discount",
      `First Minute a včasné rezervace dovolené u ${offer.name} (${monthYearLower})`,
      `Nejširší výběr hotelů, nižší zálohy a zvýhodněné ceny při včasné rezervaci u ${offer.name}.`,
      "Zobrazit zájezdy"
    );
    pushDeal(
      "last-minute",
      "SLEVY",
      "LAST MINUTE",
      "discount",
      `Aktuální Last Minute zájezdy a zlevněné pobyty na ${offer.name}`,
      `Průběžně aktualizované Last Minute termíny s odlety z ČR za nejnižší ceny.`,
      "Získat slevu"
    );
    pushDeal(
      "kompletni-nabidka",
      "ONLINE",
      "DOVOLENÁ",
      "deal",
      `Kompletní přehled akčních zájezdů a pobytů na ${offer.name}`,
      `Přejděte přímo na aktuální nabídku partnera ${offer.name} bez nutnosti zadávat kód.`,
      "Přejít na nabídku"
    );
    return rows;
  }

  switch (offer.category.slug) {
    case "banky":
    case "finance": {
      pushDeal(
        "online-zalozeni",
        "ONLINE",
        "VÝHODA",
        "deal",
        `Online sjednání a aktuální podmínky pro nové klienty u ${offer.name} (${monthYearLower})`,
        `Založte si účet nebo službu u ${offer.name} jednoduše online přes ověřený odkaz ZISKLY.`,
        "Přejít na nabídku"
      );
      pushDeal(
        "aktualni-akce",
        "AKCE",
        "OVĚŘENO",
        "discount",
        `Aktuální uvítací výhody a benefity u ${offer.name}`,
        `Přehled všech aktivních podmínek a výhod u ${offer.name} ověřený pro ${monthYearLower}.`,
        "Získat výhodu"
      );
      pushDeal(
        "oficialni-web",
        "TIP",
        "ZISKLY",
        "deal",
        `Oficiální nabídka ${offer.name} bez poplatků navíc`,
        `Přejděte přímo na partnerskou stránku ${offer.name} — stejné nebo výhodnější podmínky.`,
        "Otevřít nabídku"
      );
      return rows;
    }

    case "pojisteni-a-sluzby": {
      pushDeal(
        "online-sleva",
        "ONLINE",
        "SLEVA",
        "discount",
        `Online sjednání a zvýhodněné ceny u ${offer.name} (${monthYearLower})`,
        `Sjednejte si službu u ${offer.name} přímo online a získejte aktuální internetové ceny bez čekání.`,
        "Získat slevu"
      );
      pushDeal(
        "kalkulace",
        "ZDARMA",
        "KALKULACE",
        "deal",
        `Nezávazná online kalkulace a srovnání tarifů u ${offer.name}`,
        `Spočítejte si cenu za pár minut online a prohlédněte si aktuální akční nabídky.`,
        "Spočítat cenu"
      );
      pushDeal(
        "prehled-akci",
        "AKCE",
        "OVĚŘENO",
        "deal",
        `Aktuální sezónní akce a výhody pro zákazníky ${offer.name}`,
        `Ověřený odkaz na aktuální akční nabídku ${offer.name} platnou pro ${monthYearLower}.`,
        "Přejít na nabídku"
      );
      return rows;
    }

    case "extra-prijem": {
      pushDeal(
        "registrace",
        "ONLINE",
        "BONUS",
        "discount",
        `Rychlá online registrace u ${offer.name} s nárokem na odměnu (${monthYearLower})`,
        `Registrujte se přes ověřený partnerský odkaz ZISKLY a splňte podmínky pro připsání bonusu.`,
        "Získat bonus"
      );
      pushDeal(
        "podminky",
        "AKCE",
        "OVĚŘENO",
        "deal",
        `Aktuální podmínky a přehled odměn pro nové partnery ${offer.name}`,
        `Přejděte přímo k registraci u ${offer.name} a získejte všechny dostupné vstupní výhody.`,
        "Přejít k registraci"
      );
      pushDeal(
        "tip",
        "TIP",
        "ZISKLY",
        "deal",
        `Flexibilní výdělek přes ${offer.name} — začněte ještě dnes`,
        `Sledujte aktuální bonusové akce a uvítací odměny pro ${monthYearLower}.`,
        "Zobrazit nabídku"
      );
      return rows;
    }

    default: {
      // E-shopové kategorie
      pushDeal(
        "vyprodej",
        "SLEVY",
        "VÝPRODEJ",
        "discount",
        `Aktuální výprodej a zlevněné zboží na ${offer.name} (${monthYearLower})`,
        `Prohlédněte si všechny probíhající slevy a akční nabídky přímo v e-shopu ${offer.name} — kód v košíku není potřeba.`,
        "Získat slevu"
      );

      const categoryDealMap: Record<string, { stub: string; label: string; title: string; desc: string }> = {
        "moda-a-doplnky": {
          stub: "AKCE",
          label: "MÓDA",
          title: `Sezónní slevy na módu, obuv a doplňky v e-shopu ${offer.name}`,
          desc: `Zlevněné kolekce, outlety a nejprodávanější kousky na ${offer.name} za akční ceny.`,
        },
        elektro: {
          stub: "AKCE",
          label: "ELEKTRO",
          title: `Akční ceny na elektroniku a příslušenství na ${offer.name}`,
          desc: `Vybrané produkty, bestsellery a cenové hity v e-shopu ${offer.name} pro ${monthYearLower}.`,
        },
        "dum-a-zahrada": {
          stub: "AKCE",
          label: "DŮM A BYT",
          title: `Výhodné nabídky pro dům, byt a zahradu na ${offer.name}`,
          desc: `Aktuální slevové akce na vybavení domácnosti, nářadí i sezónní zboží u ${offer.name}.`,
        },
        "krasa-a-zdravi": {
          stub: "AKCE",
          label: "KRÁSA",
          title: `Akční nabídky a výhodná balení pro zdraví a krásu na ${offer.name}`,
          desc: `Zlevněné bestsellery, dárkové sady a časově omezené akce na ${offer.name}.`,
        },
        "nakupy-a-volny-cas": {
          stub: "AKCE",
          label: "VOLNÝ ČAS",
          title: `Zlevněné vybavení pro sport, děti a volný čas na ${offer.name}`,
          desc: `Sezónní výprodeje a ověřené akční ceny na vybraný sortiment u ${offer.name}.`,
        },
        "zvirata-a-darky": {
          stub: "AKCE",
          label: "VÝHODNĚ",
          title: `Výhodná balení, dárkové tipy a akční nabídky na ${offer.name}`,
          desc: `Aktuálně zlevněné produkty a oblíbené novinky přímo v e-shopu ${offer.name}.`,
        },
      };

      const catDeal = categoryDealMap[offer.category.slug] || {
        stub: "AKCE",
        label: "TOP TIP",
        title: `Sezónní akce a nejprodávanější produkty na ${offer.name}`,
        desc: `Aktuálně zvýhodněné produkty a cenové hity na ${offer.name} pro ${monthYearLower}.`,
      };

      pushDeal("kategorie", catDeal.stub, catDeal.label, "deal", catDeal.title, catDeal.desc, "Získat slevu");

      if (!hasFreeShippingAlready) {
        pushDeal(
          "doprava",
          "TIP",
          "DOPRAVA",
          "shipping",
          `Doprava zdarma a aktuální podmínky doručení na ${offer.name}`,
          `Zkontrolujte aktuální hranici pro dopravu zdarma nebo akční doručení přímo v e-shopu ${offer.name}.`,
          "Přejít do obchodu"
        );
      }

      pushDeal(
        "novinky",
        "ONLINE",
        "AKCE",
        "deal",
        `Všechny ověřené slevy, novinky a zvýhodněné sety na ${offer.name}`,
        `Přejděte na oficiální e-shop ${offer.name} přes ZISKLY a nakupte za aktuálně nejlepší ceny.`,
        "Přejít do obchodu"
      );

      return rows;
    }
  }
}

/**
 * Vrátí krátkou vizuální hodnotu pro kartu staršího/vypršelého kupónu (např. "25%", "200 Kč", "DOPRAVA", "KÓD").
 */
export function extractExpiredCardDisplayValue(promo: {
  title: string;
  badge?: string | null;
  code?: string | null;
}): string {
  const discount = parseDiscountFromText(`${promo.badge || ""} ${promo.title}`);
  if (discount) {
    return discount.type === "percent" ? `${discount.value}%` : discount.short;
  }
  if (isFreeShippingPromo(promo)) {
    return "DOPRAVA";
  }
  return promo.code?.trim() ? "KÓD" : "AKCE";
}

/**
 * Sestaví sjednocený seznam prokliknutelných Tipli-style akcí a slev pro KAŽDOU nabídku:
 * 1) Reálné promo kódy a akce z databáze (seřazené od kódů a nejvyšších slev)
 * 2) Hlavní promo kód nabídky (pokud existuje a není duplicitní)
 * 3) Dedikovaný prokliknutelný řádek pro Cashback / ZISKLY odměnu (pokud je povolený)
 * 4) Poctivé, kategorii přizpůsobené akce bez vymyšlených procent, aby každá nabídka měla alespoň 4 klikatelné akce.
 */
export function buildOfferDealRows(
  offer: OfferSeoInput,
  promos: OfferPromoSeoInput[],
  date: Date = new Date()
): OfferDealRow[] {
  const { lower: monthYearLower } = getCzechMonthYear(date);
  const trackingSlug = offer.trackingSlug || offer.slug;
  const verifiedDate = getEffectiveVerifiedDate(offer, date);
  const cashbackFull = getOfferCashbackLabel(offer);
  const cashbackShort = getOfferCashbackShortValue(offer);
  const hasCashback = Boolean(cashbackFull && cashbackShort);
  const isZisklyReward = Boolean(cashbackFull && isZisklyRewardText(cashbackFull));

  // 1. Seřadit a odduplikovat reálné DB promo akce
  const enrichedPromos = promos
    .map((promo, index) => {
      const stub = buildStubForPromo(promo);
      const cleanTitle = sanitizeCodeFromCopy(promo.title, promo.code);
      const cleanDesc = promo.description
        ? sanitizeCodeFromCopy(promo.description, promo.code)
        : null;
      const timeBonus = promo.validUntil ? 120 : 0;
      return {
        promo,
        cleanTitle,
        cleanDesc,
        stub,
        sortScore: stub.sortScore + timeBonus - index * 0.01,
      };
    })
    .sort((a, b) => b.sortScore - a.sortScore);

  const dedupedPromos: typeof enrichedPromos = [];
  for (const item of enrichedPromos) {
    const normTitle = normalizeForDedup(item.cleanTitle);
    const itemDiscount = parseDiscountFromText(`${item.promo.badge || ""} ${item.cleanTitle}`);
    const isNearDuplicate = dedupedPromos.some((kept) => {
      if ((kept.promo.code || "").toLowerCase() !== (item.promo.code || "").toLowerCase()) {
        return false;
      }
      const keptNorm = normalizeForDedup(kept.cleanTitle);
      if (keptNorm === normTitle) return true;
      // Stejný prefix + stejná sleva (např. "XMAS SALE: Slevy až 50 %..." vs "XMAS SALE až 50%")
      const prefixA = keptNorm.slice(0, 10);
      const prefixB = normTitle.slice(0, 10);
      const keptDiscount = parseDiscountFromText(`${kept.promo.badge || ""} ${kept.cleanTitle}`);
      return (
        prefixA.length >= 8 &&
        prefixA === prefixB &&
        itemDiscount !== null &&
        keptDiscount !== null &&
        itemDiscount.type === keptDiscount.type &&
        itemDiscount.value === keptDiscount.value
      );
    });
    if (!isNearDuplicate) {
      dedupedPromos.push(item);
    }
  }

  const rows: OfferDealRow[] = [];

  // 2. Hlavní offer.promoCode (pokud už není v OfferPromo)
  const trimmedOfferCode = offer.promoCode?.trim();
  const offerCodeAlreadyInPromos =
    Boolean(trimmedOfferCode) &&
    dedupedPromos.some(
      (p) => p.promo.code?.trim().toLowerCase() === trimmedOfferCode!.toLowerCase()
    );

  if (trimmedOfferCode && !offerCodeAlreadyInPromos) {
    const bonusDiscount = offer.bonus
      ? parseDiscountFromText(offer.bonus, { ignoreCashbackPercent: true })
      : null;
    const isReferral = Boolean(offer.promoCodeNote && /doporu|referral/i.test(offer.promoCodeNote));
    rows.push({
      id: `offer-code-${offer.slug}`,
      stubValue: bonusDiscount ? bonusDiscount.short : "KÓD",
      stubLabel: isReferral ? "BONUS KÓD" : "SLEVOVÝ KÓD",
      tone: "code",
      title: offer.bonus
        ? `${offer.name}: ${sanitizeCodeFromCopy(offer.bonus, trimmedOfferCode)}`
        : `${isReferral ? "Ověřený doporučovací kód" : "Ověřený slevový kód"} pro ${offer.name}`,
      description: offer.promoCodeNote
        ? sanitizeCodeFromCopy(offer.promoCodeNote, trimmedOfferCode)
        : offer.bonusDescription
          ? sanitizeCodeFromCopy(offer.bonusDescription, trimmedOfferCode)
          : null,
      code: trimmedOfferCode,
      revealUrl: `/go/${trackingSlug}`,
      revealId: `${offer.slug}-deal-code`,
      ctaLabel: "Zobrazit kód",
      validUntil: null,
      validityText: "Platí do odvolání",
      verifiedDate,
      showCashbackTag: hasCashback,
      isRealPromo: true,
    });
  }

  // 3. Přidat reálné DB promos
  for (const item of dedupedPromos) {
    const hasCode = Boolean(item.promo.code?.trim());
    rows.push({
      id: item.promo.id,
      stubValue: item.stub.stubValue,
      stubLabel: item.stub.stubLabel,
      tone: item.stub.tone,
      title: item.cleanTitle,
      description: item.cleanDesc,
      code: item.promo.code || null,
      revealUrl: `/go/promo/${item.promo.trackingSlug}`,
      revealId: hasCode ? item.promo.trackingSlug : `promo-${item.promo.trackingSlug}`,
      ctaLabel: hasCode ? "Zobrazit kód" : "Získat slevu",
      validUntil: item.promo.validUntil ?? null,
      validityText: "Platí do odvolání",
      verifiedDate,
      showCashbackTag: hasCashback,
      isRealPromo: true,
    });
  }

  // 4. Hlavní bonus nabídky (pokud obsahuje konkrétní výhodu a ještě nemáme žádné DB promos ani kódový řádek)
  if (offer.bonus && rows.length === 0) {
    const bonusDiscount = parseDiscountFromText(offer.bonus, { ignoreCashbackPercent: true });
    const bonusIsOnlyCashback =
      hasCashback &&
      !bonusDiscount &&
      /cashback|odměn/i.test(offer.bonus) &&
      offer.bonus.length < 48;

    if (!bonusIsOnlyCashback) {
      rows.push({
        id: `offer-bonus-${offer.slug}`,
        stubValue: bonusDiscount ? bonusDiscount.short : "BONUS",
        stubLabel: bonusDiscount
          ? isEshopCategory(offer.category.slug)
            ? "SLEVA"
            : "BONUS"
          : "AKCE",
        tone: "discount",
        title: `${offer.name}: ${offer.bonus}`,
        description: offer.bonusDescription || null,
        code: null,
        revealUrl: `/go/${trackingSlug}`,
        revealId: `${offer.slug}-main-bonus`,
        ctaLabel: isEshopCategory(offer.category.slug) ? "Získat slevu" : "Získat bonus",
        validUntil: null,
        validityText: "Platí do odvolání",
        verifiedDate,
        showCashbackTag: hasCashback && !/cashback/i.test(offer.bonus),
        isRealPromo: true,
      });
    }
  }

  // 5. Dedikovaný klikací řádek pro Cashback / ZISKLY odměnu (vložíme na přední pozici za top promo kódy/slevy)
  if (hasCashback && cashbackShort && cashbackFull) {
    const isServiceOffer = !isEshopCategory(offer.category.slug);
    const cashbackRow: OfferDealRow = {
      id: `cashback-${offer.slug}`,
      stubValue: cashbackShort,
      stubLabel: isZisklyReward ? "ODMĚNA" : "CASHBACK",
      tone: "cashback",
      title: isZisklyReward
        ? `${cashbackFull} při využití ${offer.name} přes ZISKLY`
        : isServiceOffer
          ? `Cashback ${cashbackShort} zpět při sjednání u ${offer.name}`
          : `Cashback ${cashbackShort} zpět z každého nákupu na ${offer.name}`,
      description: isZisklyReward
        ? `Přejděte přes náš ověřený odkaz na ${offer.name} a po splnění podmínek vám připíšeme odměnu do ZISKLY peněženky.`
        : isServiceOffer
          ? `Sjednejte službu u ${offer.name} po prokliku z ZISKLY.cz a získejte ${cashbackShort} zpět do své ZISKLY peněženky.`
          : `Nakupte na ${offer.name} po prokliku z ZISKLY.cz a získejte ${cashbackShort} z objednávky zpět — lze kombinovat s výprodeji.`,
      code: null,
      revealUrl: `/go/${trackingSlug}`,
      revealId: `${offer.slug}-cashback-deal`,
      ctaLabel: isZisklyReward ? "Získat odměnu" : "Získat cashback",
      validUntil: null,
      validityText: "Platí dlouhodobě",
      verifiedDate,
      showCashbackTag: false,
      isRealPromo: true,
    };

    // Pokud je víc reálných promos, vložíme cashback hned za první 2 top slevy (nebo na konec pokud jich je <= 2)
    const insertIdx = Math.min(rows.length, 2);
    rows.splice(insertIdx, 0, cashbackRow);
  }

  // 6. Doplnění poctivých, kategorii přizpůsobených klikacích akcí, aby každá nabídka měla min. 4 akce
  const MIN_DEAL_ROWS = 4;
  if (rows.length < MIN_DEAL_ROWS) {
    const hasFreeShippingAlready =
      promos.some((p) => isFreeShippingPromo(p)) ||
      rows.some((r) => r.tone === "shipping");
    const evergreenCandidates = buildCategoryEvergreenDeals(
      offer,
      monthYearLower,
      verifiedDate,
      hasFreeShippingAlready,
      hasCashback
    );
    for (const candidate of evergreenCandidates) {
      if (rows.length >= MIN_DEAL_ROWS) break;
      rows.push(candidate);
    }
  }

  return rows;
}

/**
 * Sloučí redakční FAQ z databáze s automatickými intent FAQ (slevový kód, doprava zdarma, cashback),
 * pokud dané téma v redakčních FAQ ještě není pokryto. Napájí viditelný blok FAQ i JSON-LD FAQPage.
 */
export function buildIntentFaqs(
  offer: OfferSeoInput,
  promos: OfferPromoSeoInput[],
  existingFaqs: IntentFaqItem[],
  date: Date = new Date()
): IntentFaqItem[] {
  const { lower: monthYearLower } = getCzechMonthYear(date);
  const cashbackPhrase = getOfferCashbackSentencePhrase(offer);
  const cashbackShort = getOfferCashbackShortValue(offer);
  const combinedQuestions = existingFaqs.map((f) => f.question.toLowerCase()).join(" | ");
  const extras: IntentFaqItem[] = [];

  if (!isEshopCategory(offer.category.slug)) {
    if (existingFaqs.length < 3 && offer.bonus && !/jak získat|podmínk|bonus/.test(combinedQuestions)) {
      extras.push({
        question: `Jak získat výhodu nebo bonus u ${offer.name} (${monthYearLower})?`,
        answer: `Pro získání aktuální nabídky (${offer.bonus}) přejděte na ${offer.name} přes tlačítko na této stránce a splňte uvedené podmínky registrace či první transakce${offer.promoCode ? ` (využijte uvedený kód)` : ""}.`,
      });
    }
    if (existingFaqs.length + extras.length < 3 && cashbackShort && cashbackPhrase && !/cashback|odměn|přips/.test(combinedQuestions)) {
      extras.push({
        question: `Kdy se na ZISKLY.cz připíše odměna za ${offer.name}?`,
        answer: `Po prokliku přihlášeného uživatele na ${offer.name} a splnění podmínek partnera se ${cashbackPhrase} připíše do vaší ZISKLY peněženky po schválení partnerem; výplata na bankovní účet je zdarma od 250 Kč.`,
      });
    }
    return [...existingFaqs, ...extras];
  }

  const activeCodeCount =
    promos.filter((p) => Boolean(p.code?.trim())).length +
    (offer.promoCode &&
    !promos.some((p) => p.code?.trim().toLowerCase() === offer.promoCode?.trim().toLowerCase())
      ? 1
      : 0);
  const freeShippingPromo = findFreeShippingPromo(promos);
  const couponsAllowed = areCouponsAllowedForOffer(offer.slug);

  if (couponsAllowed && !/slevov[ýy]\s*k[óo]d|kup[óo]n/.test(combinedQuestions)) {
    extras.push({
      question: `Jak získat a uplatnit slevový kód na ${offer.name}?`,
      answer:
        activeCodeCount > 0
          ? `Pro ${offer.name} aktuálně evidujeme ${activeCodeCount} ${activeCodeCount === 1 ? "ověřený slevový kód" : activeCodeCount < 5 ? "ověřené slevové kódy" : "ověřených slevových kódů"} (${monthYearLower}). Klikněte na tlačítko „Zobrazit kód“ u vybrané akce výše, kód zkopírujte a vložte jej v nákupním košíku e-shopu ${offer.name} před dokončením objednávky.`
          : `Všechny ověřené slevové kódy a promo akce pro ${offer.name} kontrolujeme průběžně (${monthYearLower}). Pokud aktuálně není potřeba zadávat textový kupón, můžete využít probíhající slevové akce výše${cashbackPhrase ? ` a k nákupu získat ${cashbackPhrase} zpět` : ""}.`,
    });
  }

  if (!/doprav[auy]\s+zdarma|poštovn/.test(combinedQuestions) && !TRAVEL_OFFER_SLUGS.has(offer.slug)) {
    extras.push({
      question: `Nabízí ${offer.name} dopravu zdarma?`,
      answer: freeShippingPromo
        ? `Ano, pro ${offer.name} je aktuálně dostupná akce „${freeShippingPromo.title}“. Klikněte na ni v přehledu akcí výše a přejděte přímo do e-shopu.${cashbackPhrase ? ` Navíc k nákupu získáte ${cashbackPhrase}.` : ""}`
        : `Podmínky dopravy zdarma na ${offer.name} se odvíjejí od minimální hodnoty košíku nebo sezónních akcí (např. Dny dopravy zdarma). Aktuální limity a akce na poštovné zdarma průběžně sledujeme a zobrazujeme přímo v přehledu akcí výše.`,
    });
  }

  if (!/cashback/.test(combinedQuestions)) {
    extras.push({
      question: `Jak funguje cashback na ${offer.name} přes ZISKLY?`,
      answer:
        cashbackShort && cashbackPhrase
          ? `Při nákupu na ${offer.name} po prokliku z ZISKLY.cz vám vrátíme ${cashbackShort} z ceny zboží (bez DPH a dopravy) zpět do vaší ZISKLY peněženky. Stačí být přihlášený, mít povolené cookies a dokončit objednávku v témže okně prohlížeče.`
          : `Partner ${offer.name} v rámci svých podmínek aktuálně neumožňuje poskytování cashbacku. Přes ZISKLY.cz však můžete zdarma využívat všechny ověřené slevy a aktuální akce.`,
    });
  }

  if (cashbackShort && cashbackPhrase && !/kdy\s+(?:se|mi)\s+(?:připíše|schvál)|výplat/.test(combinedQuestions)) {
    extras.push({
      question: `Kdy se na ${offer.name} připíše a schválí cashback?`,
      answer: `Nákup na ${offer.name} se v ZISKLY peněžence obvykle zobrazí do 48 hodin jako čekající. Ke schválení k výplatě (od 250 Kč zdarma na bankovní účet) dochází po uplynutí zákonné lhůty pro vrácení zboží a potvrzení objednávky obchodem, standardně do 30 až 60 dnů.`,
    });
  }

  if ((couponsAllowed || Boolean(cashbackShort)) && !/vrácen|storn/.test(combinedQuestions)) {
    extras.push({
      question: `Co se stane při vrácení zboží nebo stornu objednávky na ${offer.name}?`,
      answer: `Při stornu nebo úplném vrácení zboží ve 14denní lhůtě se nárok na cashback ruší a případný jednorázový kupón nelze použít opakovaně. Pokud vrátíte jen část objednávky, většina partnerů schválí poměrný cashback za ponechané položky.`,
    });
  }

  if (cashbackShort && cashbackPhrase && !/výluk|neplatí|dárkov|adblock/.test(combinedQuestions)) {
    extras.push({
      question: `Jaké jsou hlavní výluky z cashbacku u ${offer.name}?`,
      answer: `Cashback u ${offer.name} se standardně nevztahuje na nákup dárkových poukazů, cenu dopravy a DPH, stornované objednávky ani na nákupy dokončené v mobilní aplikaci nebo se zapnutým AdBlockem.${
        couponsAllowed
          ? " Vyvarujte se také cizích slevových kódů mimo ZISKLY.cz, které mohou měření přepsat."
          : " Partner navíc nepovoluje kombinaci s veřejnými kupónovými weby."
      }`,
    });
  }

  return [...existingFaqs, ...extras];
}
