import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { areCouponsAllowedForOffer } from "../lib/offer-seo";

const prisma = new PrismaClient();

const CURATED_DESCRIPTIONS: Record<string, string> = {
  "raiffeisenbank-kreditni-karta":
    "Kreditní karta Raiffeisenbank STYLE vrací 1 % cashback z každé platby (až 1 800 Kč ročně) a 1. rok je zdarma. Pojištění KOMFORT a až 55 dní bez úroků.",
  insportline:
    "Největší český specialista na fitness stroje, rotopedy, elektrokola a sportovní vybavení. Nakupujte na inSPORTline.cz s 2,25 % cashbackem a slevovými kódy.",
  trenyrkarna:
    "Pánské i dámské spodní prádlo, ponožky a pyžama značek Styx, Calvin Klein aj. Využijte slevový kód na Trenýrkárna.cz a získejte cashback až 7,5 % na ZISKLY.",
  gorenje:
    "Oficiální e-shop značky Gorenje s velkými i malými spotřebiči – lednice, myčky, pračky a trouby. Využijte slevové kódy a získejte cashback 1,5 % přes ZISKLY.",
  "8a":
    "Outdoorový e-shop 8a.cz s vybavením na lezení, turistiku a hory od špičkových značek. Využijte ověřené slevy a získejte cashback 2,5 % přes ZISKLY.cz.",
  ahprofi:
    "Profesionální dílenské nářadí, vozíky a vybavení pro autoservisy i kutily na AHProfi.cz. Nakupujte se slevou a získejte cashback 4,5 % zpět přes ZISKLY.cz.",
  tous:
    "Oficiální e-shop španělské značky TOUS se šperky, kabelkami a hodinkami. Využijte slevové kódy a získejte cashback 3,31 % zpět na ZISKLY.cz (+50 Kč bonus).",
  ooni:
    "Přenosné venkovní pece na pizzu Ooni (plynové, elektrické i peletové) a příslušenství. Prohlédněte si aktuální akce a recenze e-shopu Ooni na ZISKLY.cz.",
  appsumo:
    "Největší tržiště s doživotními (lifetime) licencemi na SaaS a AI nástroje AppSumo. Sledujte aktuální akce, recenze a podmínky nákupu na ZISKLY.cz.",
  museumofbricks:
    "E-shop Museum of Bricks se širokým výběrem stavebnic LEGO® včetně vzácných setů. Využijte slevové kódy a získejte cashback 2,5 % zpět přes ZISKLY.cz.",
  "portu-gallery":
    "Investujte od 1 Kč do veteránů, umění a vzácných hodinek na Portu Gallery. Získejte 100 Kč cashback za registraci a investici přes ZISKLY.cz (recenze 2026).",
  stalynajem:
    "Pronajímejte byt bez rizika neplatičů se Stálýnájem.cz: garantovaný nájem a kompletní správa. Vyzkoušejte nezávaznou kalkulačku nájemného na ZISKLY.cz.",
  booking:
    "Zaregistrujte apartmán, chatu nebo penzion na Booking.com přes ZISKLY.cz a získejte 0 % provizi pro ubytovatele na prvních 50 rezervací (ověřená nabídka 2026).",
};

const NON_ESHOP_CATEGORIES = new Set(["banky", "finance", "extra-prijem", "bonusy"]);

const CATEGORY_GENITIVE: Record<string, string> = {
  "krasa-a-zdravi": "kosmetiky, parfémů a zdravé výživy",
  "moda-a-doplnky": "módy, obuvi a doplňků",
  elektro: "elektroniky, IT a spotřebičů",
  "dum-a-zahrada": "vybavení pro dům, zahradu a auto",
  "nakupy-a-volny-cas": "sportu, cestování, hraček a volného času",
  "zvirata-a-darky": "knih, dárků a chovatelských potřeb",
  "pojisteni-a-sluzby": "služeb, tarifů a pojištění",
  banky: "bankovních účtů a karet",
  finance: "investic a financí",
  "extra-prijem": "možností přivýdělku",
  bonusy: "bonusů a odměn",
};

function cleanFirstSentence(raw: string): string {
  // Odstraní uříznuté "Získejte Cashback ... přes ZISKLY" přilepené na konec
  const s = raw
    .replace(/\s+Získejte\s+Cashback\b[\s\S]*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  // Odstraní B2B / interní affiliate začátky
  if (/^(připojte se k affiliate|vydělávejte s|kdo jsme\?)/i.test(s)) {
    return "";
  }

  // Pokud věta obsahuje celou ukončenou první větu, vezmeme ji
  const sentenceMatch = s.match(/^(.{35,110}?[.!?])(?:\s|$)/);
  if (sentenceMatch?.[1] && !/\b(atd\.|např\.|tzv\.|aj\.|s\.r\.o\.)$/i.test(sentenceMatch[1])) {
    return sentenceMatch[1].trim();
  }

  return "";
}

function buildSeoDescription(params: {
  slug: string;
  name: string;
  categorySlug: string;
  shortDescription: string;
  cashbackAllowed: boolean;
  userCashbackLabel: string | null;
  promoCode: string | null;
  promosCount: number;
  currentDesc: string;
}): string {
  const {
    slug,
    name,
    categorySlug,
    shortDescription,
    cashbackAllowed,
    userCashbackLabel,
    promoCode,
    promosCount,
    currentDesc,
  } = params;

  if (CURATED_DESCRIPTIONS[slug]) {
    return CURATED_DESCRIPTIONS[slug];
  }

  const couponsOk = areCouponsAllowedForOffer(slug);
  const cbText =
    cashbackAllowed && userCashbackLabel
      ? userCashbackLabel.replace(/^Cashback\s+/i, "cashback ").trim()
      : null;

  const isNonEshop = NON_ESHOP_CATEGORIES.has(categorySlug);
  const catPhrase = CATEGORY_GENITIVE[categorySlug] || "online nakupování";

  // Zkusíme vytáhnout čistou úvodní větu (ze stávajícího popisu nebo shortDescription)
  let lead = cleanFirstSentence(currentDesc) || cleanFirstSentence(shortDescription);
  // Nesmí být v 1. osobě typu "Jsme rodinná firma...", "Prodáváme...", pokud je to příliš obecné nebo rozbité
  if (lead && lead.length > 98) lead = "";
  if (lead && /cashback|ziskly|bonusl|slevov/i.test(lead)) lead = "";
  if (lead && !lead.toLowerCase().includes(name.toLowerCase().split(".")[0])) lead = "";

  // Sestavíme konverzní CTA závěr
  let cta: string;
  if (isNonEshop) {
    if (cbText) {
      cta = `Získejte ${cbText} a přehled podmínek na ZISKLY.cz (+50 Kč vstupní bonus).`;
    } else {
      cta = `Přehled podmínek, zkušeností a aktuálních bonusů pro ${name} na ZISKLY.cz.`;
    }
  } else if (cbText && couponsOk) {
    if (promoCode) {
      cta = `Využijte kód ${promoCode} a získejte ${cbText} zpět přes ZISKLY.cz (+50 Kč bonus).`;
    } else if (promosCount === 1) {
      cta = `Využijte ověřenou slevovou akci a získejte ${cbText} přes ZISKLY.cz (+50 Kč bonus).`;
    } else if (promosCount >= 2 && promosCount <= 4) {
      cta = `Využijte ${promosCount} ověřené akce a získejte ${cbText} přes ZISKLY.cz (+50 Kč bonus).`;
    } else if (promosCount >= 5) {
      cta = `Využijte ${promosCount} ověřených akcí a získejte ${cbText} přes ZISKLY.cz (+50 Kč bonus).`;
    } else {
      cta = `Slevové kódy, akce a ${cbText} zpět z nákupu přes ZISKLY.cz (+50 Kč bonus).`;
    }
  } else if (cbText && !couponsOk) {
    cta = `Využijte ověřené akce a získejte ${cbText} zpět přes ZISKLY.cz (+50 Kč bonus).`;
  } else if (couponsOk) {
    cta = `Aktuální slevové kódy, výprodeje a ověřené akce pro ${name} na ZISKLY.cz (+50 Kč bonus).`;
  } else {
    cta = `Přehled sortimentu, zkušeností a aktuálních akcí e-shopu ${name} na ZISKLY.cz.`;
  }

  if (lead) {
    const combined = `${lead} ${cta}`;
    if (combined.length >= 100 && combined.length <= 160) {
      return combined;
    }
  }

  // Fallback čistá, vysokokonverzní šablona (vždy 110–155 znaků)
  let fallback: string;
  if (cbText && couponsOk) {
    fallback = promoCode
      ? `Nakupujte na ${name} (${catPhrase}) výhodněji: kód ${promoCode} a ${cbText} zpět přes ZISKLY.cz (+50 Kč vstupní bonus).`
      : `Slevové kódy a akce pro ${name} (${catPhrase}). Získejte ${cbText} z objednávky přes ZISKLY.cz (+50 Kč vstupní bonus).`;
  } else if (cbText && !couponsOk) {
    fallback = `Nakupujte na ${name} (${catPhrase}) a získejte ${cbText} zpět do peněženky ZISKLY.cz. Registrace zdarma s bonusem +50 Kč.`;
  } else if (couponsOk) {
    fallback = `Aktuální slevové kódy, výprodeje a ověřené akce pro ${name} (${catPhrase}) na ZISKLY.cz. Registrace zdarma s bonusem +50 Kč.`;
  } else {
    fallback = `Oficiální nabídka e-shopu ${name} (${catPhrase}) – aktuální akce, podmínky nákupu a recenze na ZISKLY.cz.`;
  }

  if (fallback.length > 160) {
    fallback = fallback.replace(/\s*\([^)]*\)/, "").trim();
  }
  if (fallback.length > 160) {
    fallback = fallback.replace(/\s*\(\+50 Kč vstupní bonus\)/, "").replace(/\s*Registrace zdarma.*$/, "").trim();
    if (!/[.!?]$/.test(fallback)) fallback += ".";
  }
  return fallback;
}

function needsRepair(slug: string, name: string, desc: string): boolean {
  if (CURATED_DESCRIPTIONS[slug]) return true;
  if (!desc) return true;
  if (desc.length < 95 || desc.length > 160) return true;
  if (!/[.!?]$/.test(desc)) return true;
  if (/bonusl/i.test(desc)) return true;
  if (/\b[1-4]\s+ověřených\s+akcí\b/i.test(desc)) return true;
  if (!desc.toLowerCase().includes(name.toLowerCase().split(".")[0])) return true;
  if (/\s{2,}|<[^>]+>|&nbsp;|&amp;/i.test(desc)) return true;
  if (/\S\s+Získejte\s+Cashback/i.test(desc) && !/[.!?]\s+Získejte\s+Cashback/i.test(desc) && !/a\s+získejte\s+cashback/i.test(desc)) return true;
  if (/affiliate|připojte se k|vydělávejte s/i.test(desc)) return true;
  if (!/cashback|slev|kód|kod|kupón|kupon|akc|bonus|úrok|pojišt|tarif|recenz|zdarma|odměn|ušetř|ziskly/i.test(desc)) {
    return true;
  }
  if (!areCouponsAllowedForOffer(slug) && /slevov[ýéá]\s*k[oó]d|kup[oó]n/i.test(desc)) return true;
  return false;
}

async function run() {
  const offers = await prisma.offer.findMany({
    where: { active: true },
    select: {
      id: true,
      slug: true,
      name: true,
      shortDescription: true,
      seoDescription: true,
      cashbackAllowed: true,
      userCashbackLabel: true,
      promoCode: true,
      category: { select: { slug: true } },
      _count: { select: { promos: { where: { active: true } } } },
    },
  });

  const updatedSlugs: string[] = [];

  for (const o of offers) {
    const current = (o.seoDescription || "").trim();
    if (!needsRepair(o.slug, o.name, current)) continue;

    const next = buildSeoDescription({
      slug: o.slug,
      name: o.name,
      categorySlug: o.category.slug,
      shortDescription: o.shortDescription,
      cashbackAllowed: o.cashbackAllowed,
      userCashbackLabel: o.userCashbackLabel,
      promoCode: o.promoCode,
      promosCount: o._count.promos,
      currentDesc: current,
    });

    if (next !== current) {
      await prisma.offer.update({
        where: { id: o.id },
        data: { seoDescription: next },
      });
      updatedSlugs.push(o.slug);
    }
  }

  // Finální kontrola všech 938 seoDescription
  const after = await prisma.offer.findMany({
    where: { active: true },
    select: { slug: true, seoDescription: true },
  });

  const tooShort = after.filter((o) => (o.seoDescription || "").trim().length < 95);
  const tooLong = after.filter((o) => (o.seoDescription || "").trim().length > 160);
  const badEnd = after.filter((o) => !/[.!?]$/.test((o.seoDescription || "").trim()));
  const weird = after.filter((o) => /\s{2,}|bonusl|<[^>]+>/i.test(o.seoDescription || ""));
  const glued = after.filter(
    (o) =>
      /\S\s+Získejte\s+Cashback/i.test(o.seoDescription || "") &&
      !/[.!?]\s+Získejte\s+Cashback/i.test(o.seoDescription || "") &&
      !/a\s+získejte\s+cashback/i.test(o.seoDescription || "")
  );
  const badCzGrammar = after.filter((o) => /\b[1-4]\s+ověřených\s+akcí\b/i.test(o.seoDescription || ""));
  const noHook = after.filter(
    (o) =>
      !/cashback|slev|kód|kod|kupón|kupon|akc|bonus|úrok|pojišt|tarif|recenz|zdarma|odměn|ušetř|ziskly/i.test(
        o.seoDescription || ""
      )
  );
  const forbidden = after.filter(
    (o) => !areCouponsAllowedForOffer(o.slug) && /slevov[ýéá]\s*k[oó]d|kup[oó]n/i.test(o.seoDescription || "")
  );

  console.log("Updated seoDescriptions:", updatedSlugs.length);
  console.log("Post-audit across", after.length, "active offers:", {
    tooShortUnder95: tooShort.map((o) => `${o.slug} (${o.seoDescription?.length}): ${o.seoDescription}`),
    tooLongOver160: tooLong.map((o) => `${o.slug} (${o.seoDescription?.length}): ${o.seoDescription}`),
    badEnd: badEnd.map((o) => `${o.slug}: ${o.seoDescription}`),
    weird: weird.map((o) => `${o.slug}: ${o.seoDescription}`),
    glued: glued.length,
    badCzGrammar: badCzGrammar.length,
    noHook: noHook.map((o) => `${o.slug}: ${o.seoDescription}`),
    forbidden: forbidden.map((o) => `${o.slug}: ${o.seoDescription}`),
  });

  fs.writeFileSync(
    "/Users/adammacha/.gemini/antigravity/brain/5df4c740-7c1d-4a2c-bf77-02344aa3df06/scratch/polished_desc_slugs.json",
    JSON.stringify(updatedSlugs)
  );
}

run()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
