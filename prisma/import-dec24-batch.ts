import "dotenv/config";
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const VERIFIED_AT = new Date("2026-12-24T00:00:00.000Z");

interface PromoSeed {
  trackingSlug: string;
  title: string;
  description: string | null;
  badge: string | null;
  code: string | null;
  validUntil: string | null;
  affiliateUrl: string;
  order: number;
}

interface OfferSeed {
  slug: string;
  name: string;
  categorySlug: string;
  partnerNetwork: "ehub" | "dognet" | "cj";
  ehubCampaignId?: string | null;
  logo: string;
  priority: number;
  featured: boolean;
  rating: number;
  referralUrl: string;
  affiliateUrl: string;
  cashbackAllowed: boolean;
  partnerCommissionRate: string;
  cashbackSharePct: number;
  userCashbackLabel: string | null;
  cashbackTiers?: Array<{ label: string; rate: string; note?: string }>;
  bonus: string;
  bonusDescription: string;
  promoCode?: string | null;
  promoCodeNote?: string | null;
  ctaLabel: string;
  shortDescription: string;
  description: string;
  requirements: string[];
  pros: string[];
  cons: string[];
  exclusions: string[];
  seoTitle: string;
  seoDescription: string;
  faq: Array<{ question: string; answer: string }>;
  promos: PromoSeed[];
}

function makeStandardCashbackFaq(
  name: string,
  cashbackLabel: string,
  cookieDays: number
): Array<{ question: string; answer: string }> {
  return [
    {
      question: `Jak získat ${cashbackLabel} na ${name}?`,
      answer: `Stačí se zdarma přihlásit na ZISKLY.cz, kliknout na tlačítko na této stránce a dokončit objednávku na ${name} v jednom okně prohlížeče. Po schválení objednávky partnerem vám připíšeme ${cashbackLabel} do ZISKLY peněženky (výplata už od 250 Kč).`,
    },
    {
      question: `Jak dlouho platí měřicí cookie u ${name}?`,
      answer: `Měřicí okno u ${name} má délku ${cookieDays} ${cookieDays === 1 ? "den" : cookieDays < 5 ? "dny" : "dní"} od prokliku ze ZISKLY.cz.`,
    },
  ];
}

function makeCashbackDesc(
  name: string,
  intro: string,
  cashbackLabel: string,
  cookieDays: number,
  extraNote?: string
): string {
  const noteBlock = extraNote ? `\n\n> **Poznámka k podmínkám:** ${extraNote}` : "";
  return `**${name}** — ${intro}\n\n### Jak získat ${cashbackLabel} na ${name}\n1. Přihlaste se ke svému účtu na **ZISKLY.cz** (registrace je zdarma se vstupním bonusem **+50 Kč**).\n2. Proklikněte se na ${name} přes zelené tlačítko na této stránce a dokončete objednávku v témže okně prohlížeče.\n3. Po schválení objednávky partnerem vám připíšeme **${cashbackLabel}** do ZISKLY peněženky (výplata na bankovní účet už od 250 Kč; měřicí cookie ${cookieDays} ${cookieDays === 1 ? "den" : cookieDays < 5 ? "dny" : "dní"}).${noteBlock}`;
}

const OFFERS: OfferSeed[] = [
  // =========================================================================
  // 1) eHUB (6 nově schválených kampaní)
  // =========================================================================
  {
    slug: "applemix",
    name: "Applemix.cz",
    categorySlug: "elektro",
    partnerNetwork: "ehub",
    ehubCampaignId: "ba23b020",
    logo: "/logos/applemix.png",
    priority: 460,
    featured: false,
    rating: 4.6,
    referralUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=904d6f47",
    affiliateUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=904d6f47",
    cashbackAllowed: true,
    partnerCommissionRate: "PPS 1,00 % (30 dní cookie, CB skupina)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 0,5 %",
    bonus: "Cashback 0,5 % z nákupu",
    bonusDescription: "Nakupujte příslušenství pro Apple na Applemix.cz přes ZISKLY a získejte cashback 0,5 % zpět.",
    ctaLabel: "Přejít na Applemix.cz",
    shortDescription:
      "Český e-shop s příslušenstvím pro iPhone, iPad, Apple Watch, AirPods a Mac — kryty, skla, MagSafe nabíječky i řemínky.",
    description: makeCashbackDesc(
      "Applemix.cz",
      "je český specializovaný e-shop s příslušenstvím pro iPhone, iPad, Apple Watch, AirPods a Mac. V nabídce najdete kryty, ochranná skla, MagSafe nabíječky, kabely i řemínky skladem s rychlým doručením.",
      "Cashback 0,5 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Applemix.cz.",
      "Povolit cookies v prohlížeči (30 dní) a vypnout AdBlock.",
      "Nepoužívat cizí slevové kupóny neurčené pro affiliate.",
    ],
    pros: [
      "Široký výběr příslušenství pro celý Apple ekosystém.",
      "Cashback 0,5 % zpět do ZISKLY peněženky + 30denní cookie.",
    ],
    cons: [
      "Nižší cashback sazba (0,5 %) daná schválenou skupinou pro cashback portály.",
    ],
    exclusions: [
      "Provize nemusí být schválena při použití kupónů neurčených pro affiliate.",
      "Velkoobchodní (B2B) objednávky dlouhodobých odběratelů s upraveným ceníkem.",
    ],
    seoTitle: "Applemix.cz slevový kód & cashback 0,5 % (2026)",
    seoDescription:
      "Příslušenství pro iPhone, Apple Watch, AirPods a Mac na Applemix.cz se slevami a cashbackem 0,5 % zpět přes ZISKLY.cz (+50 Kč bonus za registraci).",
    faq: makeStandardCashbackFaq("Applemix.cz", "Cashback 0,5 %", 30),
    promos: [],
  },
  {
    slug: "berserkr",
    name: "Berserkr.cz",
    categorySlug: "krasa-a-zdravi",
    partnerNetwork: "ehub",
    ehubCampaignId: "3ec0e5e9",
    logo: "/logos/berserkr.jpg",
    priority: 390,
    featured: false,
    rating: 4.5,
    referralUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=b1f6046f",
    affiliateUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=b1f6046f",
    cashbackAllowed: false,
    partnerCommissionRate: "PPS 8,00 % (30 dní cookie, bez cashbacku)",
    cashbackSharePct: 0,
    userCashbackLabel: null,
    bonus: "Ověřené akce a degustační boxy",
    bonusDescription: "Poctivé sušené maso s vysokým obsahem bílkovin, degustační boxy i dárková balení přímo od Berserkr.cz.",
    ctaLabel: "Přejít na Berserkr.cz",
    shortDescription:
      "Český e-shop s poctivým sušeným masem (jerky) s vysokým obsahem bílkovin, výraznými příchutěmi a dárkovými degustačními boxy.",
    description:
      "**Berserkr.cz** prodává poctivé sušené maso pro všechny, kteří chtějí pořádnou chuť a vysoký obsah bílkovin bez zbytečností — od klasických balení přes degustační boxy až po dárkové sady.\n\n*Upozornění:* Podmínky partnerského programu Berserkr.cz **neumožňují poskytování cashbacku ani používání prohlížečových rozšíření**, proto odkaz slouží přímo k přechodu na oficiální akce a nabídku e-shopu.",
    requirements: [
      "Cashback u tohoto partnera není dle podmínek programu podporován.",
      "Objednávku dokončete přímo na Berserkr.cz bez cizích neaffiliate kupónů.",
    ],
    pros: [
      "Poctivé sušené maso s vysokým obsahem bílkovin a výraznými příchutěmi.",
      "Oblíbené degustační boxy a dárková balení.",
    ],
    cons: [
      "Partner zakazuje cashback i prohlížečové pluginy (odměna se do peněženky nepřipisuje).",
    ],
    exclusions: [
      "Cashback není u Berserkr.cz povolen dle podmínek affiliate programu.",
      "Zakázán prohlížečový plugin, velkoobchodní (B2B) objednávky a cizí kupóny.",
    ],
    seoTitle: "Berserkr.cz slevy a akce na sušené maso (2026)",
    seoDescription:
      "Poctivé sušené maso, degustační boxy a dárková balení na Berserkr.cz. Přehled aktuálních akcí a přímý vstup do oficiálního e-shopu přes ZISKLY.cz.",
    faq: [
      {
        question: "Proč u Berserkr.cz není dostupný cashback?",
        answer:
          "Partnerské podmínky programu Berserkr.cz výslovně zakazují využití cashbacku i prohlížečových rozšíření, proto tento program uvádíme čistě jako přehled oficiálních akcí bez cashbacku.",
      },
    ],
    promos: [],
  },
  {
    slug: "cheesehouse",
    name: "Cheesehouse.cz",
    categorySlug: "krasa-a-zdravi",
    partnerNetwork: "ehub",
    ehubCampaignId: "e0f55f38",
    logo: "/logos/cheesehouse.png",
    priority: 415,
    featured: false,
    rating: 4.7,
    referralUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=333eb4f5",
    affiliateUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=333eb4f5",
    cashbackAllowed: true,
    partnerCommissionRate: "PPS 10,00 % (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 5 %",
    bonus: "Cashback 5 % z nákupu",
    bonusDescription: "Nakupujte vyzrálé sýry, delikatesy a dárková balení na Cheesehouse.cz s cashbackem 5 % zpět.",
    ctaLabel: "Přejít na Cheesehouse.cz",
    shortDescription:
      "Specializovaný obchod se sýry, gurmánskými delikatesami a dárkovým balením sýrů pro každou příležitost.",
    description: makeCashbackDesc(
      "Cheesehouse.cz",
      "je sýrová speciálka zaměřená na kvalitní vyzrálé sýry, delikatesy od pečlivě vybraných dodavatelů i dárková balení a dárkové poukazy.",
      "Cashback 5 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Cheesehouse.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
      "Dokončit objednávku online v jednom okně prohlížeče.",
    ],
    pros: [
      "Vysoký cashback 5 % na kvalitní sýry a gurmánské dárkové koše.",
      "Možnost dárkového zabalení delikates i nákupu dárkového poukazu.",
    ],
    cons: [
      "Cashback nelze připsat při vypnutých cookies nebo aktivním AdBlocku.",
    ],
    exclusions: [
      "Standardní podmínky měření: objednávka musí být dokončena online v jednom okně prohlížeče.",
    ],
    seoTitle: "Cheesehouse.cz slevový kód & cashback 5 % (2026)",
    seoDescription:
      "Prémiové sýry, delikatesy a dárková balení na Cheesehouse.cz výhodněji s cashbackem 5 % zpět do peněženky ZISKLY.cz (+50 Kč vstupní bonus).",
    faq: makeStandardCashbackFaq("Cheesehouse.cz", "Cashback 5 %", 30),
    promos: [],
  },
  {
    slug: "hotdiamonds",
    name: "Hotdiamonds.cz",
    categorySlug: "nakupy-a-volny-cas",
    partnerNetwork: "ehub",
    ehubCampaignId: "c447d0c1",
    logo: "/logos/hotdiamonds.png",
    priority: 430,
    featured: false,
    rating: 4.7,
    referralUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=847096e9",
    affiliateUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=847096e9",
    cashbackAllowed: true,
    partnerCommissionRate: "PPS 10,00 % (30 dní cookie, CB skupina)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 5 %",
    bonus: "Cashback 5 % z nákupu šperků",
    bonusDescription: "Nakupujte britské šperky Hot Diamonds a Ava & Sky s cashbackem 5 % zpět přes ZISKLY.",
    ctaLabel: "Přejít na Hotdiamonds.cz",
    shortDescription:
      "Oficiální český e-shop britské šperkařské značky Hot Diamonds — stříbrné a pozlacené šperky s pravými diamanty.",
    description: makeCashbackDesc(
      "Hotdiamonds.cz",
      "je oficiální český e-shop britské šperkařské značky Hot Diamonds (provozuje Velija s.r.o.), která nabízí elegantní náhrdelníky, náušnice, náramky i prsteny a značku Ava & Sky.",
      "Cashback 5 %",
      30,
      "Pro získání cashbacku se proklikněte přímo přes ZISKLY.cz — partner zakazuje prohlížečové pluginy a neschválené kupóny."
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Hotdiamonds.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
      "Nepoužívat prohlížečové pluginy ani kupóny neurčené pro affiliate.",
    ],
    pros: [
      "Štědrý cashback 5 % na značkové šperky s pravými diamanty.",
      "Délka měřicího cookie okna 30 dní.",
    ],
    cons: [
      "Partner zakazuje použití prohlížečových pluginů a neschválených kupónů.",
    ],
    exclusions: [
      "Zakázány prohlížečové pluginy/rozšíření — proklik musí proběhnout přímo z webu ZISKLY.cz.",
      "Neschválené (neaffiliate) slevové kupóny a velkoobchodní (B2B) objednávky.",
    ],
    seoTitle: "Hotdiamonds.cz slevový kód & cashback 5 % (2026)",
    seoDescription:
      "Britské šperky Hot Diamonds s pravými diamanty na Hotdiamonds.cz. Nakupujte přes ZISKLY.cz s cashbackem 5 % zpět + 50 Kč vstupní bonus.",
    faq: makeStandardCashbackFaq("Hotdiamonds.cz", "Cashback 5 %", 30),
    promos: [],
  },
  {
    slug: "kouzelnesvicky",
    name: "Kouzelnésvíčky.cz",
    categorySlug: "zvirata-a-darky",
    partnerNetwork: "ehub",
    ehubCampaignId: "b9de4699",
    logo: "/logos/kouzelnesvicky.png",
    priority: 410,
    featured: false,
    rating: 4.8,
    referralUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=4bbb017d",
    affiliateUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=4bbb017d",
    cashbackAllowed: true,
    partnerCommissionRate: "PPS 10,00 % (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 5 %",
    bonus: "Cashback 5 % z nákupu",
    bonusDescription: "Ručně vyráběné přírodní svíčky ze 100% rostlinných vosků na Kouzelnésvíčky.cz s cashbackem 5 %.",
    ctaLabel: "Přejít na Kouzelnésvíčky.cz",
    shortDescription:
      "Rodinná česká firma vyrábějící ručně lité vonné svíčky ze 100% přírodních vosků s dlouhou dobou hoření.",
    description: makeCashbackDesc(
      "Kouzelnésvíčky.cz",
      "je rodinná česká značka zaměřená na ručně vyráběné svíčky ze 100% přírodních vosků s dlouhou dobou hoření, příjemnou vůní a zdravotní nezávadností — ideální i jako dárek.",
      "Cashback 5 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Kouzelnésvíčky.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Vysoký cashback 5 % na ručně vyráběné české přírodní svíčky.",
      "100% přírodní vosky bez škodlivin a dlouhá doba hoření.",
    ],
    cons: [
      "Cashback nelze připsat při vypnutých cookies nebo aktivním AdBlocku.",
    ],
    exclusions: [
      "Standardní podmínky měření: objednávka musí být dokončena online po prokliku ze ZISKLY.cz.",
    ],
    seoTitle: "Kouzelnésvíčky.cz slevový kód & cashback 5 % (2026)",
    seoDescription:
      "Ručně vyráběné svíčky ze 100% přírodních vosků na Kouzelnésvíčky.cz. Získejte cashback 5 % zpět přes ZISKLY.cz (+50 Kč bonus za registraci).",
    faq: makeStandardCashbackFaq("Kouzelnésvíčky.cz", "Cashback 5 %", 30),
    promos: [],
  },
  {
    slug: "lorooro",
    name: "LoroOro.cz",
    categorySlug: "moda-a-doplnky",
    partnerNetwork: "ehub",
    ehubCampaignId: "0fa057ca",
    logo: "/logos/lorooro.jpg",
    priority: 410,
    featured: false,
    rating: 4.7,
    referralUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=af719ada",
    affiliateUrl: "https://ehub.cz/system/scripts/click.php?a_aid=2eb84bd5&a_bid=af719ada",
    cashbackAllowed: true,
    partnerCommissionRate: "PPS 4,80 % (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 2,4 %",
    bonus: "Cashback 2,4 % z nákupu kabelek",
    bonusDescription: "Italské kožené kabelky a módní doplňky české značky LoroOro.cz s cashbackem 2,4 % zpět.",
    ctaLabel: "Přejít na LoroOro.cz",
    shortDescription:
      "Česká značka nadčasových kožených kabelek a doplňků vyráběných ručně v Itálii z prvotřídní kůže.",
    description: makeCashbackDesc(
      "LoroOro.cz",
      "je česká značka kožených kabelek a doplňků založená v roce 2017. Kabelky vznikají v Itálii z prvotřídní kůže a spojují nadčasový design, praktičnost a precizní řemeslné zpracování.",
      "Cashback 2,4 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na LoroOro.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Ručně šité italské kožené kabelky s cashbackem 2,4 % zpět.",
      "Délka měřicího cookie okna 30 dní.",
    ],
    cons: [
      "Cashback se počítá z čisté hodnoty objednávky po slevách a bez dopravy.",
    ],
    exclusions: [
      "Standardní podmínky měření: objednávka musí být dokončena online po prokliku ze ZISKLY.cz.",
    ],
    seoTitle: "LoroOro.cz slevový kód & cashback 2,4 % (2026)",
    seoDescription:
      "Kožené kabelky a doplňky LORO ORO šité v Itálii. Nakupujte na LoroOro.cz přes ZISKLY.cz s cashbackem 2,4 % zpět (+50 Kč bonus za registraci).",
    faq: makeStandardCashbackFaq("LoroOro.cz", "Cashback 2,4 %", 30),
    promos: [],
  },

  // =========================================================================
  // 2) Dognet (3 nově schválené kampaně)
  // =========================================================================
  {
    slug: "rukahore",
    name: "Rukahore.cz",
    categorySlug: "moda-a-doplnky",
    partnerNetwork: "dognet",
    logo: "/logos/rukahore.png",
    priority: 470,
    featured: false,
    rating: 4.7,
    referralUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Frukahore.cz%2F",
    affiliateUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Frukahore.cz%2F",
    cashbackAllowed: true,
    partnerCommissionRate: "10 % CPS (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 5 %",
    bonus: "Cashback 5 % z nákupu merche a streetwearu",
    bonusDescription: "CD, vinylové desky, originální merch i streetwear na Rukahore.cz s cashbackem 5 % zpět.",
    ctaLabel: "Přejít na Rukahore.cz",
    shortDescription:
      "Největší československý e-shop s rapovým i hudebním merchem, CD, vinyly, mikinami a limitovaným streetwearem.",
    description: makeCashbackDesc(
      "Rukahore.cz",
      "je ikonický e-shop pro fanoušky hudby, hip-hopu a streetwear módy. Najdete zde originální merch interpretů, alba na CD i vinylech, limitované edice, mikiny, trička a doplňky.",
      "Cashback 5 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Rukahore.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Vysoký cashback 5 % na originální hudební merch, CD, vinyly i streetwear.",
      "30denní měřicí cookie okno.",
    ],
    cons: [
      "U stornovaných či vrácených objednávek cashback nevzniká.",
    ],
    exclusions: [
      "Cashback se počítá z hodnoty zboží bez DPH a dopravy.",
      "Stornované nebo vrácené objednávky a objednávky s cizími kupóny.",
    ],
    seoTitle: "Rukahore.cz slevový kód & cashback 5 % (2026)",
    seoDescription:
      "Originální merch, CD, vinyly a streetwear na Rukahore.cz výhodněji s cashbackem 5 % zpět přes ZISKLY.cz (+50 Kč vstupní bonus za registraci).",
    faq: makeStandardCashbackFaq("Rukahore.cz", "Cashback 5 %", 30),
    promos: [],
  },
  {
    slug: "ploom",
    name: "Ploom.cz",
    categorySlug: "zvirata-a-darky",
    partnerNetwork: "dognet",
    logo: "/logos/ploom.png",
    priority: 430,
    featured: false,
    rating: 4.5,
    referralUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.ploom.cz%2Fcz",
    affiliateUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.ploom.cz%2Fcz",
    cashbackAllowed: true,
    partnerCommissionRate: "7,5 % CPS (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 3,75 %",
    bonus: "Cashback 3,75 % z nákupu (18+)",
    bonusDescription: "Zařízení na zahřívaný tabák a příslušenství Ploom.cz s cashbackem 3,75 % zpět pro dospělé (18+).",
    ctaLabel: "Přejít na Ploom.cz (18+)",
    shortDescription:
      "Oficiální e-shop Ploom.cz se zařízeními na zahřívaný tabák a příslušenstvím pro dospělé uživatele (pouze 18+).",
    description: makeCashbackDesc(
      "Ploom.cz",
      "je oficiální český obchod nabízející zařízení na zahřívaný tabák značky Ploom a související příslušenství. **Nabídka je určena výhradně osobám starším 18 let.**",
      "Cashback 3,75 %",
      30,
      "Prodej je vyhrazen pouze plnoletým zákazníkům (18+) po ověření věku."
    ),
    requirements: [
      "Nabídka je určena výhradně osobám starším 18 let.",
      "Přihlásit se do ZISKLY před proklikem na Ploom.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Cashback 3,75 % na oficiální e-shop Ploom.cz.",
      "30denní měřicí cookie okno.",
    ],
    cons: [
      "Určeno výhradně pro dospělé uživatele (18+); výrobek obsahuje nikotin.",
    ],
    exclusions: [
      "Určeno výhradně osobám starším 18 let.",
      "Cashback se počítá z čisté hodnoty schválené objednávky bez DPH a dopravy.",
    ],
    seoTitle: "Ploom.cz akce & cashback 3,75 % (18+)",
    seoDescription:
      "Oficiální e-shop Ploom.cz (18+) se zařízeními na zahřívaný tabák. Nakupujte přes ZISKLY.cz s cashbackem 3,75 % zpět (+50 Kč bonus za registraci).",
    faq: makeStandardCashbackFaq("Ploom.cz", "Cashback 3,75 %", 30),
    promos: [],
  },
  {
    slug: "lumories",
    name: "Lumories.cz",
    categorySlug: "dum-a-zahrada",
    partnerNetwork: "dognet",
    logo: "/logos/lumories.png",
    priority: 520,
    featured: false,
    rating: 4.7,
    referralUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.lumories.cz%2F",
    affiliateUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.lumories.cz%2F",
    cashbackAllowed: true,
    partnerCommissionRate: "8 % CPS / 5 % s kupónem (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback až 4 %",
    cashbackTiers: [
      { label: "Běžná objednávka (bez kupónu)", rate: "4 %", note: "Z provize 8 % CPS" },
      { label: "Objednávka s využitím slevového kódu", rate: "2,5 %", note: "Z provize 5 % CPS" },
    ],
    bonus: "Cashback až 4 % + kód DARECEK (-13 %)",
    bonusDescription: "Svítidla a lampy na Lumories.cz (dříve Světla24) s cashbackem až 4 % a dopravou zdarma nad 699 Kč.",
    promoCode: "DARECEK",
    promoCodeNote: "Až 13 % extra sleva od 3 890 Kč (10 % od 2 590 Kč) do 27. 12. 2026.",
    ctaLabel: "Přejít na Lumories.cz",
    shortDescription:
      "Jeden z největších evropských e-shopů se svítidly, lustry, venkovními lampami a chytrým osvětlením (dříve Světla24.cz).",
    description: makeCashbackDesc(
      "Lumories.cz",
      "(dříve Světla24.cz) patří mezi největší evropské obchody s lampami, lustry, LED osvětlením i designovými svítidly pro interiér a zahradu. Navíc nabízí dopravu zdarma po ČR už od 699 Kč.",
      "Cashback až 4 %",
      30,
      "U běžné objednávky získáte 4 % cashback, při použití slevového kódu 2,5 % cashback."
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Lumories.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Cashback 4 % (nebo 2,5 % i se slevovým kódem) + doprava zdarma nad 699 Kč.",
      "Aktivní slevový kód DARECEK až -13 % a výprodeje až -65 %.",
    ],
    cons: [
      "Při použití slevového kódu se cashback snižuje ze 4 % na 2,5 %.",
    ],
    exclusions: [
      "Schvalovací doba inzerenta může být až 75 dní.",
      "Cashback se počítá z hodnoty zboží bez DPH a dopravy.",
    ],
    seoTitle: "Lumories.cz slevový kód & cashback až 4 % (2026)",
    seoDescription:
      "Designová svítidla a lampy Lumories.cz (dříve Světla24) s cashbackem až 4 %, kódem DARECEK (-13 %) a dopravou zdarma nad 699 Kč přes ZISKLY.cz.",
    faq: makeStandardCashbackFaq("Lumories.cz", "Cashback až 4 %", 30),
    promos: [
      {
        trackingSlug: "dognet-lumories-darecek",
        title: "Vánoční extra sleva až 13 % téměř na vše",
        description:
          "S kupónem ušetříte navíc 13 % při objednávce od 3 890 Kč a 10 % od 2 590 Kč (platí do 27. 12. 2026).",
        badge: "Sleva až 13 %",
        code: "DARECEK",
        validUntil: "2026-12-27T23:59:59.000Z",
        affiliateUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.lumories.cz%2Fc%2Fslevy",
        order: 1,
      },
      {
        trackingSlug: "dognet-lumories-vyprodej-65",
        title: "Slevy až do 65 % na všechny kategorie",
        description: "Vánoční výprodej osvětlení, lustrů a lamp napříč kategoriemi až do 27. 12. 2026.",
        badge: "Sleva až 65 %",
        code: null,
        validUntil: "2026-12-27T23:59:59.000Z",
        affiliateUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.lumories.cz%2Fc%2Fslevy",
        order: 2,
      },
      {
        trackingSlug: "dognet-lumories-doprava-zdarma",
        title: "Doprava zdarma po ČR při objednávce nad 699 Kč",
        description: "Automatická doprava zdarma na území České republiky při nákupu od 699 Kč.",
        badge: "Doprava zdarma",
        code: null,
        validUntil: null,
        affiliateUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.lumories.cz%2F",
        order: 3,
      },
      {
        trackingSlug: "dognet-lumories-newsletter-13",
        title: "13% sleva za přihlášení k newsletteru",
        description: "Přihlaste se k odběru novinek na Lumories.cz a získejte poukaz na 13% slevu od 2 590 Kč.",
        badge: "Newsletter -13 %",
        code: null,
        validUntil: null,
        affiliateUrl: "https://go.dognet.com/?chid=TW4hNos8&url=https%3A%2F%2Fwww.lumories.cz%2F",
        order: 4,
      },
    ],
  },

  // =========================================================================
  // 3) CJ.com (13 nově schválených inzerentů)
  // =========================================================================
  {
    slug: "aukro",
    name: "Aukro.cz",
    categorySlug: "zvirata-a-darky",
    partnerNetwork: "cj",
    logo: "/logos/aukro.png",
    priority: 626,
    featured: true,
    rating: 4.7,
    referralUrl: "https://www.tkqlhce.com/click-101942549-13276590-1746477299000",
    affiliateUrl: "https://www.tkqlhce.com/click-101942549-13276590-1746477299000",
    cashbackAllowed: true,
    partnerCommissionRate: "0,1–8,5 % CPS dle kategorie a typu (7 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback až 4,25 %",
    cashbackTiers: [
      { label: "Vybrané Kup teď kategorie (nový zákazník)", rate: "až 4,25 %", note: "Z provize až 8,5 % CPS" },
      { label: "Standardní nákupy a aukce", rate: "0,05–3,5 %", note: "Dle kategorie a stavu zákazníka" },
    ],
    bonus: "Cashback až 4,25 % + Outlet -30 %",
    bonusDescription: "Největší český aukční a nákupní portál Aukro.cz s cashbackem až 4,25 % na nákupy Kup teď i aukce.",
    ctaLabel: "Přejít na Aukro.cz",
    shortDescription:
      "Největší české online aukční tržiště — nové i použité zboží, sběratelství, elektronika, dům i Outlet se slevami přes 30 %.",
    description: makeCashbackDesc(
      "Aukro.cz",
      "je největší české online tržiště a aukční portál, kde denně najdete miliony nabídek Kup teď i aukcí — od elektroniky a módy přes sběratelské předměty až po Aukro Outlet se slevami přes 30 %.",
      "Cashback až 4,25 %",
      7,
      "Sazba cashbacku se liší podle kategorie zboží, toho zda jde o aukci nebo Kup teď a zda jste nový či stávající zákazník."
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Aukro.cz.",
      "Povolit cookies (kratší okno 7 dní) a vypnout AdBlock.",
      "Nákup dokončit online přes košík nebo příhoz v jedné relaci.",
    ],
    pros: [
      "Obrovský výběr zboží i sběratelských rarit + Garance vrácení peněz.",
      "Cashback až 4,25 % a pravidelné Cenové hity až -80 %.",
    ],
    cons: [
      "Kratší 7denní cookie okno a výrazně odlišné sazby podle kategorie zboží.",
    ],
    exclusions: [
      "U některých kategorií může být provize výrazně nižší (0,1–0,75 %) nebo 0 %.",
      "Krátké měřicí okno 7 dní.",
    ],
    seoTitle: "Aukro.cz slevy, Outlet & cashback až 4,25 % (2026)",
    seoDescription:
      "Nakupujte na Aukro.cz přes ZISKLY.cz a získejte cashback až 4,25 %, Aukro Outlet se slevami 30 %+ a Cenové hity až -80 % (+50 Kč bonus).",
    faq: makeStandardCashbackFaq("Aukro.cz", "Cashback až 4,25 %", 7),
    promos: [
      {
        trackingSlug: "cj-aukro-outlet-30",
        title: "Aukro.cz Outlet – slevy více než 30 %",
        description:
          "Výhodné Kup teď nabídky nových produktů s úsporou alespoň 30 % oproti běžné ceně prodejce.",
        badge: "Outlet -30 %+",
        code: null,
        validUntil: "2027-12-31T22:59:00.000Z",
        affiliateUrl: "https://www.kqzyfj.com/click-101942549-17155514-1793656994000",
        order: 1,
      },
      {
        trackingSlug: "cj-aukro-cenove-hity-80",
        title: "Cenové hity: slevy až 80 % na Kup teď nabídky",
        description: "Aktuálně nejvýhodnější zlevněné položky v režimu okamžitého nákupu Kup teď.",
        badge: "Sleva až 80 %",
        code: null,
        validUntil: "2026-12-31T22:59:00.000Z",
        affiliateUrl: "https://www.dpbolvw.net/click-101942549-17131240-1767122267000",
        order: 2,
      },
    ],
  },
  {
    slug: "sportisimo",
    name: "Sportisimo.cz",
    categorySlug: "nakupy-a-volny-cas",
    partnerNetwork: "cj",
    logo: "/logos/sportisimo.png",
    priority: 622,
    featured: true,
    rating: 4.8,
    referralUrl: "https://www.tkqlhce.com/click-101942549-13592781-1770418717000",
    affiliateUrl: "https://www.tkqlhce.com/click-101942549-13592781-1770418717000",
    cashbackAllowed: true,
    partnerCommissionRate: "2–7 % CZ nový / až 5 % stávající (7 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback až 3,5 %",
    cashbackTiers: [
      { label: "Vybrané kategorie (nový zákazník)", rate: "až 3,5 %", note: "Z provize až 7 % CPS" },
      { label: "Standardní nákupy / stávající zákazník", rate: "1–2,5 %", note: "Dle sortimentu a statusu zákazníka" },
    ],
    bonus: "Cashback až 3,5 % ze sportovního nákupu",
    bonusDescription: "Největší český prodejce sportovní obuvi, oblečení a vybavení s cashbackem až 3,5 % přes ZISKLY.",
    ctaLabel: "Přejít na Sportisimo.cz",
    shortDescription:
      "Největší český sportovní e-shop a síť prodejen — běh, fitness, lyže, outdoor, dětská i značková sportovní obuv.",
    description: makeCashbackDesc(
      "Sportisimo.cz",
      "je jedním z největších sportovních řetězců v Česku s obrovským výběrem obuvi, oblečení a vybavení značek Nike, adidas, Puma, Under Armour, Columbia, Salomon či vlastní řady Klimatex a Loap.",
      "Cashback až 3,5 %",
      7
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Sportisimo.cz.",
      "Povolit cookies (kratší okno 7 dní) a vypnout AdBlock.",
      "Dokončit objednávku online (případný výdej na prodejně v pořádku).",
    ],
    pros: [
      "Největší český sportovní sortiment + výdej na více než 100 prodejnách.",
      "Cashback až 3,5 % pro nové zákazníky i odměna pro stávající.",
    ],
    cons: [
      "Kratší 7denní cookie okno; u vybraných položek či kódů může být provize 0 %.",
    ],
    exclusions: [
      "Sazba cashbacku se liší podle kategorie zboží a toho, zda jde o nového či stávajícího zákazníka.",
      "Nákup dárkových poukazů a vybraných produktů s 0% provizí.",
    ],
    seoTitle: "Sportisimo.cz slevový kód & cashback až 3,5 % (2026)",
    seoDescription:
      "Sportovní obuv, oblečení a vybavení na Sportisimo.cz s cashbackem až 3,5 % zpět přes ZISKLY.cz (+50 Kč bonus za registraci zdarma).",
    faq: makeStandardCashbackFaq("Sportisimo.cz", "Cashback až 3,5 %", 7),
    promos: [],
  },
  {
    slug: "dedoles",
    name: "Dedoles.cz",
    categorySlug: "moda-a-doplnky",
    partnerNetwork: "cj",
    logo: "/logos/dedoles.svg",
    priority: 590,
    featured: true,
    rating: 4.7,
    referralUrl: "https://www.tkqlhce.com/click-101942549-15911216-1794259409000",
    affiliateUrl: "https://www.tkqlhce.com/click-101942549-15911216-1794259409000",
    cashbackAllowed: true,
    partnerCommissionRate: "CZ 8 % CPS (3 dny cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 4 %",
    bonus: "Cashback 4 % z nákupu",
    bonusDescription: "Veselé ponožky, spodní prádlo, pyžama i dárkové boxy na Dedoles.cz s cashbackem 4 % zpět.",
    ctaLabel: "Přejít na Dedoles.cz",
    shortDescription:
      "Oblíbený e-shop s originálními veselými ponožkami, spodním prádlem, pantoflemi, pyžamy a dárkovým balením.",
    description: makeCashbackDesc(
      "Dedoles.cz",
      "proslul veselými barevnými ponožkami, spodním prádlem, pyžamy, plavkami a dárkovými sadami pro celou rodinu. Pravidelně nabízí i výhodné výprodeje a sety.",
      "Cashback 4 %",
      3,
      "Měřicí cookie okno je krátké (3 dny) — doporučujeme dokončit nákup co nejdříve po prokliku."
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Dedoles.cz.",
      "Nakoupit do 3 dnů od prokliku se zapnutými cookies.",
    ],
    pros: [
      "Skvělý cashback 4 % na dárky, ponožky i spodní prádlo.",
      "Široká nabídka výhodných sad a sezónních kolekcí.",
    ],
    cons: [
      "Velmi krátké měřicí cookie okno (pouze 3 dny).",
    ],
    exclusions: [
      "Objednávka musí být dokončena do 3 dnů od prokliku ze ZISKLY.cz.",
      "Vybrané položky nebo dárkové karty mohou mít 0% provizi.",
    ],
    seoTitle: "Dedoles.cz slevový kód & cashback 4 % (2026)",
    seoDescription:
      "Veselé ponožky, spodní prádlo a dárky na Dedoles.cz s cashbackem 4 % zpět přes ZISKLY.cz (+50 Kč bonus za registraci zdarma).",
    faq: makeStandardCashbackFaq("Dedoles.cz", "Cashback 4 %", 3),
    promos: [],
  },
  {
    slug: "4camping",
    name: "4camping.cz",
    categorySlug: "nakupy-a-volny-cas",
    partnerNetwork: "cj",
    logo: "/logos/4camping.png",
    priority: 585,
    featured: true,
    rating: 4.8,
    referralUrl: "https://www.kqzyfj.com/click-101942549-12684495-1708047846000",
    affiliateUrl: "https://www.kqzyfj.com/click-101942549-12684495-1708047846000",
    cashbackAllowed: true,
    partnerCommissionRate: "3–5 % CPS (7 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback až 2,5 %",
    bonus: "Cashback až 2,5 % na outdoor",
    bonusDescription: "Outdoorové oblečení, stany, batohy a turistická obuv na 4camping.cz s cashbackem až 2,5 % zpět.",
    ctaLabel: "Přejít na 4camping.cz",
    shortDescription:
      "Přední český specialista na outdoor, turistiku a kempování — stany, spacáky, batohy, pohorky i funkční oblečení.",
    description: makeCashbackDesc(
      "4camping.cz",
      "je jedním z největších českých e-shopů pro milovníky přírody, kempování a turistiky. Nabízí stany, spacáky, karimatky, batohy, trekovou obuv i funkční oblečení světových značek.",
      "Cashback až 2,5 %",
      7
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na 4camping.cz.",
      "Povolit cookies (7 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Prověřený outdoor specialista s výbornými recenzemi a prodejnami po ČR.",
      "Cashback 1,5–2,5 % zpět na stany, batohy i zimní výbavu.",
    ],
    cons: [
      "Kratší 7denní měřicí cookie okno.",
    ],
    exclusions: [
      "Cashback se liší podle kategorie (1,5 % až 2,5 %) a počítá se z ceny bez DPH a dopravy.",
    ],
    seoTitle: "4camping.cz slevový kód & cashback až 2,5 % (2026)",
    seoDescription:
      "Outdoorové vybavení, stany, spacáky a turistická obuv na 4camping.cz s cashbackem až 2,5 % zpět přes ZISKLY.cz (+50 Kč vstupní bonus).",
    faq: makeStandardCashbackFaq("4camping.cz", "Cashback až 2,5 %", 7),
    promos: [],
  },
  {
    slug: "steelseries",
    name: "SteelSeries",
    categorySlug: "elektro",
    partnerNetwork: "cj",
    logo: "/logos/steelseries.png",
    priority: 545,
    featured: true,
    rating: 4.8,
    referralUrl: "https://www.jdoqocy.com/click-101942549-17051823",
    affiliateUrl: "https://www.jdoqocy.com/click-101942549-17051823",
    cashbackAllowed: true,
    partnerCommissionRate: "4–10 % CPS dle položky (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback až 5 %",
    bonus: "Cashback až 5 % na herní periferie",
    bonusDescription: "Oficiální obchod SteelSeries — sluchátka Arctis, myši, klávesnice a podložky s cashbackem až 5 %.",
    ctaLabel: "Přejít na SteelSeries",
    shortDescription:
      "Oficiální e-shop světové herní značky SteelSeries — legendární headsety Arctis, herní myši, mechanické klávesnice a příslušenství.",
    description: makeCashbackDesc(
      "SteelSeries",
      "je oficiální obchod jedné z nejrespektovanějších značek herních periferií na světě. Nabízí špičková bezdrátová sluchátka Arctis Nova, lehké herní myši, klávesnice Apex i příslušenství.",
      "Cashback až 5 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na SteelSeries.com.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Cashback 2 % (vybrané novinky a akce až 5 %) přímo z oficiálního obchodu.",
      "30denní měřicí cookie okno a přímá záruka výrobce.",
    ],
    cons: [
      "Ceny jsou v EUR; vybrané limitované edice mohou mít 0% provizi.",
    ],
    exclusions: [
      "Vybrané produkty ze speciálních seznamů mohou mít sazbu 0 %.",
      "Doprava a daně se do základu cashbacku nezapočítávají.",
    ],
    seoTitle: "SteelSeries promo kód & cashback až 5 % (2026)",
    seoDescription:
      "Oficiální obchod SteelSeries s herními sluchátky Arctis, klávesnicemi a myšmi. Získejte cashback až 5 % zpět přes ZISKLY.cz (+50 Kč bonus).",
    faq: makeStandardCashbackFaq("SteelSeries", "Cashback až 5 %", 30),
    promos: [],
  },
  {
    slug: "libristo",
    name: "Libristo.cz",
    categorySlug: "zvirata-a-darky",
    partnerNetwork: "cj",
    logo: "/logos/libristo.png",
    priority: 535,
    featured: false,
    rating: 4.7,
    referralUrl: "https://www.kqzyfj.com/click-101942549-17109205-1750428009000",
    affiliateUrl: "https://www.kqzyfj.com/click-101942549-17109205-1750428009000",
    cashbackAllowed: true,
    partnerCommissionRate: "8 % CPS (7 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 4 %",
    bonus: "Cashback 4 % na knihy",
    bonusDescription: "Miliony zahraničních i českých knih, mangy a učebnic na Libristo.cz s cashbackem 4 % zpět.",
    ctaLabel: "Přejít na Libristo.cz",
    shortDescription:
      "Obrovské internetové knihkupectví s miliony anglických, německých, českých i dalších cizojazyčných knih a mangy.",
    description: makeCashbackDesc(
      "Libristo.cz",
      "(provozovatel známého e-shopu Nejlevnější-knihy.cz) nabízí miliony titulů v češtině, angličtině, němčině i dalších jazycích — od beletrie a odborné literatury po mangu a dětské knihy.",
      "Cashback 4 %",
      7
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Libristo.cz.",
      "Povolit cookies (7 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Skvělý cashback 4 % na největší výběr cizojazyčných knih v ČR.",
      "Spolehlivý český zákaznický servis i síť výdejních míst.",
    ],
    cons: [
      "Kratší 7denní měřicí cookie okno.",
    ],
    exclusions: [
      "Vybrané akce nebo objednávky se zakázanými kupóny mohou mít 0% provizi.",
    ],
    seoTitle: "Libristo.cz slevový kód & cashback 4 % (2026)",
    seoDescription:
      "Miliony cizojazyčných i českých knih a mangy na Libristo.cz s cashbackem 4 % zpět přes ZISKLY.cz (+50 Kč vstupní bonus za registraci).",
    faq: makeStandardCashbackFaq("Libristo.cz", "Cashback 4 %", 7),
    promos: [],
  },
  {
    slug: "sanitino",
    name: "Sanitino.cz",
    categorySlug: "dum-a-zahrada",
    partnerNetwork: "cj",
    logo: "/logos/sanitino.png",
    priority: 530,
    featured: false,
    rating: 4.8,
    referralUrl: "https://www.tkqlhce.com/click-101942549-17007319-1738188841000",
    affiliateUrl: "https://www.tkqlhce.com/click-101942549-17007319-1738188841000",
    cashbackAllowed: true,
    partnerCommissionRate: "4 % CPS (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 2 %",
    bonus: "Cashback 2 % na koupelny a kuchyně",
    bonusDescription: "Vodovodní baterie, vany, sprchy, dřezy a sanitární keramika na Sanitino.cz s cashbackem 2 % zpět.",
    ctaLabel: "Přejít na Sanitino.cz",
    shortDescription:
      "Specializovaný e-shop s vybavením koupelen a kuchyní — Grohe, Hansgrohe, Geberit, Blanco i designová keramika.",
    description: makeCashbackDesc(
      "Sanitino.cz",
      "je jedním z největších českých specialistů na sanitární techniku, koupelnový nábytek, vodovodní baterie, vany, sprchové kouty a kuchyňské dřezy předních značek (Grohe, Hansgrohe, Geberit, Ravak aj.).",
      "Cashback 2 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Sanitino.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "U větších rekonstrukcí koupelny ušetří 2 % cashback stovky až tisíce korun.",
      "30denní měřicí cookie okno.",
    ],
    cons: [
      "Vybrané akční položky či vrácené zboží nemají nárok na cashback.",
    ],
    exclusions: [
      "Cashback se počítá z čisté hodnoty zboží bez DPH a dopravy.",
      "Stornované, vrácené nebo velkoobchodní objednávky.",
    ],
    seoTitle: "Sanitino.cz slevový kód & cashback 2 % (2026)",
    seoDescription:
      "Vybavení koupelen a kuchyní Grohe, Hansgrohe a Geberit na Sanitino.cz s cashbackem 2 % zpět přes ZISKLY.cz (+50 Kč bonus za registraci).",
    faq: makeStandardCashbackFaq("Sanitino.cz", "Cashback 2 %", 30),
    promos: [],
  },
  {
    slug: "spa",
    name: "Spa.cz",
    categorySlug: "nakupy-a-volny-cas",
    partnerNetwork: "cj",
    logo: "/logos/spa.png",
    priority: 525,
    featured: false,
    rating: 4.8,
    referralUrl: "https://www.dpbolvw.net/click-101942549-14446400-1732816773000",
    affiliateUrl: "https://www.dpbolvw.net/click-101942549-14446400-1732816773000",
    cashbackAllowed: true,
    partnerCommissionRate: "4 % CPS (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 2 %",
    bonus: "Cashback 2 % na wellness a lázně",
    bonusDescription: "Wellness pobyty, lázeňské dovolené a dárkové poukazy na Spa.cz s cashbackem 2 % zpět.",
    ctaLabel: "Přejít na Spa.cz",
    shortDescription:
      "Největší český portál pro wellness pobyty, léčebné lázně a relaxační víkendy v ČR, na Slovensku i v zahraničí.",
    description: makeCashbackDesc(
      "Spa.cz",
      "nabízí stovky prověřených wellness a lázeňských pobytů v Karlových Varech, Mariánských Lázních, Luhačovicích i termálních lázních na Slovensku a v Maďarsku.",
      "Cashback 2 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Spa.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Cashback 2 % z celkové ceny wellness či lázeňského pobytu.",
      "Možnost platby přes FKSP i nákup dárkových poukazů.",
    ],
    cons: [
      "Odměna se připisuje až po realizaci/uhrazení pobytu bez storna.",
    ],
    exclusions: [
      "Stornované rezervace a nezaplacené pobyty nemají nárok na cashback.",
    ],
    seoTitle: "Spa.cz slevy, pobyty & cashback 2 % (2026)",
    seoDescription:
      "Wellness a lázeňské pobyty v ČR i zahraničí na Spa.cz. Rezervujte přes ZISKLY.cz a získejte cashback 2 % zpět (+50 Kč bonus za registraci).",
    faq: makeStandardCashbackFaq("Spa.cz", "Cashback 2 %", 30),
    promos: [],
  },
  {
    slug: "grilykrby",
    name: "GrilyKrby.cz",
    categorySlug: "dum-a-zahrada",
    partnerNetwork: "cj",
    logo: "/logos/grilykrby.png",
    priority: 515,
    featured: false,
    rating: 4.8,
    referralUrl: "https://www.jdoqocy.com/click-101942549-12522011-1770330605000",
    affiliateUrl: "https://www.jdoqocy.com/click-101942549-12522011-1770330605000",
    cashbackAllowed: true,
    partnerCommissionRate: "6 % CPS (45 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 3 %",
    bonus: "Cashback 3 % + slevy až 41 %",
    bonusDescription: "Zahradní grily Weber, Traeger, Napoleon i krby a udírny na GrilyKrby.cz s cashbackem 3 %.",
    ctaLabel: "Přejít na GrilyKrby.cz",
    shortDescription:
      "Český specialista na grily Weber, Traeger, Napoleon, udírny, zahradní krby, ohniště a grilovací příslušenství.",
    description: makeCashbackDesc(
      "GrilyKrby.cz",
      "je přední český specialista na plynové, peletové i uhlové grily (Weber, Traeger, Napoleon, Big Green Egg), udírny, krby a příslušenství s odborným poradenstvím.",
      "Cashback 3 %",
      45
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na GrilyKrby.cz.",
      "Povolit cookies (dlouhé okno 45 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Štědrý cashback 3 % z vysokých objednávek grilů i 45denní cookie okno.",
      "Aktuální slevy na peletové grily Traeger až -41 %.",
    ],
    cons: [
      "Cashback se počítá z hodnoty objednávky bez DPH a dopravy.",
    ],
    exclusions: [
      "Stornované nebo neuhrazené objednávky a B2B velkoobchod.",
    ],
    seoTitle: "GrilyKrby.cz slevy až 41 % & cashback 3 % (2026)",
    seoDescription:
      "Zahradní grily Weber, Traeger, Napoleon a krby na GrilyKrby.cz s cashbackem 3 % zpět a akcemi až -41 % přes ZISKLY.cz (+50 Kč bonus).",
    faq: makeStandardCashbackFaq("GrilyKrby.cz", "Cashback 3 %", 45),
    promos: [
      {
        trackingSlug: "cj-grilykrby-traeger-650",
        title: "Peletový gril Traeger Ironwood 650 – sleva 41 %",
        description: "Výprodej peletového grilu Traeger IRONWOOD 650 se slevou 41 % do vyprodání zásob.",
        badge: "Sleva 41 %",
        code: null,
        validUntil: "2026-12-31T22:59:00.000Z",
        affiliateUrl: "https://www.dpbolvw.net/click-101942549-17273307-1775658600000",
        order: 1,
      },
      {
        trackingSlug: "cj-grilykrby-traeger-885",
        title: "Peletový gril Traeger Ironwood 885 – sleva 39 %",
        description: "Peletový gril Traeger IRONWOOD 885 ve speciální akci do vyprodání zásob.",
        badge: "Sleva 39 %",
        code: null,
        validUntil: "2026-12-31T22:59:00.000Z",
        affiliateUrl: "https://www.dpbolvw.net/click-101942549-17273308-1775658600000",
        order: 2,
      },
      {
        trackingSlug: "cj-grilykrby-grily-akce-41",
        title: "Grily v akci se slevou až 41 %",
        description: "Kompletní slevová kategorie zlevněných grilů na GrilyKrby.cz až do výše 41 %.",
        badge: "Sleva až 41 %",
        code: null,
        validUntil: "2026-12-31T22:59:00.000Z",
        affiliateUrl: "https://www.tkqlhce.com/click-101942549-17282026-1781028666000",
        order: 3,
      },
    ],
  },
  {
    slug: "ezidle",
    name: "eZidle.cz",
    categorySlug: "dum-a-zahrada",
    partnerNetwork: "cj",
    logo: "/logos/ezidle.svg",
    priority: 510,
    featured: false,
    rating: 4.7,
    referralUrl: "https://www.jdoqocy.com/click-101942549-14338793-1708048341000",
    affiliateUrl: "https://www.jdoqocy.com/click-101942549-14338793-1708048341000",
    cashbackAllowed: true,
    partnerCommissionRate: "8 % CPS (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 4 %",
    bonus: "Cashback 4 % na židle a nábytek",
    bonusDescription: "Ergonomické kancelářské, herní i jídelní židle a křesla na eZidle.cz s cashbackem 4 % zpět.",
    ctaLabel: "Přejít na eZidle.cz",
    shortDescription:
      "Specialista na ergonomické kancelářské židle, herní křesla, jídelní židle, barové stoličky a polohovací stoly.",
    description: makeCashbackDesc(
      "eZidle.cz",
      "se specializuje na kvalitní ergonomické kancelářské židle, herní křesla, jídelní židle, stoly a doplňky do domácí pracovny i kanceláře s častým výprodejem skladových kusů.",
      "Cashback 4 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na eZidle.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Vysoký cashback 4 % z dražšího nákupu ergonomické židle či křesla.",
      "30denní měřicí cookie okno.",
    ],
    cons: [
      "Cashback se počítá z čisté hodnoty zboží bez DPH a dopravy.",
    ],
    exclusions: [
      "Stornované nebo vrácené objednávky.",
    ],
    seoTitle: "eZidle.cz slevový kód & cashback 4 % (2026)",
    seoDescription:
      "Ergonomické kancelářské židle, jídelní židle a křesla na eZidle.cz s cashbackem 4 % zpět přes ZISKLY.cz (+50 Kč bonus za registraci).",
    faq: makeStandardCashbackFaq("eZidle.cz", "Cashback 4 %", 30),
    promos: [],
  },
  {
    slug: "musclesupplements",
    name: "Musclesupplements.eu",
    categorySlug: "krasa-a-zdravi",
    partnerNetwork: "cj",
    logo: "/logos/musclesupplements.png",
    priority: 440,
    featured: false,
    rating: 4.6,
    referralUrl: "https://www.jdoqocy.com/click-101942549-17205261",
    affiliateUrl: "https://www.jdoqocy.com/click-101942549-17205261",
    cashbackAllowed: true,
    partnerCommissionRate: "12 % CPS (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 6 %",
    bonus: "Cashback 6 % + kód Muscle5 (-5 %)",
    bonusDescription: "Sportovní výživa a doplňky stravy na Musclesupplements.eu s cashbackem 6 % a slevovým kódem -5 %.",
    promoCode: "Muscle5",
    promoCodeNote: "5% sleva na objednávku (platí do 31. 12. 2027).",
    ctaLabel: "Přejít na Musclesupplements.eu",
    shortDescription:
      "Evropský e-shop se sportovní výživou, proteiny, vitamíny a doplňky stravy s doručením do ČR.",
    description: makeCashbackDesc(
      "Musclesupplements.eu",
      "nabízí široký sortiment sportovní výživy, proteinů, aminokyselin, kreatinu i každodenních vitamínů s doručením po celé Evropě včetně Česka.",
      "Cashback 6 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Musclesupplements.eu.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Vysoký cashback 6 % zpět + ověřený slevový kód Muscle5 (-5 %).",
      "30denní měřicí cookie okno.",
    ],
    cons: [
      "Zahraniční e-shop (zkontrolujte ceny dopravy do ČR před odesláním).",
    ],
    exclusions: [
      "Cashback se počítá z hodnoty zboží bez DPH a dopravy.",
    ],
    seoTitle: "Musclesupplements.eu kód & cashback 6 % (2026)",
    seoDescription:
      "Sportovní výživa a doplňky stravy na Musclesupplements.eu s cashbackem 6 % a slevovým kódem Muscle5 (-5 %) přes ZISKLY.cz.",
    faq: makeStandardCashbackFaq("Musclesupplements.eu", "Cashback 6 %", 30),
    promos: [
      {
        trackingSlug: "cj-musclesupplements-muscle5",
        title: "5% sleva na objednávku s kódem",
        description: "Ověřený slevový kód na 5 % slevu na sportovní výživu na Musclesupplements.eu.",
        badge: "Sleva 5 %",
        code: "Muscle5",
        validUntil: "2027-12-31T22:59:00.000Z",
        affiliateUrl: "https://www.jdoqocy.com/click-101942549-17245618-1795539461000",
        order: 1,
      },
    ],
  },
  {
    slug: "ecosupplements",
    name: "Ecosupplements.cz",
    categorySlug: "krasa-a-zdravi",
    partnerNetwork: "cj",
    logo: "/logos/ecosupplements.png",
    priority: 445,
    featured: false,
    rating: 4.6,
    referralUrl: "https://www.kqzyfj.com/click-101942549-17173839-1760729439000",
    affiliateUrl: "https://www.kqzyfj.com/click-101942549-17173839-1760729439000",
    cashbackAllowed: true,
    partnerCommissionRate: "8 % CPS (30 dní cookie)",
    cashbackSharePct: 50,
    userCashbackLabel: "Cashback 4 %",
    bonus: "Cashback 4 % + kód AFFIL5 (-5 %)",
    bonusDescription: "Přírodní doplňky stravy, vitamíny a bylinné extrakty na Ecosupplements.cz s cashbackem 4 % a kódem -5 %.",
    promoCode: "AFFIL5",
    promoCodeNote: "5% sleva na vše včetně zlevněných produktů (do 31. 12. 2026).",
    ctaLabel: "Přejít na Ecosupplements.cz",
    shortDescription:
      "E-shop s přírodními doplňky stravy, adaptogeny, houbami, vitamíny a minerály s českou verzí i doručením po ČR.",
    description: makeCashbackDesc(
      "Ecosupplements.cz",
      "nabízí přírodní doplňky stravy, vitamíny, minerály a funkční extrakty v české mutaci e-shopu se slevovým kódem na celý sortiment.",
      "Cashback 4 %",
      30
    ),
    requirements: [
      "Přihlásit se do ZISKLY před proklikem na Ecosupplements.cz.",
      "Povolit cookies (30 dní) a vypnout AdBlock.",
    ],
    pros: [
      "Cashback 4 % + ověřený slevový kód AFFIL5 na 5 % i na zlevněné zboží.",
      "30denní měřicí cookie okno.",
    ],
    cons: [
      "Cashback se počítá z čisté hodnoty zboží bez DPH a dopravy.",
    ],
    exclusions: [
      "Stornované a vrácené objednávky.",
    ],
    seoTitle: "Ecosupplements.cz kód & cashback 4 % (2026)",
    seoDescription:
      "Přírodní doplňky stravy a vitamíny na Ecosupplements.cz s cashbackem 4 % a kódem AFFIL5 (-5 % na vše) přes ZISKLY.cz.",
    faq: makeStandardCashbackFaq("Ecosupplements.cz", "Cashback 4 %", 30),
    promos: [
      {
        trackingSlug: "cj-ecosupplements-affil5",
        title: "5% sleva na vše včetně zlevněných produktů",
        description: "Slevový kód platný na celý sortiment české mutace Ecosupplements.cz do 31. 12. 2026.",
        badge: "Sleva 5 %",
        code: "AFFIL5",
        validUntil: "2026-12-31T22:59:00.000Z",
        affiliateUrl: "https://www.anrdoezrs.net/click-101942549-17182892-1770956078000",
        order: 1,
      },
    ],
  },
  {
    slug: "novakid",
    name: "Novakid",
    categorySlug: "pojisteni-a-sluzby",
    partnerNetwork: "cj",
    logo: "/logos/novakid.png",
    priority: 455,
    featured: false,
    rating: 4.7,
    referralUrl: "https://www.jdoqocy.com/click-101942549-14469440-1756488772000",
    affiliateUrl: "https://www.jdoqocy.com/click-101942549-14469440-1756488772000",
    cashbackAllowed: false,
    partnerCommissionRate: "Fixní CPA 32–80 USD dle regionu (bez CZ cashbacku)",
    cashbackSharePct: 0,
    userCashbackLabel: null,
    bonus: "Zkušební lekce angličtiny pro děti online",
    bonusDescription: "Online škola angličtiny pro děti 4–12 let s rodilými mluvčími a interaktivními hrami.",
    ctaLabel: "Vyzkoušet Novakid",
    shortDescription:
      "Mezinárodní online škola angličtiny pro děti od 4 do 12 let s rodilými mluvčími, individuálními lekcemi a hrami.",
    description:
      "**Novakid** je mezinárodní online škola angličtiny navržená speciálně pro děti ve věku 4 až 12 let. Výuka probíhá 1 na 1 s certifikovanými učiteli formou krátkých 25minutových interaktivních lekcí.\n\n*Upozornění:* Partnerská provize je nastavena jako regionálně proměnlivá fixní CPA odměna v cizí měně, proto u této nabídky neposkytujeme přímý cashback do peněženky.",
    requirements: [
      "Vhodné pro děti ve věku 4 až 12 let.",
      "Cashback není u této nabídky aktivován (přímá registrace ke zkušební lekci).",
    ],
    pros: [
      "Individuální online lekce s certifikovanými lektory z pohodlí domova.",
      "Hravá forma výuky přizpůsobená věku i úrovni dítěte.",
    ],
    cons: [
      "Bez přímého cashbacku do ZISKLY peněženky.",
    ],
    exclusions: [
      "Nabídka není zapojena do cashback programu ZISKLY.cz.",
    ],
    seoTitle: "Novakid recenze & zkušební lekce angličtiny (2026)",
    seoDescription:
      "Online škola angličtiny Novakid pro děti 4–12 let s rodilými mluvčími. Přehled výuky, výhod a přímý vstup na zkušební lekci přes ZISKLY.cz.",
    faq: [
      {
        question: "Pro jaký věk je Novakid určený?",
        answer: "Lekce jsou připraveny pro děti od 4 do 12 let v několika úrovních podle dosavadních znalostí.",
      },
    ],
    promos: [],
  },
];

async function main() {
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  const catMap = new Map(categories.map((c) => [c.slug, c.id]));

  let created = 0;
  let updated = 0;
  let promosUpserted = 0;

  for (const o of OFFERS) {
    const categoryId = catMap.get(o.categorySlug);
    if (!categoryId) {
      throw new Error(`Neznámá kategorie "${o.categorySlug}" pro ${o.slug}`);
    }

    const existing = await prisma.offer.findUnique({ where: { slug: o.slug }, select: { id: true } });

    const payload = {
      name: o.name,
      categoryId,
      shortDescription: o.shortDescription,
      description: o.description,
      logo: o.logo,
      bonus: o.bonus,
      bonusDescription: o.bonusDescription,
      requirements: o.requirements,
      pros: o.pros,
      cons: o.cons,
      exclusions: o.exclusions,
      referralUrl: o.referralUrl,
      affiliateUrl: o.affiliateUrl,
      trackingSlug: o.slug,
      rating: o.rating,
      priority: o.priority,
      featured: o.featured,
      active: true,
      verified: true,
      lastVerifiedAt: VERIFIED_AT,
      seoTitle: o.seoTitle,
      seoDescription: o.seoDescription,
      partnerNetwork: o.partnerNetwork,
      ehubCampaignId: o.ehubCampaignId ?? null,
      cashbackAllowed: o.cashbackAllowed,
      partnerCommissionRate: o.partnerCommissionRate,
      cashbackSharePct: o.cashbackSharePct,
      userCashbackLabel: o.userCashbackLabel,
      cashbackTiers: o.cashbackTiers ? o.cashbackTiers : Prisma.DbNull,
      promoCode: o.promoCode ?? null,
      promoCodeNote: o.promoCodeNote ?? null,
      ctaLabel: o.ctaLabel,
    };

    const savedOffer = await prisma.offer.upsert({
      where: { slug: o.slug },
      create: { slug: o.slug, ...payload },
      update: payload,
      select: { id: true, slug: true },
    });

    if (existing) updated++;
    else created++;

    // FAQs (idempotent rebuild per imported offer)
    await prisma.offerFaq.deleteMany({ where: { offerId: savedOffer.id } });
    if (o.faq.length > 0) {
      await prisma.offerFaq.createMany({
        data: o.faq.map((f, idx) => ({
          offerId: savedOffer.id,
          question: f.question,
          answer: f.answer,
          order: idx + 1,
        })),
      });
    }

    // Promos (idempotent upsert by trackingSlug)
    for (const p of o.promos) {
      await prisma.offerPromo.upsert({
        where: { trackingSlug: p.trackingSlug },
        create: {
          offerId: savedOffer.id,
          trackingSlug: p.trackingSlug,
          title: p.title,
          description: p.description,
          badge: p.badge,
          code: p.code,
          validUntil: p.validUntil ? new Date(p.validUntil) : null,
          affiliateUrl: p.affiliateUrl,
          active: true,
          order: p.order,
        },
        update: {
          offerId: savedOffer.id,
          title: p.title,
          description: p.description,
          badge: p.badge,
          code: p.code,
          validUntil: p.validUntil ? new Date(p.validUntil) : null,
          affiliateUrl: p.affiliateUrl,
          active: true,
          order: p.order,
        },
      });
      promosUpserted++;
    }

    console.log(`✅ [${o.partnerNetwork}] ${o.slug} (${o.name}) — cashback=${o.userCashbackLabel ?? "NE"}, promos=${o.promos.length}`);
  }

  const totalOffers = await prisma.offer.count({ where: { active: true } });
  const totalAll = await prisma.offer.count();
  console.log(`\n🎉 HOTOVO! Vytvořeno: ${created}, Aktualizováno: ${updated}, Kupóny/akce: ${promosUpserted}`);
  console.log(`📊 Aktivních nabídek v DB: ${totalOffers} (celkem vč. neaktivních: ${totalAll})`);
}

main()
  .catch((e) => {
    console.error("❌ Chyba:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
