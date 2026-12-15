import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const OFFER_TERMS_SEED: Array<{
  slug: string;
  exclusions: string[];
  cashbackTiers?: Array<{ label: string; rate: string; note?: string }>;
}> = [
  {
    slug: "allegro",
    exclusions: [
      "Krátká platnost měřicí cookie pouze 1 den (24 hodin) — objednávku dokončete ideálně ihned po prokliku.",
      "Objednávky dokončené v mobilní aplikaci Allegro se s cashbackem nespárují (nakupujte v prohlížeči).",
      "Nákup dárkových poukazů, digitálních voucherů a cena dopravy či dobírky.",
      "Stornované objednávky, vrácené zboží nebo aktivní AdBlock při nákupu.",
    ],
    cashbackTiers: [
      {
        label: "Běžné nákupy na tržišti Allegro.cz",
        rate: "až 2 %",
        note: "Sazba se odvíjí od kategorie zboží na tržišti",
      },
      {
        label: "Dárkové poukazy, poplatky a doprava",
        rate: "0 % (vyloučeno)",
        note: "Bez nároku na cashback",
      },
    ],
  },
  {
    slug: "eobuv",
    exclusions: [
      "Schválení cashbacku trvá zpravidla až 120 dní od vytvoření objednávky.",
      "Použití neschváleného slevového kódu z jiného webu mimo ZISKLY.cz může cashback zrušit.",
      "Nákupy v mobilní aplikaci eObuv, dárkové poukazy, doprava a dobírka.",
    ],
    cashbackTiers: [
      { label: "První objednávka nového zákazníka", rate: "3,5 %", note: "Z ceny zboží bez DPH a dopravy" },
      { label: "Objednávka stávajícího zákazníka", rate: "1,4 %", note: "Z ceny zboží bez DPH a dopravy" },
      { label: "Dárkové poukazy a doprava", rate: "0 % (vyloučeno)" },
    ],
  },
  {
    slug: "lounge-by-zalando",
    exclusions: [
      "Schválení objednávky partnerem trvá zpravidla do 150 dní.",
      "Pouhé stažení mobilní aplikace nezakládá nárok na peněžní cashback — nakupujte v prohlížeči.",
      "Použití cizích kupónů mimo ZISKLY.cz a vrácení zboží.",
    ],
    cashbackTiers: [
      { label: "Online nákup přes web Lounge by Zalando", rate: "0,4 %", note: "Z čisté hodnoty objednávky" },
      { label: "Nová registrace do nákupního klubu", rate: "15 Kč", note: "Jednorázová odměna za novou registraci" },
      { label: "Stažení mobilní aplikace", rate: "0 Kč", note: "Pro cashback objednejte na webu" },
    ],
  },
  {
    slug: "istyle",
    exclusions: [
      "Na vlajkový hardware Apple a novinky platí nižší základní sazba než na příslušenství.",
      "Nákup dárkových poukazů, doprava a B2B/velkoobchodní objednávky.",
      "Objednávku dokončete na webu se zapnutými cookies a bez cizích kódů.",
    ],
    cashbackTiers: [
      { label: "Příslušenství, audio a doplňky", rate: "až 3,2 %", note: "Z ceny zboží bez DPH a dopravy" },
      { label: "Vybraný hardware a novinky Apple", rate: "od 0,2 %", note: "Snížená maržová kategorie výrobce" },
      { label: "Dárkové poukazy a doprava", rate: "0 % (vyloučeno)" },
    ],
  },
  {
    slug: "answear",
    exclusions: [
      "Objednávky dokončené v mobilní aplikaci Answear se nemusí spárovat — nakupujte přes webový prohlížeč.",
      "Schválení probíhá po uplynutí 30denní lhůty pro vrácení (zpravidla do 60 dní).",
      "Dárkové karty, poštovné a cizí neověřené kódy mimo ZISKLY.cz.",
    ],
    cashbackTiers: [
      { label: "Online objednávka na Answear.cz", rate: "4 %", note: "Více než 600 módních značek" },
      { label: "Dárkové poukazy a doprava", rate: "0 % (vyloučeno)" },
    ],
  },
  {
    slug: "lidl",
    exclusions: [
      "Cashback platí pouze pro online nákupy na Lidl-shop.cz (nevztahuje se na nákupy v kamenných prodejnách).",
      "Dárkové poukazy, dopravné, příplatky za nadrozměrné zboží a DPH.",
      "Stornované objednávky a zboží vrácené do 30 dnů.",
    ],
    cashbackTiers: [
      { label: "Online sortiment Lidl-shop.cz", rate: "1,5 %", note: "Móda, dílna Parkside, domácnost i zahrada" },
      { label: "Kamenné prodejny & dárkové karty", rate: "0 % (vyloučeno)" },
    ],
  },
  {
    slug: "adidas",
    exclusions: [
      "Partner Adidas.cz v affiliate programu nepovoluje kombinaci s veřejnými kupónovými weby.",
      "Platnost měřicí cookie je 30 dní; objednávku dokončete v prohlížeči bez AdBlocku.",
      "Dárkové karty, limitované edice mimo program a cena dopravy.",
    ],
  },
  {
    slug: "huawei",
    exclusions: [
      "Platnost měřicí cookie je 30 dní; vyhněte se cizím slevovým kódům mimo ZISKLY.cz.",
      "Dárkové poukazy, doprava, dobírka a stornované objednávky.",
    ],
    cashbackTiers: [
      { label: "Příslušenství a vybraná zařízení Huawei", rate: "až 4 %", note: "Z ceny bez DPH a dopravy" },
      { label: "Základní modely a novinky", rate: "od 2 %", note: "Dle zařazení položky v e-shopu" },
      { label: "Doprava a dárkové karty", rate: "0 % (vyloučeno)" },
    ],
  },
  {
    slug: "lego",
    exclusions: [
      "Platnost měřicí cookie je 30 dní; objednávku je nutné dokončit online na LEGO.com.",
      "Dárkové poukazy LEGO, poštovné, DPH a nadlimitní překupnické objednávky.",
    ],
    cashbackTiers: [
      { label: "Vybrané stavebnice LEGO online", rate: "až 2,45 %", note: "Z čisté ceny zboží" },
      { label: "Novinky a exkluzivní sety", rate: "od 1,05 %", note: "Snížená sazba v programu" },
      { label: "Dárkové poukazy a poštovné", rate: "0 % (vyloučeno)" },
    ],
  },
  {
    slug: "vivantis",
    exclusions: [
      "Schválení cashbacku trvá zpravidla 30–60 dní po doručení zboží.",
      "Použití cizího nepartnerského slevového kódu může zrušit nárok na cashback.",
      "Dárkové poukazy, doprava a vrácené položky.",
    ],
    cashbackTiers: [
      { label: "Vybrané značky, šperky a móda", rate: "až 5,5 %", note: "Nejvyšší provizní kategorie" },
      { label: "Kosmetika, parfémy a zlevněné zboží", rate: "od 1,05 %", note: "Základní provizní skupina" },
      { label: "Dárkové poukazy a doprava", rate: "0 % (vyloučeno)" },
    ],
  },
  {
    slug: "cedok",
    exclusions: [
      "Cashback se schvaluje až po uskutečnění zájezdu / návratu z dovolené.",
      "Telefonické či pobočkové rezervace mimo online formulář po prokliku se nezapočítávají.",
      "Doplňkové poplatky, víza a stornované rezervace.",
    ],
  },
  {
    slug: "csob-pojistovna",
    exclusions: [
      "Pojistku sjednejte v online webové kalkulačce (nikoliv přes mobilní aplikaci ČSOB SMART).",
      "Neuhrazené nebo v zákonné lhůtě zrušené pojistné smlouvy.",
      "Akční poukázky platí pouze při splnění termínu a podmínek konkrétní kampaně.",
    ],
  },
  {
    slug: "vodafone",
    exclusions: [
      "Objednávku či poptávku dokončete v prohlížeči přes web Vodafone.cz (ne v aplikaci Můj Vodafone).",
      "Vyžaduje platné kontaktní údaje a skutečnou aktivaci tarifu nebo pevného internetu.",
    ],
  },
  {
    slug: "petexpert",
    exclusions: [
      "Krátká platnost měřicí cookie pouze 7 dní — pojistku sjednejte ihned po prokliku.",
      "Schválení cashbacku trvá minimálně 2 měsíce od aktivace a uhrazení pojistné smlouvy.",
      "Odstoupení od smlouvy nebo nezaplacení pojistného nárok na odměnu ruší.",
    ],
  },
];

async function main() {
  let updated = 0;
  for (const item of OFFER_TERMS_SEED) {
    const existing = await prisma.offer.findUnique({
      where: { slug: item.slug },
      select: { id: true },
    });
    if (!existing) {
      console.log(`Skipping missing slug: ${item.slug}`);
      continue;
    }
    await prisma.offer.update({
      where: { id: existing.id },
      data: {
        exclusions: item.exclusions,
        ...(item.cashbackTiers ? { cashbackTiers: item.cashbackTiers } : {}),
      },
    });
    updated++;
  }
  console.log(`Updated structured terms/exclusions for ${updated} top offers.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
