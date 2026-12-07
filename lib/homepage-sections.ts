import { prisma } from "@/lib/db";
import type { HomepageSection } from "@prisma/client";

export type HomepageSectionType =
  | "promo_cards"
  | "store_grid"
  | "store_pills"
  | "store_directory"
  | "spotlight_cards";

export type HomepageDataSource =
  | "priority"
  | "newest"
  | "cashback"
  | "category"
  | "manual"
  | "promos_top"
  | "promos_expiring"
  | "promos_newest";

export type HomepageBgStyle = "white" | "slate" | "sky";

export interface DefaultHomepageSectionInput {
  key: string;
  title: string;
  subtitle: string | null;
  badge: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  sectionType: HomepageSectionType;
  dataSource: HomepageDataSource;
  categorySlug: string | null;
  manualSlugs: string[];
  itemLimit: number;
  columns: number;
  deduplicate: boolean;
  active: boolean;
  order: number;
  bgStyle: HomepageBgStyle;
}

export const DEFAULT_HOMEPAGE_SECTIONS: DefaultHomepageSectionInput[] = [
  {
    key: "top-promos",
    title: "TOP slevové kódy a kupóny",
    subtitle:
      "Nejlepší ověřené slevové kódy a akce dneška — zkopírujte kód jedním kliknutím a získejte i cashback zpět.",
    badge: "🔥 TOP kupóny",
    ctaLabel: "Všechny kupóny →",
    ctaHref: "/akce-a-kupony",
    sectionType: "promo_cards",
    dataSource: "promos_top",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 8,
    columns: 4,
    deduplicate: true,
    active: true,
    order: 0,
    bgStyle: "slate",
  },
  {
    key: "expiring-promos",
    title: "Končí brzy",
    subtitle:
      "Časově omezené slevové kódy a akce, které mají jasné datum konce. Kdo váhá, přijde o slevu.",
    badge: "⏱️ Poslední dny",
    ctaLabel: "Všechny akce →",
    ctaHref: "/akce-a-kupony",
    sectionType: "promo_cards",
    dataSource: "promos_expiring",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 4,
    columns: 4,
    deduplicate: true,
    active: true,
    order: 1,
    bgStyle: "white",
  },
  {
    key: "top-brands",
    title: "Oblíbené obchody a TOP značky",
    subtitle:
      "Naše nejžádanější značky z módy, sportu, cestování i financí — pořadí upravíte v administraci.",
    badge: "⭐ Ověření partneři",
    ctaLabel: "Všechny obchody →",
    ctaHref: "/nabidky",
    sectionType: "store_grid",
    dataSource: "priority",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 12,
    columns: 6,
    deduplicate: false,
    active: true,
    order: 2,
    bgStyle: "white",
  },
  {
    key: "popular-stores",
    title: "Nejhledanější obchody",
    subtitle:
      "Další oblíbené české i světové značky bez opakování — klikněte na obchod a získejte cashback nebo slevu.",
    badge: "🏆 Nejhledanější",
    ctaLabel: "Všechny obchody →",
    ctaHref: "/nabidky",
    sectionType: "store_grid",
    dataSource: "priority",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 36,
    columns: 6,
    deduplicate: true,
    active: true,
    order: 3,
    bgStyle: "slate",
  },
  {
    key: "new-stores",
    title: "Nově přidané obchody",
    subtitle:
      "Čerstvě schválení partneři a nové e-shopy v katalogu ZISKLY.cz.",
    badge: "✨ Novinky",
    ctaLabel: "Všechny obchody →",
    ctaHref: "/nabidky",
    sectionType: "store_grid",
    dataSource: "newest",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 24,
    columns: 6,
    deduplicate: true,
    active: true,
    order: 4,
    bgStyle: "white",
  },
  {
    key: "more-stores",
    title: "Další obchody s cashbackem a nabídkami",
    subtitle:
      "Desítky dalších ověřených partnerů, u kterých vracíme 50 % z naší provize přímo do vaší peněženky.",
    badge: "💰 Cashback 50/50",
    ctaLabel: "Prozkoumat katalog →",
    ctaHref: "/nabidky",
    sectionType: "store_grid",
    dataSource: "cashback",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 36,
    columns: 6,
    deduplicate: true,
    active: true,
    order: 5,
    bgStyle: "slate",
  },
  {
    key: "latest-promos",
    title: "Nejnovější kupóny a slevové akce",
    subtitle:
      "Právě přidané akční nabídky a ověřené kódy od dalších partnerských e-shopů.",
    badge: "🆕 Nejnovější",
    ctaLabel: "Všechny kupóny →",
    ctaHref: "/akce-a-kupony",
    sectionType: "promo_cards",
    dataSource: "promos_newest",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 8,
    columns: 4,
    deduplicate: true,
    active: true,
    order: 6,
    bgStyle: "white",
  },
  {
    key: "travel-spotlight",
    title: "Největší cestovní kanceláře v ČR na jednom místě",
    subtitle:
      "Srovnejte First Minute, Last Minute slevy a získejte u vybraných CK cashback zpět z celé ceny zájezdu.",
    badge: "✈️ Dovolená 2026 · First & Last Minute",
    ctaLabel: "Všechny cestovní nabídky →",
    ctaHref: "/kategorie/nakupy-a-volny-cas",
    sectionType: "spotlight_cards",
    dataSource: "manual",
    categorySlug: null,
    manualSlugs: ["cedok", "eximtours", "fischer", "blue-style"],
    itemLimit: 4,
    columns: 4,
    deduplicate: false,
    active: true,
    order: 7,
    bgStyle: "sky",
  },
  {
    key: "search-pills",
    title: "Další ověřené obchody a slevové kódy",
    subtitle:
      "Rychlý přehled dalších partnerských značek s aktivním cashbackem nebo slevou.",
    badge: "🔍 Objevte další",
    ctaLabel: "Všechny obchody →",
    ctaHref: "/nabidky",
    sectionType: "store_pills",
    dataSource: "priority",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 36,
    columns: 6,
    deduplicate: true,
    active: true,
    order: 8,
    bgStyle: "white",
  },
  {
    key: "brand-directory",
    title: "Další partnerské obchody na ZISKLY.cz",
    subtitle:
      "Rozšířený seznam ověřených značek z našeho katalogu — bez opakování s předchozími sekcemi.",
    badge: "🏪 Katalog partnerů",
    ctaLabel: "Kompletní katalog →",
    ctaHref: "/nabidky",
    sectionType: "store_directory",
    dataSource: "priority",
    categorySlug: null,
    manualSlugs: [],
    itemLimit: 120,
    columns: 5,
    deduplicate: true,
    active: true,
    order: 9,
    bgStyle: "slate",
  },
];

/**
 * Zajistí, že tabulka HomepageSection obsahuje výchozí sekce (při prvním spuštění).
 */
export async function getHomepageSections(options?: {
  onlyActive?: boolean;
}): Promise<HomepageSection[]> {
  const existingCount = await prisma.homepageSection.count();
  if (existingCount === 0) {
    await prisma.homepageSection.createMany({
      data: DEFAULT_HOMEPAGE_SECTIONS,
      skipDuplicates: true,
    });
  }

  return prisma.homepageSection.findMany({
    where: options?.onlyActive ? { active: true } : undefined,
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
}

export interface HomepageOfferRecord {
  id: string;
  slug: string;
  trackingSlug: string;
  name: string;
  shortDescription: string;
  logo: string | null;
  bonus: string | null;
  bonusDescription: string | null;
  promoCode: string | null;
  priority: number;
  featured: boolean;
  rating: number | null;
  cashbackAllowed: boolean;
  userCashbackLabel: string | null;
  createdAt: Date;
  category: {
    name: string;
    slug: string;
  };
  _count: {
    promos: number;
  };
}

export interface HomepagePromoRecord {
  id: string;
  trackingSlug: string;
  title: string;
  description: string | null;
  badge: string | null;
  code: string | null;
  validUntil: Date | null;
  order: number;
  createdAt: Date;
  offer: {
    slug: string;
    name: string;
    logo: string | null;
    priority: number;
    featured: boolean;
    cashbackAllowed: boolean;
    userCashbackLabel: string | null;
    category: {
      slug: string;
    };
  };
}

export interface ResolvedHomepageSection {
  section: HomepageSection;
  offers: HomepageOfferRecord[];
  promos: HomepagePromoRecord[];
}

/**
 * Vyřeší data pro všechny aktivní sekce homepage v pořadí shora dolů
 * se zapnutou mezisekční deduplikací značek, aby se firmy neopakovaly
 * a návštěvník viděl na homepage stovky unikátních značek.
 */
export function resolveHomepageSections(
  sections: HomepageSection[],
  allOffers: HomepageOfferRecord[],
  allPromos: HomepagePromoRecord[]
): ResolvedHomepageSection[] {
  const seenStoreSlugs = new Set<string>();
  const seenPromoOfferSlugs = new Set<string>();
  const seenPromoIds = new Set<string>();

  const offerBySlug = new Map(allOffers.map((o) => [o.slug, o]));

  const offersByNewest = [...allOffers].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.priority - a.priority
  );

  const offersWithCashback = allOffers.filter(
    (o) => o.cashbackAllowed && Boolean(o.userCashbackLabel)
  );

  const promosByTop = [...allPromos].sort((a, b) => {
    const aHasCode = a.code ? 1 : 0;
    const bHasCode = b.code ? 1 : 0;
    if (b.offer.priority !== a.offer.priority) {
      return b.offer.priority - a.offer.priority;
    }
    if (bHasCode !== aHasCode) return bHasCode - aHasCode;
    return a.order - b.order;
  });

  const promosExpiring = allPromos
    .filter((p) => p.validUntil !== null)
    .sort((a, b) => {
      const aTime = a.validUntil!.getTime();
      const bTime = b.validUntil!.getTime();
      if (aTime !== bTime) return aTime - bTime;
      return b.offer.priority - a.offer.priority;
    });

  const promosNewest = [...allPromos].sort((a, b) => {
    const tDiff = b.createdAt.getTime() - a.createdAt.getTime();
    if (tDiff !== 0) return tDiff;
    return b.offer.priority - a.offer.priority;
  });

  const resolved: ResolvedHomepageSection[] = [];

  for (const section of sections) {
    if (!section.active) continue;

    if (section.sectionType === "promo_cards") {
      let pool: HomepagePromoRecord[];
      if (section.dataSource === "promos_expiring") {
        pool = promosExpiring;
      } else if (section.dataSource === "promos_newest") {
        pool = promosNewest;
      } else if (section.dataSource === "category" && section.categorySlug) {
        pool = promosByTop.filter((p) => p.offer.category.slug === section.categorySlug);
      } else if (section.dataSource === "manual" && section.manualSlugs.length > 0) {
        const slugSet = new Set(section.manualSlugs);
        pool = promosByTop.filter((p) => slugSet.has(p.offer.slug));
      } else {
        pool = promosByTop;
      }

      const picked: HomepagePromoRecord[] = [];
      const localBrandSet = new Set<string>();

      for (const promo of pool) {
        if (picked.length >= section.itemLimit) break;
        if (localBrandSet.has(promo.offer.slug)) continue;
        if (seenPromoIds.has(promo.id)) continue;
        if (section.deduplicate && seenPromoOfferSlugs.has(promo.offer.slug)) continue;

        localBrandSet.add(promo.offer.slug);
        seenPromoIds.add(promo.id);
        seenPromoOfferSlugs.add(promo.offer.slug);
        picked.push(promo);
      }

      resolved.push({ section, offers: [], promos: picked });
      continue;
    }

    // Store / brand sections (store_grid, store_pills, store_directory, spotlight_cards)
    let pool: HomepageOfferRecord[];
    if (section.dataSource === "manual" && section.manualSlugs.length > 0) {
      pool = section.manualSlugs
        .map((s) => offerBySlug.get(s))
        .filter((o): o is HomepageOfferRecord => Boolean(o));
    } else if (section.dataSource === "newest") {
      pool = offersByNewest;
    } else if (section.dataSource === "cashback") {
      pool = offersWithCashback;
    } else if (section.dataSource === "category" && section.categorySlug) {
      pool = allOffers.filter((o) => o.category.slug === section.categorySlug);
    } else {
      pool = allOffers;
    }

    const picked: HomepageOfferRecord[] = [];
    const localSlugSet = new Set<string>();

    for (const offer of pool) {
      if (picked.length >= section.itemLimit) break;
      if (localSlugSet.has(offer.slug)) continue;
      if (section.deduplicate && seenStoreSlugs.has(offer.slug)) continue;

      localSlugSet.add(offer.slug);
      // Spotlight sekce s deduplicate=false může být tematická bez blokování katalogu,
      // ale hlavní TOP sekce (top-brands) si označíme, aby ji další sekce neopakovaly.
      if (section.sectionType !== "spotlight_cards") {
        seenStoreSlugs.add(offer.slug);
      }
      picked.push(offer);
    }

    resolved.push({ section, offers: picked, promos: [] });
  }

  return resolved;
}
