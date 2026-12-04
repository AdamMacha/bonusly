import { cleanSeoTitle } from "@/lib/seo";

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
]);

const FREE_SHIPPING_REGEX =
  /doprav[auy]\s+zdarma|poštovn[éé]\s+zdarma|free\s*shipping|doručení\s+zdarma/i;

export interface OfferSeoInput {
  slug: string;
  name: string;
  shortDescription: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  cashbackAllowed: boolean;
  userCashbackLabel?: string | null;
  rewardAmount?: number | null;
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
}

export interface IntentFaqItem {
  question: string;
  answer: string;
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
 * Určí, zda nabídka patří do e-shopové kategorie, kde uživatelé hledají
 * "[značka] slevový kód", "[značka] doprava zdarma" a "[značka] cashback".
 */
export function isEshopCategory(categorySlug: string): boolean {
  return !NON_ESHOP_CATEGORY_SLUGS.has(categorySlug);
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

export function getOfferCashbackLabel(offer: OfferSeoInput): string | null {
  if (!offer.cashbackAllowed) return null;
  const trimmed = offer.userCashbackLabel?.trim();
  if (trimmed) return trimmed;
  if (offer.rewardAmount && offer.rewardAmount > 0) {
    return `${offer.rewardAmount.toLocaleString("cs-CZ")} Kč`;
  }
  return null;
}

function truncateMeta(text: string, maxLen = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 100 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:\-–]+$/, "")}…`;
}

/**
 * Sestaví high-CTR SEO <title> a <meta description> cílící na vyhledávací záměry
 * "[značka] slevový kód", "[značka] doprava zdarma" a "[značka] cashback" (s dynamickým měsícem a rokem).
 */
export function buildOfferSeoMetadata(
  offer: OfferSeoInput,
  promos: OfferPromoSeoInput[],
  date: Date = new Date()
): { title: string; description: string } {
  const { capitalized: monthYear, lower: monthYearLower, year } = getCzechMonthYear(date);
  const cashbackLabel = getOfferCashbackLabel(offer);
  const activeCodeCount = promos.filter((p) => Boolean(p.code?.trim())).length;
  const freeShippingPromo = findFreeShippingPromo(promos);

  // Pro banky, investice, pojištění a extra příjem zachováme redakční finanční SEO
  if (!isEshopCategory(offer.category.slug)) {
    const baseTitle = cleanSeoTitle(
      offer.seoTitle || `${offer.name}: Recenze a bonus ${year}`
    );
    const title = /\b20\d{2}\b/.test(baseTitle)
      ? baseTitle
      : `${baseTitle} (${monthYear})`;
    const description = truncateMeta(
      offer.seoDescription || offer.shortDescription
    );
    return { title, description };
  }

  // E-shopy: Tipli-style targeting na 3 nejhledanější dotazy + čerstvý měsíc/rok
  let title: string;
  if (cashbackLabel && freeShippingPromo) {
    title = `${offer.name} slevový kód, doprava zdarma a cashback ${cashbackLabel} (${monthYear})`;
  } else if (cashbackLabel) {
    title = `${offer.name} slevový kód (${monthYear}) + Cashback ${cashbackLabel} & doprava zdarma`;
  } else if (freeShippingPromo) {
    title = `${offer.name} slevový kód a doprava zdarma (${monthYear}) | Kupóny a akce`;
  } else {
    title = `${offer.name} slevový kód a kupóny (${monthYear}) | Doprava zdarma & akce`;
  }

  const parts: string[] = [];
  if (activeCodeCount > 0) {
    const codeWord =
      activeCodeCount === 1
        ? "1 ověřený slevový kód"
        : activeCodeCount < 5
          ? `${activeCodeCount} ověřené slevové kódy`
          : `${activeCodeCount} ověřených slevových kódů`;
    parts.push(`${codeWord} pro ${offer.name}`);
  } else {
    parts.push(`Aktuální ${offer.name} slevové kódy, kupóny a výprodeje`);
  }

  if (freeShippingPromo) {
    parts.push(freeShippingPromo.title);
  } else {
    parts.push("tipy na dopravu zdarma");
  }

  if (cashbackLabel) {
    parts.push(`cashback ${cashbackLabel} zpět z nákupu přes BONUSLY`);
  }

  const description = truncateMeta(
    `${parts.join(" · ")}. Ověřeno pro ${monthYearLower} bez zbytečného hledání.`
  );

  return {
    title: cleanSeoTitle(title),
    description,
  };
}

/**
 * Vrátí optimalizovaný H1 nadpis stránky nabídky.
 */
export function buildOfferH1(
  offer: OfferSeoInput,
  date: Date = new Date()
): string {
  if (!isEshopCategory(offer.category.slug)) {
    return offer.name;
  }
  const { capitalized: monthYear } = getCzechMonthYear(date);
  const cashbackLabel = getOfferCashbackLabel(offer);
  if (cashbackLabel) {
    return `${offer.name} – slevové kódy, cashback ${cashbackLabel} a doprava zdarma (${monthYear})`;
  }
  return `${offer.name} – slevové kódy, kupóny a doprava zdarma (${monthYear})`;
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
  if (!isEshopCategory(offer.category.slug)) {
    return existingFaqs;
  }

  const { lower: monthYearLower } = getCzechMonthYear(date);
  const cashbackLabel = getOfferCashbackLabel(offer);
  const activeCodeCount = promos.filter((p) => Boolean(p.code?.trim())).length;
  const freeShippingPromo = findFreeShippingPromo(promos);

  const combinedQuestions = existingFaqs.map((f) => f.question.toLowerCase()).join(" | ");
  const extras: IntentFaqItem[] = [];

  if (!/slevov[ýy]\s*k[óo]d|kup[óo]n/.test(combinedQuestions)) {
    extras.push({
      question: `Jak získat a uplatnit slevový kód na ${offer.name}?`,
      answer:
        activeCodeCount > 0
          ? `Pro ${offer.name} aktuálně evidujeme ${activeCodeCount} ${activeCodeCount === 1 ? "ověřený slevový kód" : activeCodeCount < 5 ? "ověřené slevové kódy" : "ověřených slevových kódů"} (${monthYearLower}). Klikněte na tlačítko „Zobrazit kód“ u vybrané akce výše, kód zkopírujte a vložte jej v nákupním košíku e-shopu ${offer.name} před dokončením objednávky.`
          : `Všechny ověřené slevové kódy a promo akce pro ${offer.name} kontrolujeme denně (${monthYearLower}). Pokud aktuálně není k dispozici textový kupón, můžete využít probíhající slevové akce výše${cashbackLabel ? ` a k nákupu získat cashback ${cashbackLabel} zpět` : ""}.`,
    });
  }

  if (!/doprav[auy]\s+zdarma|poštovn/.test(combinedQuestions)) {
    extras.push({
      question: `Nabízí ${offer.name} dopravu zdarma?`,
      answer: freeShippingPromo
        ? `Ano, pro ${offer.name} je aktuálně dostupná akce „${freeShippingPromo.title}“. Klikněte na ni v přehledu akcí výše a přejděte přímo do e-shopu.${cashbackLabel ? ` Navíc k nákupu získáte cashback ${cashbackLabel}.` : ""}`
        : `Podmínky dopravy zdarma na ${offer.name} se odvíjejí od minimální hodnoty košíku nebo sezónních akcí (např. Dny dopravy zdarma). Aktuální limity a akce na poštovné zdarma průběžně sledujeme a zobrazujeme přímo v přehledu akcí výše.`,
    });
  }

  if (!/cashback/.test(combinedQuestions)) {
    extras.push({
      question: `Jak funguje cashback na ${offer.name} přes BONUSLY?`,
      answer: cashbackLabel
        ? `Při nákupu na ${offer.name} po prokliku z BONUSLY.cz vám vrátíme ${cashbackLabel} z ceny zboží (bez DPH a dopravy) zpět do vaší BONUSLY peněženky. Stačí být přihlášený, mít povolené cookies a dokončit objednávku v témže okně prohlížeče.`
        : `Partner ${offer.name} v rámci svých podmínek aktuálně neumožňuje poskytování cashbacku. Přes BONUSLY.cz však můžete zdarma využívat všechny ověřené slevové kódy, výprodeje a akce na dopravu zdarma.`,
    });
  }

  return [...existingFaqs, ...extras];
}
