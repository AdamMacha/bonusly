import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const VERIFIED_AT = new Date("2026-12-24T01:35:00.000Z");

async function main() {
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  const catMap = new Map(categories.map((c) => [c.slug, c.id]));

  const offers = [
    {
      slug: "starlink",
      name: "Starlink",
      categorySlug: "pojisteni-a-sluzby",
      partnerNetwork: "affiliateport",
      logo: "/logos/starlink.png",
      priority: 635,
      featured: true,
      rating: 4.8,
      referralUrl: "https://tracking.affiliateport.eu/click?o=2023&a=8637",
      affiliateUrl: "https://tracking.affiliateport.eu/click?o=2023&a=8637",
      cashbackAllowed: true,
      partnerCommissionRate: "745 Kč CPA (30 dní cookie)",
      cashbackSharePct: 50,
      userCashbackLabel: "ZISKLY odměna 372 Kč",
      rewardAmount: 372,
      bonus: "ZISKLY odměna 372 Kč za objednávku",
      bonusDescription:
        "Objednejte vysokorychlostní satelitní internet Starlink přes ZISKLY.cz a po schválení objednávky získáte 372 Kč do své peněženky.",
      ctaLabel: "Přejít na Starlink",
      shortDescription:
        "Vysokorychlostní satelitní internet Starlink s nízkou latencí pro chaty, vesnice i cestování po celé ČR i Evropě.",
      description:
        "**Starlink** je nejvyspělejší satelitní síť na světě na nízké oběžné dráze Země. Nabízí spolehlivé širokopásmové připojení i tam, kde chybí optika nebo spolehlivé LTE/5G — vhodné pro streamování, videohovory, online hraní i práci na dálku.\n\n### Jak získat ZISKLY odměnu 372 Kč u Starlink\n1. Přihlaste se ke svému účtu na **ZISKLY.cz** (registrace zdarma se vstupním bonusem **+50 Kč**).\n2. Proklikněte se na Starlink přes zelené tlačítko na této stránce a dokončete objednávku v jednom okně prohlížeče.\n3. Po schválení objednávky partnerem vám připíšeme **372 Kč** do ZISKLY peněženky (výplata na bankovní účet od 250 Kč; měřicí cookie 30 dní).",
      requirements: [
        "Přihlásit se do ZISKLY před proklikem na Starlink.",
        "Povolit cookies v prohlížeči (30 dní) a vypnout AdBlock.",
        "Dokončit objednávku sady a tarifu online v jednom okně prohlížeče.",
      ],
      pros: [
        "Vysoká fixní ZISKLY odměna 372 Kč za schválenou objednávku.",
        "Spolehlivý rychlý internet i na chalupách, v horách či na cestách.",
        "Délka měřicího cookie okna 30 dní.",
      ],
      cons: [
        "Odměna se připisuje až po konečném schválení objednávky partnerem (bez storna).",
      ],
      exclusions: [
        "Stornované nebo vrácené objednávky.",
        "Platnost měřicí cookie je 30 dní od prokliku ze ZISKLY.cz.",
      ],
      seoTitle: "Starlink internet: Odměna 372 Kč za objednávku (2026)",
      seoDescription:
        "Objednejte satelitní internet Starlink přes ZISKLY.cz a získejte 372 Kč odměnu do peněženky (+50 Kč vstupní bonus za registraci zdarma).",
      faq: [
        {
          question: "Jak získat odměnu 372 Kč za objednávku Starlink?",
          answer:
            "Stačí se před proklikem zdarma přihlásit na ZISKLY.cz, kliknout na tlačítko na této stránce a dokončit objednávku online. Po schválení partnerem vám připíšeme 372 Kč do peněženky (výplata od 250 Kč).",
        },
        {
          question: "Jak dlouho platí měřicí cookie u Starlink?",
          answer: "Měřicí cookie okno má délku 30 dní od prokliku ze ZISKLY.cz.",
        },
      ],
      promos: [],
    },
    {
      slug: "shop-telly",
      name: "Shop.Telly.cz",
      categorySlug: "elektro",
      partnerNetwork: "affiliateport",
      logo: "/logos/shop-telly.png",
      priority: 465,
      featured: false,
      rating: 4.7,
      referralUrl: "https://tracking.affiliateport.eu/click?o=2008&a=8637",
      affiliateUrl: "https://tracking.affiliateport.eu/click?o=2008&a=8637",
      cashbackAllowed: true,
      partnerCommissionRate: "9 % CPS (30 dní cookie)",
      cashbackSharePct: 50,
      userCashbackLabel: "Cashback 4,5 %",
      rewardAmount: null,
      bonus: "Cashback 4,5 % z nákupu",
      bonusDescription:
        "Nakupujte příslušenství, dárkové karty a oficiální merch Telly na Shop.Telly.cz s cashbackem 4,5 % zpět.",
      ctaLabel: "Přejít na Shop.Telly.cz",
      shortDescription:
        "Oficiální e-shop společnosti Telly s dárkovými kartami, TV příslušenstvím a oficiálním merchem s cashbackem 4,5 %.",
      description:
        "**Shop.Telly.cz** je oficiální e-shop společnosti Telly, kde najdete dárkové poukazy, příslušenství k domácímu sledování televize i oficiální merch pro fanoušky sportu a filmů.\n\n### Jak získat Cashback 4,5 % na Shop.Telly.cz\n1. Přihlaste se ke svému účtu na **ZISKLY.cz** (registrace zdarma se vstupním bonusem **+50 Kč**).\n2. Proklikněte se na Shop.Telly.cz přes zelené tlačítko na této stránce a dokončete nákup v jednom okně prohlížeče.\n3. Po schválení objednávky partnerem vám připíšeme **Cashback 4,5 %** do ZISKLY peněženky (výplata od 250 Kč; měřicí cookie 30 dní).",
      requirements: [
        "Přihlásit se do ZISKLY před proklikem na Shop.Telly.cz.",
        "Povolit cookies (30 dní) a vypnout AdBlock.",
        "Nepoužívat neaffiliate slevové kupóny.",
      ],
      pros: [
        "Štědrý cashback 4,5 % na oficiální e-shop Telly.",
        "Povolené rozšíření ZISKLY Asistent i 30denní cookie.",
      ],
      cons: [
        "Při použití cizího kupónu neurčeného pro AffiliatePort nemusí být provize uznána.",
      ],
      exclusions: [
        "Provize z objednávek s kupóny neurčenými pro AffiliatePort.eu nemusí být schválena.",
        "Cashback se vztahuje na e-shop Shop.Telly.cz (nikoliv samostatnou smlouvu Telly TV).",
      ],
      seoTitle: "Shop.Telly.cz slevový kód & cashback 4,5 % (2026)",
      seoDescription:
        "Oficiální e-shop Shop.Telly.cz s příslušenstvím, dárkovými kartami a merchem. Nakupujte přes ZISKLY.cz s cashbackem 4,5 % (+50 Kč bonus).",
      faq: [
        {
          question: "Jaký je rozdíl mezi Shop.Telly.cz a Telly TV?",
          answer:
            "Shop.Telly.cz je oficiální e-shop s dárkovými kartami, merchem a příslušenstvím, kde platí cashback 4,5 %. Samostatné televizní předplatné najdete v nabídce Telly (DIGI TV).",
        },
        {
          question: "Jak dlouho platí měřicí cookie u Shop.Telly.cz?",
          answer: "Měřicí cookie okno má délku 30 dní od prokliku ze ZISKLY.cz.",
        },
      ],
      promos: [],
    },
    {
      slug: "hairburst",
      name: "Hairburst CZ",
      categorySlug: "krasa-a-zdravi",
      partnerNetwork: "affial",
      logo: "/logos/hairburst.webp",
      priority: 495,
      featured: false,
      rating: 4.7,
      referralUrl: "https://login.affial.com/scripts/8m338kc?a_aid=8k2j1d74tr9ac&a_bid=a8187580",
      affiliateUrl: "https://login.affial.com/scripts/8m338kc?a_aid=8k2j1d74tr9ac&a_bid=a8187580",
      cashbackAllowed: true,
      partnerCommissionRate: "3,8 % CPS (30 dní cookie, kupónová skupina)",
      cashbackSharePct: 50,
      userCashbackLabel: "Cashback 1,9 %",
      rewardAmount: null,
      bonus: "Cashback 1,9 % + kód AFFIAL10 (-10 %)",
      bonusDescription:
        "Vlasové vitamíny, šampony a séra Hairburst CZ s ověřeným slevovým kódem AFFIAL10 (-10 %) a cashbackem 1,9 % zpět.",
      promoCode: "AFFIAL10",
      promoCodeNote: "Oficiální Affial kupón na 10 % slevu.",
      ctaLabel: "Přejít na Hairburst CZ",
      shortDescription:
        "Oblíbená britská vlasová kosmetika a vitamíny pro růst, pevnost a lesk vlasů pro ženy i muže (kód AFFIAL10 -10 %).",
      description:
        "**Hairburst CZ** nabízí vlasovou kosmetiku a vitamínové doplňky s unikátním složením pro pevnost, pružnost, lesk a rychlejší růst vlasů — vhodné pro ženy i muže.\n\n### Jak získat Cashback 1,9 % a 10% slevu na Hairburst CZ\n1. Přihlaste se ke svému účtu na **ZISKLY.cz** (registrace zdarma se vstupním bonusem **+50 Kč**).\n2. Proklikněte se na Hairburst CZ přes tlačítko na této stránce a v košíku uplatněte oficiální kód **AFFIAL10** (-10 %).\n3. Po schválení objednávky partnerem vám připíšeme **Cashback 1,9 %** do ZISKLY peněženky (výplata od 250 Kč; měřicí cookie 30 dní).",
      requirements: [
        "Přihlásit se do ZISKLY před proklikem na Hairburst CZ.",
        "Povolit cookies (30 dní) a vypnout AdBlock.",
        "Používat výhradně oficiální slevové kódy ze sítě Affial (např. AFFIAL10).",
      ],
      pros: [
        "Ověřený oficiální kód AFFIAL10 (-10 %) + cashback 1,9 % zpět.",
        "30denní měřicí cookie okno.",
      ],
      cons: [
        "Nelze používat cizí kupóny mimo síť Affial.",
      ],
      exclusions: [
        "Dle podmínek kampaně je povoleno propagovat a uplatňovat pouze kupóny poskytnuté sítí Affial.",
        "Cashback se počítá z čisté hodnoty objednávky po slevě, bez DPH a dopravy.",
      ],
      seoTitle: "Hairburst CZ slevový kód & cashback 1,9 % (2026)",
      seoDescription:
        "Vlasová kosmetika a vitamíny Hairburst CZ s ověřeným kódem AFFIAL10 (-10 %) a cashbackem 1,9 % zpět přes ZISKLY.cz (+50 Kč bonus).",
      faq: [
        {
          question: "Jaký slevový kód funguje na Hairburst CZ?",
          answer:
            "V košíku můžete uplatnit oficiální slevový kód AFFIAL10 na 10% slevu a při prokliku přes ZISKLY.cz získáte navíc Cashback 1,9 %.",
        },
        {
          question: "Jak dlouho platí měřicí cookie u Hairburst CZ?",
          answer: "Měřicí cookie okno má délku 30 dní od prokliku ze ZISKLY.cz.",
        },
      ],
      promos: [
        {
          trackingSlug: "affial-hairburst-affial10",
          title: "10% sleva na vlasovou kosmetiku a vitamíny",
          description: "Oficiální partnerský slevový kód Affial platný na e-shopu Hairburst CZ.",
          badge: "Sleva 10 %",
          code: "AFFIAL10",
          validUntil: null,
          affiliateUrl: "https://login.affial.com/scripts/8m338kc?a_aid=8k2j1d74tr9ac&a_bid=a8187580",
          order: 1,
        },
      ],
    },
  ];

  for (const o of offers) {
    const categoryId = catMap.get(o.categorySlug);
    if (!categoryId) throw new Error(`Chybí kategorie ${o.categorySlug}`);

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
      rewardAmount: o.rewardAmount,
      partnerNetwork: o.partnerNetwork,
      cashbackAllowed: o.cashbackAllowed,
      partnerCommissionRate: o.partnerCommissionRate,
      cashbackSharePct: o.cashbackSharePct,
      userCashbackLabel: o.userCashbackLabel,
      promoCode: o.promoCode ?? null,
      promoCodeNote: o.promoCodeNote ?? null,
      ctaLabel: o.ctaLabel,
    };

    const saved = await prisma.offer.upsert({
      where: { slug: o.slug },
      create: { slug: o.slug, ...payload },
      update: payload,
      select: { id: true, slug: true },
    });

    await prisma.offerFaq.deleteMany({ where: { offerId: saved.id } });
    await prisma.offerFaq.createMany({
      data: o.faq.map((f, idx) => ({ offerId: saved.id, ...f, order: idx + 1 })),
    });

    for (const p of o.promos) {
      await prisma.offerPromo.upsert({
        where: { trackingSlug: p.trackingSlug },
        create: {
          offerId: saved.id,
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
          offerId: saved.id,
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
    }

    console.log(`✅ [${o.partnerNetwork}] ${o.slug} (${o.name}) — ${o.userCashbackLabel}, promos=${o.promos.length}`);
  }

  const active = await prisma.offer.count({ where: { active: true } });
  const total = await prisma.offer.count();
  console.log(`📊 Aktivních nabídek v DB: ${active} (celkem: ${total})`);
}

main()
  .catch((e) => {
    console.error("❌ Chyba:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
