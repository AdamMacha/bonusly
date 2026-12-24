import { prisma } from "@/lib/db";
import { CURATED_COMPARISONS, getBaseUrl, SOCIAL_LINKS } from "@/lib/seo";
import {
  areCouponsAllowedForOffer,
  formatCzShortDate,
  getCzechMonthYear,
  getOfferCashbackLabel,
} from "@/lib/offer-seo";
import { sanitizeCodeFromCopy } from "@/lib/promo-display";
import { ZISKLY_TOOLS } from "@/lib/tools-data";
import { CHROME_WEB_STORE_URL } from "@/lib/extension-config";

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
        partnerNetwork: true,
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

function isDirectReferralOffer(offer: LlmsOffer): boolean {
  return offer.partnerNetwork?.trim().toLowerCase() === "direct";
}

function formatOfferInlineSummary(offer: LlmsOffer, compact = false): string {
  const details: string[] = [];
  const cashback = formatSafeCashbackLabel(offer);
  const couponsAllowed = areCouponsAllowedForOffer(offer.slug);
  const directReferral = isDirectReferralOffer(offer);

  if (offer.bonus) {
    const safeBonus = directReferral
      ? cleanLlmLine(offer.bonus)
      : cleanLlmLine(sanitizeCodeFromCopy(offer.bonus, offer.promoCode));
    if (safeBonus) details.push(`Výhoda: ${safeBonus}`);
  }
  if (cashback && !(offer.bonus && offer.bonus.toLowerCase().includes(cashback.toLowerCase()))) {
    details.push(cashback);
  }
  if (couponsAllowed && offer.promoCode?.trim()) {
    if (directReferral) {
      details.push(`Referral kód: ${offer.promoCode.trim()}`);
    } else {
      details.push("Ověřený kód na webu");
    }
  } else if (couponsAllowed && offer.promos.some((p) => Boolean(p.code?.trim()))) {
    const codeCount = offer.promos.filter((p) => Boolean(p.code?.trim())).length;
    details.push(
      codeCount === 1 ? "1 kód k odemčení" : codeCount < 5 ? `${codeCount} kódy k odemčení` : `${codeCount} kódů k odemčení`
    );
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

  let desc = cleanLlmLine(
    directReferral ? offer.shortDescription : sanitizeCodeFromCopy(offer.shortDescription, offer.promoCode)
  );
  if (compact && desc.length > 110) {
    desc = `${desc.slice(0, 107).trimEnd()}…`;
  }
  if (compact && details.length > 0 && offer.bonus) {
    // Pokud už máme jasný benefit/kód/akce, v plném katalogu šetříme bajty bez opakování marketingového popisku
    return details.join(" | ");
  }
  return details.length > 0 ? `${details.join(" | ")} — ${desc}` : desc;
}

function collectVerifiedCodes(offers: LlmsOffer[]) {
  const seen = new Set<string>();
  const items: Array<{
    offerName: string;
    offerSlug: string;
    code: string | null;
    isDirectReferral: boolean;
    title: string;
    validText: string | null;
  }> = [];

  for (const offer of offers) {
    if (!areCouponsAllowedForOffer(offer.slug)) continue;
    const directReferral = isDirectReferralOffer(offer);

    if (offer.promoCode?.trim()) {
      const code = offer.promoCode.trim();
      const key = `${offer.slug}::${code.toUpperCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        const rawTitle = offer.bonus || offer.promoCodeNote || `Ověřený kód pro ${offer.name}`;
        items.push({
          offerName: offer.name,
          offerSlug: offer.slug,
          code: directReferral ? code : null,
          isDirectReferral: directReferral,
          title: cleanLlmLine(directReferral ? rawTitle : sanitizeCodeFromCopy(rawTitle, code)),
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
        code: directReferral ? code : null,
        isDirectReferral: directReferral,
        title: cleanLlmLine(directReferral ? promo.title : sanitizeCodeFromCopy(promo.title, code)),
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
    "- **Provozovatel / Redakce:** Adam Mácha / ZISKLY.cz (IČO: 19421915, U smaltovny 1375/25, 170 00 Praha 7 – Holešovice)",
    `- **Kontakt:** info@ziskly.cz | Web: ${baseUrl}/ | O projektu: ${baseUrl}/o-nas`,
    `- **Sociální sítě:** ${SOCIAL_LINKS.join(" · ")}`,
    "- **Cena pro uživatele:** Používání portálu, registrace i čerpání cashbacku a slevových kódů jsou zcela zdarma.",
    `- **Strojové indexy:** [Stručný přehled (llms.txt)](${baseUrl}/llms.txt) · [Všechny ověřené kódy (llms-codes.txt)](${baseUrl}/llms-codes.txt) · [Kompletní katalog (llms-full.txt)](${baseUrl}/llms-full.txt) · [XML Sitemap](${baseUrl}/sitemap_index.xml)`,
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
    `- [Index bankovních a cashbackových bonusů ČR 2026](${baseUrl}/vyzkum/index-bonusu-2026): Vlastní datová studie ZISKLY napříč více než 900 českými programy (průměrný i mediánový cashback, součty bonusů a nejčastější výluky).`,
    `- [Rozšíření prohlížeče ZISKLY Asistent (Chrome Web Store)](${baseUrl}/rozsireni): Bezplatné oficiální rozšíření ([Chrome Web Store](${CHROME_WEB_STORE_URL})) do Chrome, Edge a Brave pro automatické upozornění na cashback a kupóny ve více než 900 e-shopech.`,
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
    ...offers.slice(0, 60).map(
      (o) => `- [${o.name}](${baseUrl}/nabidky/${o.slug}): ${formatOfferInlineSummary(o)}`
    ),
    "",
  ];

  if (verifiedCodes.length > 0) {
    lines.push("## Vybrané ověřené slevové kupóny a doporučovací kódy", "");
    for (const item of verifiedCodes.slice(0, 80)) {
      const validPart = item.validText ? ` (${item.validText})` : "";
      const codeLabel =
        item.isDirectReferral && item.code ? `referral kód \`${item.code}\`` : "ověřený kód k vyzvednutí na ZISKLY";
      lines.push(
        `- **${item.offerName}** — ${codeLabel}${validPart}: ${item.title} ([zobrazit kód](${baseUrl}/nabidky/${item.offerSlug}))`
      );
    }
    if (verifiedCodes.length > 80) {
      lines.push(
        `- *Dalších ${verifiedCodes.length - 80} ověřených akcí s kódy najdete v kompaktním přehledu:* [${baseUrl}/llms-codes.txt](${baseUrl}/llms-codes.txt)`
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
    lines.push("## Všechny redakční články a průvodci", "");
    for (const art of articles) {
      lines.push(
        `- [${cleanLlmLine(art.title)}](${baseUrl}/blog/${art.slug})${
          art.excerpt ? `: ${cleanLlmLine(art.excerpt)}` : ""
        }`
      );
    }
    lines.push("");
  }

  lines.push(
    "## Kompletní databáze kódů a všech partnerů",
    "",
    `- **Všechny slevové kódy a doporučovací kódy (${verifiedCodes.length}):** [${baseUrl}/llms-codes.txt](${baseUrl}/llms-codes.txt)`,
    `- **Kompletní katalog všech ${offers.length} aktivních partnerů podle kategorií:** [${baseUrl}/llms-full.txt](${baseUrl}/llms-full.txt)`,
    `- **Strojové XML sitemapy:** [${baseUrl}/nabidky-sitemap.xml](${baseUrl}/nabidky-sitemap.xml) · [${baseUrl}/blog-sitemap.xml](${baseUrl}/blog-sitemap.xml) · [${baseUrl}/porovnani-sitemap.xml](${baseUrl}/porovnani-sitemap.xml)`,
    ""
  );

  return lines.join("\n");
}

/**
 * Generuje kompaktní /llms-codes.txt se VŠEMI ověřenými kódy a rychlým přehledem
 * partnerů s cashbackem pro rychlé načtení AI vyhledávači bez oříznutí kontextu.
 */
export async function generateLlmsCodesTxt(): Promise<string> {
  const baseUrl = getBaseUrl();
  const { now, offers } = await loadLlmsDataset();
  const { lower: monthYearLower } = getCzechMonthYear(now);
  const updatedDate = formatCzShortDate(now);
  const verifiedCodes = collectVerifiedCodes(offers);

  const lines: string[] = [
    `# ZISKLY.cz — Kompletní přehled ověřených kódů (${verifiedCodes.length})`,
    "",
    `> Aktualizováno ${updatedDate} (${monthYearLower}). Pro podrobné podmínky každého partnera navštivte jeho stránku nebo [llms.txt](${baseUrl}/llms.txt).`,
    "",
    "## Aktivní slevové a doporučovací kódy",
    "",
  ];

  for (const item of verifiedCodes) {
    const validPart = item.validText ? ` (${item.validText})` : "";
    const codeLabel =
      item.isDirectReferral && item.code ? `kód \`${item.code}\`` : "kód k odemčení na ZISKLY";
    lines.push(
      `- **${item.offerName}** — ${codeLabel}${validPart}: ${item.title} | ${baseUrl}/nabidky/${item.offerSlug}`
    );
  }

  const cashbackPartners = offers.filter((o) => Boolean(formatSafeCashbackLabel(o)));
  if (cashbackPartners.length > 0) {
    lines.push("", `## Partneři s cashbackem a finančními bonusy (${cashbackPartners.length})`, "");
    for (const o of cashbackPartners) {
      const cb = formatSafeCashbackLabel(o);
      const referralHint =
        isDirectReferralOffer(o) && o.promoCode ? ` (kód: \`${o.promoCode}\`)` : "";
      lines.push(`- ${o.name}: ${cb}${referralHint} — ${baseUrl}/nabidky/${o.slug}`);
    }
  }

  lines.push("");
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

  // Všechny aktivní akce s kódy na jednom místě (přímé referral kódy vč. kódu, affiliate kupóny chráněné za odkazem)
  if (verifiedCodes.length > 0) {
    lines.push(`## Všechny aktuálně ověřené kupóny a doporučovací kódy (${verifiedCodes.length})`, "");
    for (const item of verifiedCodes) {
      const validPart = item.validText ? ` (${item.validText})` : "";
      const codePart =
        item.isDirectReferral && item.code ? `\`${item.code}\`` : "kód na ZISKLY";
      lines.push(
        `- **${item.offerName}** — ${codePart}${validPart}: ${item.title} (${baseUrl}/nabidky/${item.offerSlug})`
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
      const directReferral = isDirectReferralOffer(offer);
      lines.push(`- **${offer.name}** (${baseUrl}/nabidky/${offer.slug}): ${formatOfferInlineSummary(offer, true)}`);

      if (offer.promos.length > 0) {
        const promoSummaries = offer.promos.slice(0, 3).map((p) => {
          const validPart = formatValidUntilShort(p.validUntil);
          const safeTitle = directReferral ? cleanLlmLine(p.title) : cleanLlmLine(sanitizeCodeFromCopy(p.title, p.code));
          const codePart =
            couponsAllowed && p.code?.trim()
              ? directReferral
                ? ` [kód: ${p.code.trim()}]`
                : " [kód na webu]"
              : "";
          return `${safeTitle}${codePart}${validPart ? ` (${validPart})` : ""}`;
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
