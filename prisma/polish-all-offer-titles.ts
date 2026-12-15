import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { areCouponsAllowedForOffer } from "../lib/offer-seo";

const prisma = new PrismaClient();

/**
 * Ručně vyladěné CTR titulky (40–56 znaků) pro vlajkové TOP značky, uříznuté titulky,
 * ultra-krátké titulky a nabídky bez konverzního háčku.
 */
const CURATED_TITLES: Record<string, string> = {
  // Vlajkové / uříznuté / příliš dlouhé titulky (GSC TOP pozice)
  lidl: "Lidl-shop.cz slevové kódy (-25 %) & cashback 2026",
  answear: "Answear.cz slevový kód (-50 %) & cashback 4 % (2026)",
  cedok: "Čedok.cz slevy First & Last Minute + cashback 1,9 %",
  "blue-style": "Blue-style.cz slevy až -64 % & dovolená 2026",
  fischer: "FISCHER.cz slevy First & Last Minute 2026",
  eximtours: "EXIM tours dovolená a slevy až -60 % (2026)",
  dormeo: "Dormeo.cz slevový kód & cashback 6 % (2026)",
  bauerhockey: "Bauerhockey.cz slevový kód (-50 %) & cashback 2,5 %",
  "wolt-kuryr": "Wolt kurýr bonus 6 500 Kč: Kód CPUCRJAA3 (2026)",
  "axa-assistance": "AXA Assistance sleva 50 % & cashback 9 % (2026)",
  lipoo: "Lipoo.cz slevový kód BRUM3 & cashback 6 % (2026)",
  driveto: "Driveto.cz operativní leasing + cashback až 1 000 Kč",
  investown: "Investown bonus 1 500 Kč: Kód 0G1ADBC5 (2026)",
  flowpay: "Flowpay.io 2026: Financování firem až 2,5 mil. Kč",
  "paragon-software": "Paragon Software slevy a zálohování Mac/PC 2026",
  rossmann: "Rossmann.cz akce až -40 % & ROSSMANN CLUB (2026)",
  esky: "eSky.cz slevy na letenky, hotely a eurovíkendy 2026",
  audioteka: "Audioteka.cz kód AFFSLEVA5 (-5 %) & cashback až 5 %",
  gourmetkava: "GourmetKáva.cz kód KAVAQ4 (-7 %) & cashback 3,5 %",
  spinkids: "Spinkids.cz kód AFF-SPIN10 (-10 %) & cashback 4 %",
  "kiddo-world": "Kiddo-World.cz kód XMAS20 (-20 %) & cashback 7,5 %",
  "superpotraviny-naturalis": "Naturalis.cz slevové kódy & cashback až 4,5 %",
  kitchenshop: "KitchenShop.eu slevový kód & cashback 3 % (2026)",
  parys: "PARYS.cz slevový kód & cashback až 3,5 % (2026)",
  automobilovedily24: "Automobilovedily24.cz kód & cashback až 4 % (2026)",
  idealninajemce: "IdeálníNájemce.cz slevový kód & cashback 2 000 Kč",
  petexpert: "PetExpert.cz pojištění psů: akce & cashback 200 Kč",
  "nejlevnejsi-pneu": "NejlevnějšíPneu.cz slevový kód & cashback 2026",
  "vse-pro-strechu": "Vše-pro-střechu.cz kódy až -11 % & cashback 3 %",
  jabkolevne: "Jabkolevně.cz slevový kód sleva600 (-600 Kč) 2026",
  booking: "Booking.com Partner: 0 % provize pro ubytovatele",
  mutumutu: "Mutumutu životní pojištění: až 30 % zpět (2026)",
  acema: "Acema úvěr a konsolidace – recenze & podmínky 2026",
  poptavej: "Poptávej.cz recenze 2026 – poptávky řemeslníků",
  "honzovy-longboardy": "Honzovy-longboardy.cz slevový kód a slevy 2026",
  eroticcity: "EroticCity.cz slevový kód a diskrétní akce 2026",
  ventilatory: "VENTILÁTORY.cz slevový kód a akce na rekuperaci",
  originalnipneu: "Originálnípneu.cz slevový kód a akce na pneu 2026",
  rawbark: "Rawbark.cz slevový kód a granule na míru 2026",
  "aqua-angels": "Aqua-angels.cz slevový kód a akční sety 2026",
  snackstore: "SnackStore.cz slevový kód & akce na snacky 2026",
  "nejlevnejsiprotein": "Nejlevnějšíprotein.cz slevový kód & cashback 6,5 %",
  "kompresory-vzduchotechnika": "Kompresory-vzduchotechnika.cz kód & cashback 2,5 %",
  armyfantasy: "ArmyFantasy.cz slevový kód & cashback 3,5 % (2026)",
  tentino: "TENTino.cz slevový kód & cashback až 3,2 % (2026)",
  leontyna: "Leontyna.cz slevový kód & cashback 2,5 % (2026)",
};

const NON_ESHOP_CATEGORIES = new Set(["banky", "finance", "extra-prijem", "bonusy"]);

function formatShortCb(label: string | null): string | null {
  if (!label) return null;
  return label.replace(/^Cashback\s+/i, "cashback ").trim();
}

function buildOptimizedTitle(params: {
  slug: string;
  name: string;
  categorySlug: string;
  cashbackAllowed: boolean;
  userCashbackLabel: string | null;
  promosCount: number;
  currentTitle: string;
}): string {
  const { slug, name, categorySlug, cashbackAllowed, userCashbackLabel, promosCount, currentTitle } = params;
  const couponsOk = areCouponsAllowedForOffer(slug);
  const cb = cashbackAllowed ? formatShortCb(userCashbackLabel) : null;

  // 1. Kurátorované titulky mají přednost
  if (CURATED_TITLES[slug]) {
    return CURATED_TITLES[slug];
  }

  // 2. Zkrátit příliš dlouhé titulky (> 58 znaků) při zachování klíčových slov
  if (currentTitle.length > 58) {
    if (cb && couponsOk) {
      const c1 = `${name} slevový kód & ${cb} (2026)`;
      if (c1.length <= 58) return c1;
      const c2 = `${name} – kódy & ${cb}`;
      if (c2.length <= 58) return c2;
    }
    if (cb) {
      const c1 = `${name} slevy & ${cb} (2026)`;
      if (c1.length <= 58) return c1;
    }
    return currentTitle.replace(/\s+\(2026\)$/, "").slice(0, 58).trim();
  }

  // 3. E-shopy a služby s povolenými kupóny, kde v titulku chybí „slevový kód / kupón“
  const isEshopOrService = !NON_ESHOP_CATEGORIES.has(categorySlug);
  const hasCouponWord = /kód|kod|kupón|kupon/i.test(currentTitle);
  const isShort = currentTitle.length < 28;
  const missingYear = !/202[567]/.test(currentTitle);

  if (isEshopOrService && couponsOk && (!hasCouponWord || isShort || missingYear)) {
    const codeTerm = promosCount >= 3 ? `slevové kódy (${promosCount})` : "slevový kód";
    if (cb) {
      const t1 = `${name} ${codeTerm} & ${cb} (2026)`;
      if (t1.length <= 58) return t1;
      const t2 = `${name} slevový kód & ${cb} (2026)`;
      if (t2.length <= 58) return t2;
      const t3 = `${name} – slevové kódy & ${cb}`;
      if (t3.length <= 58) return t3;
      const t4 = `${name} – kódy & ${cb}`;
      if (t4.length <= 58) return t4;
    } else {
      const t1 = `${name} ${codeTerm} a ověřené akce 2026`;
      if (t1.length <= 58) return t1;
      const t2 = `${name} – slevový kód & akce 2026`;
      if (t2.length <= 58) return t2;
    }
  }

  // 4. Nabídky bez kupónů (NO_COUPON_OFFER_SLUGS), které jsou krátké nebo bez roku
  if (!couponsOk && (isShort || missingYear)) {
    if (cb) {
      const t1 = `${name} – akce, slevy & ${cb} (2026)`;
      if (t1.length <= 58) return t1;
      const t2 = `${name} – slevy & ${cb} (2026)`;
      if (t2.length <= 58) return t2;
    }
  }

  // 5. Krátké titulky / chybějící rok u finančních či ostatních nabídek
  if (isShort || missingYear) {
    if (cb && !/cashback/i.test(currentTitle)) {
      const t = `${name} – ${cb} & recenze 2026`;
      if (t.length <= 58) return t;
    }
    if (!/202[567]/.test(currentTitle) && currentTitle.length <= 50) {
      return `${currentTitle} (2026)`;
    }
  }

  return currentTitle;
}

async function run() {
  const offers = await prisma.offer.findMany({
    where: { active: true },
    select: {
      id: true,
      slug: true,
      name: true,
      seoTitle: true,
      cashbackAllowed: true,
      userCashbackLabel: true,
      category: { select: { slug: true } },
      _count: { select: { promos: { where: { active: true } } } },
    },
  });

  const updatedSlugs: string[] = [];

  for (const o of offers) {
    const current = (o.seoTitle || "").trim();
    const next = buildOptimizedTitle({
      slug: o.slug,
      name: o.name,
      categorySlug: o.category.slug,
      cashbackAllowed: o.cashbackAllowed,
      userCashbackLabel: o.userCashbackLabel,
      promosCount: o._count.promos,
      currentTitle: current,
    });

    if (next !== current) {
      await prisma.offer.update({
        where: { id: o.id },
        data: { seoTitle: next },
      });
      updatedSlugs.push(o.slug);
    }
  }

  // Finální audit všech 938 titulků po úpravě
  const after = await prisma.offer.findMany({
    where: { active: true },
    select: {
      slug: true,
      seoTitle: true,
      category: { select: { slug: true } },
      _count: { select: { promos: { where: { active: true } } } },
    },
  });

  const tooLongOver58 = after.filter((o) => (o.seoTitle || "").length > 58);
  const tooShortUnder28 = after.filter((o) => (o.seoTitle || "").length < 28);
  const trailingPunct = after.filter((o) => /[.,:\-–|]$/.test((o.seoTitle || "").trim()));
  const missingYear = after.filter((o) => !/202[567]/.test(o.seoTitle || ""));
  const missingHook = after.filter(
    (o) => !/cashback|slev|kód|kod|kupón|kupon|akc|bonus|recenz|úrok|pojišt|tarif|výdělek|odměn|leasing|financování|úvěr|provize/i.test(o.seoTitle || "")
  );
  const forbiddenWithCoupon = after.filter(
    (o) => !areCouponsAllowedForOffer(o.slug) && /kód|kod|kupón|kupon/i.test(o.seoTitle || "")
  );
  const eshopMissingCoupon = after.filter(
    (o) =>
      areCouponsAllowedForOffer(o.slug) &&
      !NON_ESHOP_CATEGORIES.has(o.category.slug) &&
      !/kód|kod|kupón|kupon/i.test(o.seoTitle || "")
  );

  console.log("Updated titles count:", updatedSlugs.length);
  console.log("Post-audit metrics across", after.length, "active offers:", {
    tooLongOver58: tooLongOver58.map((o) => `${o.slug} (${o.seoTitle?.length}): ${o.seoTitle}`),
    tooShortUnder28: tooShortUnder28.map((o) => `${o.slug} (${o.seoTitle?.length}): ${o.seoTitle}`),
    trailingPunct: trailingPunct.map((o) => `${o.slug}: ${o.seoTitle}`),
    missingYearCount: missingYear.length,
    missingYearSample: missingYear.slice(0, 10).map((o) => `${o.slug}: ${o.seoTitle}`),
    missingHook: missingHook.map((o) => `${o.slug}: ${o.seoTitle}`),
    forbiddenWithCoupon: forbiddenWithCoupon.map((o) => `${o.slug}: ${o.seoTitle}`),
    eshopMissingCouponCount: eshopMissingCoupon.length,
  });

  fs.writeFileSync(
    "/Users/adammacha/.gemini/antigravity/brain/5df4c740-7c1d-4a2c-bf77-02344aa3df06/scratch/polished_title_slugs.json",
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
