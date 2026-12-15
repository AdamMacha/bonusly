import { prisma } from "@/lib/db";
import { CURATED_COMPARISONS, getBaseUrl, SOCIAL_LINKS } from "@/lib/seo";
import {
  areCouponsAllowedForOffer,
  formatCzShortDate,
  getCzechMonthYear,
  getOfferCashbackLabel,
} from "@/lib/offer-seo";
import { ZISKLY_TOOLS } from "@/lib/tools-data";

/**
 * Normalizuje text pro čistý Markdown v llms.txt a odstraní případné zmínky
 * o interním provizním dělení (50/50).
 */
function cleanLlmLine(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/\r?\n+/g, " ")
    .replace(/\s*\(?\b50\s*\/\s*50\b\)?\s*/gi, " ")
    .replace(/\bvždy\s+50\s*%\s+z\s+(?:naší\s+|partnerské\s+|čisté\s+)*provize[^.)]*[.)]?/gi, "")
    .replace(/\b50\s*%\s*(?:z\s+)?(?:naší\s+|partnerské\s+|čisté\s+)*provize[^.,)]*/gi, "")
    .replace(/\b(?:férov[ýéáou]+\s+)?(?:polovin[auy]?|podíl|dělení)\s+(?:naší\s+|partnerské\s+)*provize[^.,)]*/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}

function formatValidUntilShort(validUntil?: Date | null): string | null {
  if (!validUntil) return null;
  if (validUntil.getUTCFullYear() >= 2029) return "dlouhodobě";
  return `do ${validUntil.toLocaleDateString("cs-CZ", { timeZone: "UTC" })}`;
}

async function loadLlmsDataset() {
  const now = new Date();

  const [categories, offers, articles] = await Promise.all([
    prisma.category.findMany({
      orderBy: { order: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        _count: { select: { offers: { where: { active: true } } } },
      },
    }),
    prisma.offer.findMany({
      where: { active: true },
      orderBy: [{ priority: "desc" }, { featured: "desc" }, { rating: "desc" }],
      select: {
        slug: true,
        name: true,
        shortDescription: true,
        bonus: true,
        bonusDescription: true,
        promoCode: true,
        promoCodeNote: true,
        rating: true,
        priority: true,
        cashbackAllowed: true,
        userCashbackLabel: true,
        rewardAmount: true,
        pros: true,
        requirements: true,
        lastVerifiedAt: true,
        updatedAt: true,
        category: { select: { slug: true, name: true } },
        promos: {
          where: {
            active: true,
            OR: [{ validUntil: null }, { validUntil: { gte: now } }],
          },
          orderBy: [{ order: "asc" }],
          select: {
            title: true,
            badge: true,
            code: true,
            validUntil: true,
          },
        },
      },
    }),
    prisma.article.findMany({
      where: { draft: false },
      orderBy: { publishedAt: "desc" },
      select: {
        slug: true,
        title: true,
        excerpt: true,
        publishedAt: true,
        category: { select: { name: true } },
      },
    }),
  ]);

  return { now, categories, offers, articles };
}

type LlmsOffer = Awaited<ReturnType<typeof loadLlmsDataset>>["offers"][number];

function formatCzechOfferCount(count: number): string {
  if (count === 1) return "1 nabídka";
  if (count >= 2 && count <= 4) return `${count} nabídky`;
  return `${count} nabídek`;
}

function formatSafeCashbackLabel(offer: LlmsOffer): string | null {
  const raw = getOfferCashbackLabel(offer);
  if (!raw) return null;
  if (/50\s*\/\s*50|50\s*%\s*(?:z\s+)?(?:naší\s+|partnerské\s+|čisté\s+)*provize|(?:férov[ýéáou]+\s+)?(?:polovin[auy]?|podíl|dělení)\s+(?:naší\s+|partnerské\s+)*provize/i.test(raw)) {
    return "Cashback přes ZISKLY";
  }
  return cleanLlmLine(raw);
}

function formatOfferInlineSummary(offer: LlmsOffer): string {
  const details: string[] = [];
  const cashback = formatSafeCashbackLabel(offer);
  const couponsAllowed = areCouponsAllowedForOffer(offer.slug);

  if (offer.bonus) {
    details.push(`Výhoda: ${cleanLlmLine(offer.bonus)}`);
  }
  if (cashback && !(offer.bonus && offer.bonus.toLowerCase().includes(cashback.toLowerCase()))) {
    details.push(cashback);
  }
  if (couponsAllowed && offer.promoCode?.trim()) {
    details.push(`Kód: ${offer.promoCode.trim()}`);
  } else if (couponsAllowed) {
    const firstPromoCode = offer.promos.find((p) => Boolean(p.code?.trim()))?.code?.trim();
    if (firstPromoCode) {
      details.push(`Kód: ${firstPromoCode}`);
    }
  }
  if (offer.promos.length > 0) {
    const promoWord =
      offer.promos.length === 1
        ? "1 aktivní akce"
        : offer.promos.length < 5
          ? `${offer.promos.length} aktivní akce`
          : `${offer.promos.length} aktivních akcí`;
    details.push(promoWord);
  }

  const desc = cleanLlmLine(offer.shortDescription);
  return details.length > 0 ? `${details.join(" | ")} — ${desc}` : desc;
}

function collectVerifiedCodes(offers: LlmsOffer[]) {
  const seen = new Set<string>();
  const items: Array<{
    offerName: string;
    offerSlug: string;
    code: string;
    title: string;
    validText: string | null;
  }> = [];

  for (const offer of offers) {
    if (!areCouponsAllowedForOffer(offer.slug)) continue;

    if (offer.promoCode?.trim()) {
      const code = offer.promoCode.trim();
      const key = `${offer.slug}::${code.toUpperCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        items.push({
          offerName: offer.name,
          offerSlug: offer.slug,
          code,
          title: cleanLlmLine(offer.bonus || offer.promoCodeNote || `Ověřený kód pro ${offer.name}`),
          validText: null,
        });
      }
    }

    for (const promo of offer.promos) {
      const code = promo.code?.trim();
      if (!code) continue;
      const key = `${offer.slug}::${code.toUpperCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        offerName: offer.name,
        offerSlug: offer.slug,
        code,
        title: cleanLlmLine(promo.title),
        validText: formatValidUntilShort(promo.validUntil),
      });
    }
  }

  return items;
}

function buildHeaderAndOverview(params: {
  baseUrl: string;
  monthYearLower: string;
  updatedDate: string;
  offersCount: number;
  promosCount: number;
  codesCount: number;
  articlesCount: number;
  isFull: boolean;
}): string[] {
  const {
    baseUrl,
    monthYearLower,
    updatedDate,
    offersCount,
    promosCount,
    codesCount,
    articlesCount,
    isFull,
  } = params;

  return [
    isFull ? "# ZISKLY.cz — Kompletní katalog pro AI (llms-full.txt)" : "# ZISKLY.cz",
    "",
    `> ZISKLY.cz je český nezávislý portál pro ověřené slevové kódy, cashback z online nákupů, bankovní a investiční bonusy, pojištění, energie a finanční kalkulačky. Aktuálně evidujeme ${offersCount} aktivních partnerů, ${promosCount} probíhajících akcí, ${codesCount} ověřených slevových či doporučovacích kódů a ${articlesCount} redakčních článků (aktualizováno ${updatedDate}, ${monthYearLower}).`,
    "",
    "## O projektu ZISKLY.cz",
    "",
    "- **Název značky:** ZISKLY (ZISKLY.cz)",
    "- **Zaměření:** Český trh (CZK), ověřené slevy, kupóny, cashback do ZISKLY peněženky, bankovní účty s bonusem, investiční platformy (ETF, DIP, P2P), pojištění, energie a možnosti extra příjmu.",
    "- **Provozovatel / Redakce:** Adam Mácha / Technologio (IČO: 19421915, U smaltovny 1375/25, 170 00 Praha 7 – Holešovice)",
    `- **Kontakt:** info@ziskly.cz | Web: ${baseUrl}/`,
    `- **Sociální sítě:** ${SOCIAL_LINKS.join(" · ")}`,
    "- **Cena pro uživatele:** Používání portálu, registrace i čerpání cashbacku a slevových kódů jsou zcela zdarma.",
    `- **Strojové indexy:** [Stručný přehled (llms.txt)](${baseUrl}/llms.txt) · [Kompletní katalog (llms-full.txt)](${baseUrl}/llms-full.txt) · [XML Sitemap](${baseUrl}/sitemap_index.xml)`,
    "",
  ];
}

function buildCoreNavigationSection(baseUrl: string): string[] {
  return [
    "## Hlavní sekce a přehledy",
    "",
    `- [Všechny nabídky a partneři](${baseUrl}/nabidky): Kompletní katalog všech ověřených e-shopů, bank, investic, pojištění a služeb.`,
    `- [Aktuální akce a slevové kódy](${baseUrl}/akce-a-kupony): Denně aktualizovaný přehled platných kupónů, výprodejů a promo akcí.`,
    `- [E-shopy s dopravou zdarma](${baseUrl}/doprava-zdarma): Přehled aktuálních akcí na poštovné a doručení zdarma.`,
    `- [Nejlepší bankovní bonusy 2026](${baseUrl}/nejlepsi-bankovni-bonusy-2026): Srovnání běžných a spořicích účtů zdarma s uvítacími bonusy v ČR.`,
    `- [Investiční bonusy a platformy 2026](${baseUrl}/investicni-bonusy-2026): Přehled ETF, DIP a investičních platforem s odměnami za registraci.`,
    `- [Jak funguje cashback na ZISKLY](${baseUrl}/jak-funguje-cashback): Návod, jak získat peníze zpět z online nákupů do ZISKLY peněženky.`,
    `- [Kategorie nabídek](${baseUrl}/kategorie): Procházení partnerů podle oborů (móda, elektro, dům a zahrada, banky, finance, krása aj.).`,
    `- [Srovnání produktů a bank](${baseUrl}/porovnani): Přímá redakční srovnání bankovních účtů, investičních platforem a přivýdělků.`,
    `- [Blog a praktické návody](${baseUrl}/blog): Články o osobních financích, úsporách, daních, investicích a chytrém nakupování.`,
    `- [Jak hodnotíme a ověřujeme nabídky](${baseUrl}/jak-hodnotime): Metodika hodnocení a ověřování podmínek.`,
    `- [O nás](${baseUrl}/o-nas) · [Reklamace cashbacku](${baseUrl}/reklamace) · [Kontakt](${baseUrl}/kontakt)`,
    "",
    "## Finanční kalkulačky a nástroje zdarma",
    "",
    ...ZISKLY_TOOLS.map(
      (tool) => `- [${tool.name}](${baseUrl}${tool.href}): ${cleanLlmLine(tool.description)}`
    ),
    "",
  ];
}

/**
 * Generuje stručný, přehledný /llms.txt dle specifikace llmstxt.org.
 */
export async function generateLlmsTxt(): Promise<string> {
  const baseUrl = getBaseUrl();
  const { now, categories, offers, articles } = await loadLlmsDataset();
  const { lower: monthYearLower } = getCzechMonthYear(now);
  const updatedDate = formatCzShortDate(now);

  const activePromosCount = offers.reduce((sum, o) => sum + o.promos.length, 0);
  const verifiedCodes = collectVerifiedCodes(offers);
  const activeSlugs = new Set(offers.map((o) => o.slug));

  const lines: string[] = [
    ...buildHeaderAndOverview({
      baseUrl,
      monthYearLower,
      updatedDate,
      offersCount: offers.length,
      promosCount: activePromosCount,
      codesCount: verifiedCodes.length,
      articlesCount: articles.length,
      isFull: false,
    }),
    ...buildCoreNavigationSection(baseUrl),
    "## Kategorie nabídek",
    "",
    ...categories
      .filter((c) => c._count.offers > 0)
      .map(
        (c) =>
          `- [${c.name}](${baseUrl}/kategorie/${c.slug}) (${formatCzechOfferCount(c._count.offers)})${
            c.description ? `: ${cleanLlmLine(c.description)}` : ""
          }`
      ),
    "",
    "## TOP partneři a nejoblíbenější nabídky",
    "",
    ...offers.slice(0, 45).map(
      (o) => `- [${o.name}](${baseUrl}/nabidky/${o.slug}): ${formatOfferInlineSummary(o)}`
    ),
    "",
  ];

  if (verifiedCodes.length > 0) {
    lines.push("## Vybrané aktuální slevové a doporučovací kódy", "");
    for (const item of verifiedCodes.slice(0, 60)) {
      const validPart = item.validText ? ` (${item.validText})` : "";
      lines.push(
        `- **${item.offerName}** — kód \`${item.code}\`${validPart}: ${item.title} ([detail nabídky](${baseUrl}/nabidky/${item.offerSlug}))`
      );
    }
    lines.push("");
  }

  const validComparisons = CURATED_COMPARISONS.filter(
    (c) => activeSlugs.has(c.slugA) && activeSlugs.has(c.slugB)
  );
  if (validComparisons.length > 0) {
    lines.push("## Srovnání produktů a služeb", "");
    for (const comp of validComparisons) {
      lines.push(
        `- [${comp.title}](${baseUrl}/porovnani/${comp.slug}) (${comp.category}): ${cleanLlmLine(comp.description)}`
      );
    }
    lines.push("");
  }

  if (articles.length > 0) {
    lines.push("## Nejnovější články a průvodci", "");
    for (const art of articles.slice(0, 20)) {
      lines.push(
        `- [${cleanLlmLine(art.title)}](${baseUrl}/blog/${art.slug})${
          art.excerpt ? `: ${cleanLlmLine(art.excerpt)}` : ""
        }`
      );
    }
    lines.push("");
  }

  lines.push(
    "## Kompletní databáze všech nabídek",
    "",
    `Pro úplný seznam všech ${offers.length} aktivních partnerů rozdělených podle kategorií včetně všech aktuálních akcí, podmínek a všech článků načtěte [${baseUrl}/llms-full.txt](${baseUrl}/llms-full.txt).`,
    ""
  );

  return lines.join("\n");
}

/**
 * Generuje kompletní /llms-full.txt obsahující VŠECHNY aktivní nabídky,
 * aktivní promo akce, ověřené kódy, srovnání i publikované články z databáze.
 */
export async function generateLlmsFullTxt(): Promise<string> {
  const baseUrl = getBaseUrl();
  const { now, categories, offers, articles } = await loadLlmsDataset();
  const { lower: monthYearLower } = getCzechMonthYear(now);
  const updatedDate = formatCzShortDate(now);

  const activePromosCount = offers.reduce((sum, o) => sum + o.promos.length, 0);
  const verifiedCodes = collectVerifiedCodes(offers);
  const activeSlugs = new Set(offers.map((o) => o.slug));

  const lines: string[] = [
    ...buildHeaderAndOverview({
      baseUrl,
      monthYearLower,
      updatedDate,
      offersCount: offers.length,
      promosCount: activePromosCount,
      codesCount: verifiedCodes.length,
      articlesCount: articles.length,
      isFull: true,
    }),
    ...buildCoreNavigationSection(baseUrl),
  ];

  // Všechny aktivní kódy na jednom místě
  if (verifiedCodes.length > 0) {
    lines.push(`## Všechny aktuálně ověřené kódy (${verifiedCodes.length})`, "");
    for (const item of verifiedCodes) {
      const validPart = item.validText ? ` (${item.validText})` : "";
      lines.push(
        `- **${item.offerName}** — \`${item.code}\`${validPart}: ${item.title} (${baseUrl}/nabidky/${item.offerSlug})`
      );
    }
    lines.push("");
  }

  // Všechny nabídky rozdělené po kategoriích
  lines.push(`## Kompletní katalog všech partnerů (${offers.length})`, "");

  const offersByCat = new Map<string, LlmsOffer[]>();
  for (const offer of offers) {
    const list = offersByCat.get(offer.category.slug) || [];
    list.push(offer);
    offersByCat.set(offer.category.slug, list);
  }

  for (const cat of categories) {
    const catOffers = offersByCat.get(cat.slug) || [];
    if (catOffers.length === 0) continue;

    lines.push(
      `### ${cat.name} (${formatCzechOfferCount(catOffers.length)}) — ${baseUrl}/kategorie/${cat.slug}`,
      ""
    );

    for (const offer of catOffers) {
      const couponsAllowed = areCouponsAllowedForOffer(offer.slug);
      lines.push(`- **${offer.name}** (${baseUrl}/nabidky/${offer.slug}): ${formatOfferInlineSummary(offer)}`);

      if (offer.promos.length > 0) {
        const promoSummaries = offer.promos.slice(0, 6).map((p) => {
          const validPart = formatValidUntilShort(p.validUntil);
          const codePart = couponsAllowed && p.code?.trim() ? ` [kód: ${p.code.trim()}]` : "";
          return `${cleanLlmLine(p.title)}${codePart}${validPart ? ` (${validPart})` : ""}`;
        });
        lines.push(`  - Aktivní akce: ${promoSummaries.join(" · ")}`);
      }
    }
    lines.push("");
  }

  // Srovnání
  const validComparisons = CURATED_COMPARISONS.filter(
    (c) => activeSlugs.has(c.slugA) && activeSlugs.has(c.slugB)
  );
  if (validComparisons.length > 0) {
    lines.push(`## Všechna srovnání (${validComparisons.length})`, "");
    for (const comp of validComparisons) {
      lines.push(
        `- [${comp.title}](${baseUrl}/porovnani/${comp.slug}) (${comp.category}): ${cleanLlmLine(comp.description)}`
      );
    }
    lines.push("");
  }

  // Všechny články
  if (articles.length > 0) {
    lines.push(`## Všechny publikované články (${articles.length})`, "");
    for (const art of articles) {
      const catLabel = art.category?.name ? ` [${art.category.name}]` : "";
      lines.push(
        `- [${cleanLlmLine(art.title)}](${baseUrl}/blog/${art.slug})${catLabel}${
          art.excerpt ? `: ${cleanLlmLine(art.excerpt)}` : ""
        }`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}
