import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { areCouponsAllowedForOffer } from "../lib/offer-seo";

const prisma = new PrismaClient();

/**
 * Cílená oprava CTR pro klíčové stránky z Google Search Console (vysoká zobrazení, nízké CTR)
 * a poškozených / useknutých SEO metadat.
 */
const CURATED_OFFER_SEO: Record<string, { seoTitle?: string; seoDescription?: string }> = {
  fielmann: {
    seoTitle: "Fielmann.cz slevový kód & cashback 3,5 % (2026)",
    seoDescription:
      "Hledáte Fielmann kupón nebo slevu na brýle a čočky? Nakupujte přes ZISKLY.cz se 3,5 % cashbackem z objednávky + získejte 50 Kč bonus za registraci.",
  },
  nordvpn: {
    seoTitle: "NordVPN slevový kód & cashback 20 % (2026)",
    seoDescription:
      "NordVPN slevy až 70 % + exkluzivních 20 % cashback zpět na účet přes ZISKLY.cz. Ověřené akce na předplatné VPN a +50 Kč vstupní bonus.",
  },
  bergam: {
    seoTitle: "Bergam.cz slevový kód (4 akce) & cashback až 4 %",
    seoDescription:
      "Aktuální slevy a 4 ověřené akce na dětské funkční oblečení Bergam.cz + cashback až 4 % zpět z nákupu. Registrujte se zdarma na ZISKLY s bonusem +50 Kč.",
  },
  venira: {
    seoTitle: "Venira.cz slevy, kupóny & cashback 0,5 % (2026)",
    seoDescription:
      "Nakupujte přírodní kosmetiku, kolageny a doplňky stravy Venira.cz výhodněji: ověřené akce a cashback 0,5 % zpět přes ZISKLY.cz (+50 Kč bonus).",
  },
  rufruf: {
    seoTitle: "Rufruf.cz slevový kód (2 akce) & cashback 0,75 %",
    seoDescription:
      "Kvalitní krmiva a pamlsky pro psy na Rufruf.cz se slevou: 2 ověřené akce a cashback až 0,75 % zpět do vaší peněženky ZISKLY.cz (+50 Kč bonus).",
  },
  nejpripojeni: {
    seoTitle: "NejPřipojení.cz internet 2026 + Cashback až 625 Kč",
    seoDescription:
      "Srovnejte dostupnost pevného internetu po celé ČR přes NejPřipojení.cz a získejte po zřízení přípojky odměnu až 625 Kč do peněženky ZISKLY.cz.",
  },
  "leo-express": {
    seoTitle: "Leo Express slevový kód (-10 %) & cashback 2,5 %",
    seoDescription:
      "Ušetřete na jízdenkách Leo Express: ověřený slevový kód na 10 % slevu + cashback 2,5 % z každé jízdenky zpět přes ZISKLY.cz (+50 Kč bonus).",
  },
  nefertitis: {
    seoTitle: "Nefertitis.cz slevový kód & cashback 5 % (2026)",
    seoDescription:
      "Minerály, šperky, aromaterapie a ezoterika na Nefertitis.cz výhodněji: ověřené akce a 5 % cashback zpět na účet přes ZISKLY.cz (+50 Kč bonus).",
  },
  exalted: {
    seoTitle: "Exalted.com slevový kód & cashback až 7,5 % (2026)",
    seoDescription:
      "Prémiové fitness a streetwear oblečení Exalted.com se slevou: ověřený kód, akce a cashback až 7,5 % zpět do peněženky ZISKLY.cz (+50 Kč bonus).",
  },
  tipsport: {
    seoTitle: "Tipsport bonus 1 300 Kč (2026): 300 Kč bez vkladu",
    seoDescription:
      "Kompletní návod na Tipsport bonus 1 300 Kč: 300 Kč zdarma ihned po ověření přes BankID + 1 000 Kč přes oficiální pozvánku. Ověřeno 2026.",
  },
  "kappa-sport": {
    seoTitle: "Kappa-sport.cz slevy až -50 %, akce 1+1 a cashback 2,5 %",
  },
  "st-potapeni": {
    seoTitle: "ST-potapeni.cz slevy a cashback až 4 % (2026)",
  },
  materialpro3d: {
    seoTitle: "Materialpro3D.cz slevy a cashback až 4 % (2026)",
  },
  petexpert: {
    seoTitle: "PetExpert.cz pojištění mazlíčků + cashback až 200 Kč",
  },
  raslovyuplet: {
    seoTitle: "RašlovýÚplet.cz slevy a cashback 2 % (2026)",
  },
  eobuv: {
    seoDescription:
      "Značková obuv, tenisky a kabelky na eObuv.cz výhodněji: využijte ověřené slevové kódy a získejte cashback až 3,5 % zpět přes ZISKLY.cz (+50 Kč bonus).",
  },
  vivantis: {
    seoDescription:
      "Parfémy, kosmetika, hodinky a móda na Vivantis.cz s ověřenými slevovými kódy a cashbackem až 5,5 % zpět do vaší peněženky ZISKLY.cz (+50 Kč bonus).",
  },
  lekarna: {
    seoDescription:
      "Největší česká online lékárna Lékárna.cz: využijte 19+ ověřených slevových kódů na léky, vitamíny a dermokosmetiku + cashback až 3 % na ZISKLY.cz.",
  },
  foreo: {
    seoDescription:
      "Švédská beauty-tech značka FOREO: sonické kartáčky LUNA a masky UFO se slevovými kódy a cashbackem 1,75 % zpět přes ZISKLY.cz (+50 Kč bonus).",
  },
  klubzdravi: {
    seoDescription:
      "Oficiální e-shop Walmark KlubZdraví.cz: vitamíny, kloubní výživa a probiotika s ověřenými kódy a 3 % cashbackem zpět na ZISKLY.cz (+50 Kč bonus).",
  },
  "ochranna-skla": {
    seoDescription:
      "Tvrzená skla a fólie pro Apple, Samsung i Xiaomi na Ochranná-skla.cz: ověřené slevové akce a 2 % cashback zpět přes ZISKLY.cz (+50 Kč bonus).",
  },
  sarabags: {
    seoDescription:
      "Kabelky, peněženky, batohy a kufry na SARAbags.cz: přes 40 značek se slevou a cashbackem zpět do peněženky ZISKLY.cz (+50 Kč bonus).",
  },
  stromkyonline: {
    seoDescription:
      "Živé vánoční stromky online s výběrem konkrétního kusu podle fotky: objednejte na StromkyOnline.cz a získejte cashback až 3,5 % přes ZISKLY.cz.",
  },
  rajponozek: {
    seoDescription:
      "České ponožky a punčochové zboží Fuski, Boma, VoXX a Lonka na Rájponožek.cz: získejte cashback až 1,5 % zpět přes ZISKLY.cz (+50 Kč bonus).",
  },
  moonchocolate: {
    seoTitle: "Moonchocolate.eu slevový kód & cashback 6 % (2026)",
    seoDescription:
      "Rodinná česká bean-to-bar čokoládovna Moon Chocolate: využijte ověřené slevy a získejte 6 % cashback z každé objednávky na ZISKLY.cz.",
  },
  "velkoobchod-salony": {
    seoDescription:
      "Profesionální kosmetické a kadeřnické vybavení na Velkoobchod-salony.cz se 2,5 % cashbackem zpět pro registrované na ZISKLY.cz (+50 Kč bonus).",
  },
  "sluchatka-nausniky": {
    seoDescription:
      "Kvalitní náhradní náušníky a příslušenství ke sluchátkům na Sluchátka-náušníky.cz + cashback zpět přes ZISKLY.cz (+50 Kč vstupní bonus).",
  },
  marre: {
    seoDescription:
      "Zlaté a stříbrné šperky, piercing a snubní prsteny s gravírováním na Marre.cz: nakupujte výhodně s cashbackem přes ZISKLY.cz (+50 Kč bonus).",
  },
  relaxin: {
    seoTitle: "Relaxin.cz slevy (7 akcí) & cashback 1,25 % (2026)",
    seoDescription:
      "Matrace, bytový a zahradní nábytek na Relaxin.cz se 7 ověřenými akcemi a cashbackem 1,25 % zpět do peněženky ZISKLY.cz (+50 Kč bonus).",
  },
  kobercekk: {
    seoTitle: "KoberceKK.cz slevový kód (7 akcí) & cashback 3 %",
    seoDescription:
      "Koberce, PVC, lino, vinyl a umělé trávy na KoberceKK.cz: 7 ověřených slevových kódů a akcí + 3 % cashback zpět na ZISKLY.cz (+50 Kč bonus).",
  },
  "aku-shop": {
    seoDescription:
      "Baterie a akumulátory s prodlouženou zárukou až 4 roky na AKU-SHOP.cz: ověřené akce a cashback zpět do peněženky ZISKLY.cz (+50 Kč bonus).",
  },
  nadeta: {
    seoDescription:
      "Náhradní díly pro myčky, pračky, lednice a kávovary + ovladače na Nadeta.cz: nakupujte výhodně s cashbackem přes ZISKLY.cz (+50 Kč bonus).",
  },
  ame: {
    seoDescription:
      "Náhradní díly pro elektroniku, LED podsvícení a ovladače skladem na AME.cz: ověřený partner ZISKLY.cz s cashbackem z nákupu.",
  },
  "diskont-zahradkar": {
    seoDescription:
      "Potřeby pro zahrádkáře, hnojiva, substráty, udírny i koření na Diskont-zahradkar.cz s cashbackem zpět přes ZISKLY.cz (+50 Kč bonus).",
  },
  sorrygravity: {
    seoTitle: "SorryGravity.cz slevy (5 akcí) & cashback 2,5 %",
    seoDescription:
      "Prémiové sportovní a outdoor vybavení na SorryGravity.cz: 5 ověřených akcí a cashback 2,5 % zpět na účet přes ZISKLY.cz (+50 Kč bonus).",
  },
  chladnezbrane: {
    seoDescription:
      "Nože, meče, sekery a outdoor výbava na ChladnéZbraně.cz: získejte cashback až 2,8 % zpět z objednávky přes ZISKLY.cz (+50 Kč bonus).",
  },
  francobene: {
    seoDescription:
      "Stylové české šperky Franco Bene s osobním přístupem: objednejte na francobene.cz a získejte až 7,5 % cashback zpět přes ZISKLY.cz.",
  },
  mikov: {
    seoTitle: "Mikov.cz slevy (58 akcí) & cashback 3 % (2026)",
    seoDescription:
      "Tradiční český výrobce nožů Mikov a kancelářské techniky RON: 58 aktuálních akcí a 3 % cashback zpět z nákupu na ZISKLY.cz.",
  },
};

const CURATED_ARTICLE_SEO: Record<string, { seoTitle: string; seoDescription: string }> = {
  "wolt-vs-foodora-kuryr-srovnani": {
    seoTitle: "Wolt vs. Foodora kurýr 2026: Reálný výdělek + 4 000 Kč bonus",
    seoDescription:
      "Kolik reálně vydělá Wolt a Foodora kurýr v ČR (2026) po odečtení nákladů? Srovnání směn, IČO vs. flotily a návod na startovací bonus až 4 000 Kč.",
  },
  "jak-si-privydelat-jako-wolt-kuryr": {
    seoTitle: "Wolt kurýr 2026: Výdělky na hodinu, daně a bonus 4 000 Kč",
    seoDescription:
      "Kompletní průvodce pro Wolt kurýry 2026: reálný výdělek 250–450 Kč/h, jak na IČO vs. flotilu a jak aktivovat startovací bonus až 4 000 Kč (kód CPCJPUX).",
  },
  "revolut-recenze-a-zkusenosti": {
    seoTitle: "Revolut recenze 2026: Poplatky, kurzy a jak získat bonus",
    seoDescription:
      "Aktuální zkušenosti s Revolut v ČR (2026): jak ušetřit na převodech měn, na co dát pozor o víkendu a jak získat uvítací bonus zdarma přes ZISKLY.cz.",
  },
  "mbank-mkonto-recenze-bonus-1000": {
    seoTitle: "mBank mKonto recenze 2026: Spoření 4,41 % & cashback",
    seoDescription:
      "Podrobná recenze mBank mKonto v roce 2026: mSpořicí účet Plus až 4,41 % p.a. (do 31. 1. 2027), cashback až 250 Kč přes ZISKLY, sazebník a poplatky.",
  },
};

function buildUpgradedPromoTitle(params: {
  name: string;
  slug: string;
  cashbackAllowed: boolean;
  userCashbackLabel: string | null;
  promosCount: number;
  currentTitle: string;
}): string {
  const couponsOk = areCouponsAllowedForOffer(params.slug);
  const cb = params.cashbackAllowed && params.userCashbackLabel
    ? params.userCashbackLabel.replace(/^Cashback\s+/i, "cashback ")
    : null;

  const promoNoun = couponsOk
    ? params.promosCount >= 3
      ? `slevové kódy (${params.promosCount})`
      : "slevový kód"
    : params.promosCount >= 3
      ? `akce (${params.promosCount})`
      : "slevy a akce";

  let candidate: string;
  if (cb) {
    candidate = `${params.name} – ${promoNoun} & ${cb} (2026)`;
  } else {
    candidate = `${params.name} – ${promoNoun} a ověřené nabídky 2026`;
  }

  if (candidate.length > 64 && cb) {
    candidate = `${params.name} – ${couponsOk ? "slevové kódy" : "akce"} & ${cb}`;
  }
  if (candidate.length > 64) {
    candidate = `${params.name} – ${couponsOk ? "slevový kód" : "akce"} 2026`;
  }
  return candidate;
}

async function run() {
  const offers = await prisma.offer.findMany({
    where: { active: true },
    select: {
      id: true,
      slug: true,
      name: true,
      seoTitle: true,
      seoDescription: true,
      cashbackAllowed: true,
      userCashbackLabel: true,
      _count: { select: { promos: { where: { active: true } } } },
    },
  });

  const updatedSlugs = new Set<string>();
  let curatedCount = 0;
  let cleanedDoubleBrandCount = 0;
  let upgradedPromoTitleCount = 0;

  for (const o of offers) {
    let nextTitle = o.seoTitle?.trim() || "";
    let nextDesc = o.seoDescription?.trim() || "";
    let changed = false;

    // 1. Odstranění zdvojeného "| ZISKLY.cz" / "| BONUSLY" ze seoTitle
    if (/\|\s*(ziskly(\.cz)?|bonusly(\.cz)?)\s*$/i.test(nextTitle)) {
      nextTitle = nextTitle.replace(/\s*\|\s*(ziskly(\.cz)?|bonusly(\.cz)?)\s*$/i, "").trim();
      cleanedDoubleBrandCount++;
      changed = true;
    }

    // 2. Kurátorované opravy (GSC CTR hity + useknuté popisy + BONUSL)
    const curated = CURATED_OFFER_SEO[o.slug];
    if (curated) {
      if (curated.seoTitle && curated.seoTitle !== nextTitle) {
        nextTitle = curated.seoTitle;
        changed = true;
      }
      if (curated.seoDescription && curated.seoDescription !== nextDesc) {
        nextDesc = curated.seoDescription;
        changed = true;
      }
      curatedCount++;
    }

    // 3. Upgrade seoTitle u nabídek s aktivními akcemi/kupóny, kde chybí slevový signál
    if (
      !curated?.seoTitle &&
      o._count.promos > 0 &&
      !/kód|kod|kupón|kupon|slev|akce|akcí/i.test(nextTitle)
    ) {
      nextTitle = buildUpgradedPromoTitle({
        name: o.name,
        slug: o.slug,
        cashbackAllowed: o.cashbackAllowed,
        userCashbackLabel: o.userCashbackLabel,
        promosCount: o._count.promos,
        currentTitle: nextTitle,
      });
      upgradedPromoTitleCount++;
      changed = true;
    }

    // 4. Pojistka proti případnému zbytku BONUSL*
    if (/bonusl/i.test(nextDesc)) {
      nextDesc = nextDesc.replace(/BONUSLY(\.cz)?|BONUSL/gi, "ZISKLY");
      changed = true;
    }

    if (changed) {
      await prisma.offer.update({
        where: { id: o.id },
        data: { seoTitle: nextTitle, seoDescription: nextDesc },
      });
      updatedSlugs.add(o.slug);
    }
  }

  let updatedArticles = 0;
  for (const [slug, seo] of Object.entries(CURATED_ARTICLE_SEO)) {
    const res = await prisma.article.updateMany({
      where: { slug },
      data: { seoTitle: seo.seoTitle, seoDescription: seo.seoDescription },
    });
    updatedArticles += res.count;
  }

  // Finální kontrolní metrika
  const after = await prisma.offer.findMany({
    where: { active: true },
    select: { slug: true, seoTitle: true, seoDescription: true, _count: { select: { promos: { where: { active: true } } } } },
  });
  const remBonusl = after.filter((o) => /bonusl/i.test(`${o.seoTitle || ""} ${o.seoDescription || ""}`)).length;
  const remDoubleBrand = after.filter((o) => /\|\s*(ziskly|bonusly)/i.test(o.seoTitle || "")).length;
  const remBadEnd = after.filter((o) => /(\|\.|(\s[a-z]\.))$/.test((o.seoTitle || "").trim())).length;
  const remWeakPromo = after.filter((o) => o._count.promos > 0 && !/kód|kod|kupón|kupon|slev|akce|akcí/i.test(o.seoTitle || "")).length;
  const remTruncDesc = after.filter((o) => {
    const d = (o.seoDescription || "").trim();
    return d.length > 0 && !/[.!?%0-9Kč€\)]$/.test(d);
  }).length;

  console.log("SEO & CTR Fix Summary:", {
    updatedOffers: updatedSlugs.size,
    curatedCount,
    cleanedDoubleBrandCount,
    upgradedPromoTitleCount,
    updatedArticles,
    remainingIssues: { remBonusl, remDoubleBrand, remBadEnd, remWeakPromo, remTruncDesc },
  });

  fs.writeFileSync(
    "/Users/adammacha/.gemini/antigravity/brain/5df4c740-7c1d-4a2c-bf77-02344aa3df06/scratch/seo_updated_slugs.json",
    JSON.stringify([...updatedSlugs])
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
