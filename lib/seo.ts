export function getBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_BASE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "https://ziskly.cz");

  // Vždy kanonická apex doména (bez www.) pro sjednocení SEO signálů v GSC
  return raw.replace(/^https?:\/\/www\./i, "https://").replace(/\/+$/, "");
}

export function buildCanonical(path: string): string {
  const base = getBaseUrl();
  if (!path || path === "/") return `${base}/`;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Odstraní případný duplicitní suffix "| ZISKLY" z titulku,
 * protože šablona v RootLayout přidává "%s | ZISKLY" automaticky.
 */
export function cleanSeoTitle(title: string): string {
  return title.replace(/\s*[|–—-]\s*(ZISKLY|BONUSLY)\s*$/i, "").trim();
}

export const SOCIAL_LINKS = [
  "https://www.instagram.com/ziskly.cz",
  "https://www.facebook.com/ziskly.cz",
  "https://www.tiktok.com/@ziskly.cz",
];

export const PRAKTIKATOR_URL = "https://praktikator.cz/";
export const PRAKTIKATOR_ABOUT_URL = "https://praktikator.cz/o-projektu/";

export function getFounderPersonSchema(baseUrl: string, jobTitle = "Zakladatel a finanční analytik ZISKLY") {
  return {
    "@type": "Person",
    "@id": `${baseUrl}/#founder`,
    name: "Adam Mácha",
    jobTitle,
    url: `${baseUrl}/o-nas`,
    sameAs: [PRAKTIKATOR_ABOUT_URL],
    affiliation: {
      "@type": "Organization",
      name: "Praktikátor.cz",
      url: PRAKTIKATOR_URL,
    },
  };
}

export interface CuratedComparison {
  slug: string;
  slugA: string;
  slugB: string;
  title: string;
  category: string;
  description: string;
}

export const CURATED_COMPARISONS: CuratedComparison[] = [
  {
    slug: "wolt-kuryr-vs-foodora-kuryr",
    slugA: "wolt-kuryr",
    slugB: "foodora-kuryr",
    title: "Wolt kurýr vs. foodora kurýr",
    category: "Extra příjem",
    description:
      "Kde si jako kurýr vyděláte více peněz? Porovnání hodinových sazeb, flexibility směn, aplikace a vstupních bonusů 6 500 Kč (Wolt) vs. 4 000 Kč (foodora).",
  },
  {
    slug: "raiffeisenbank-vs-mbank",
    slugA: "raiffeisenbank",
    slugB: "mbank",
    title: "Raiffeisenbank Chytrý účet vs. mBank mKonto",
    category: "Banky & Účty",
    description:
      "Bonus 3 000 Kč u Raiffeisenbank nebo mSpořicí účet 4,41 % p.a. a cashback až 250 Kč u mBank? Detailní srovnání poplatků, výběrů a mobilní aplikace.",
  },
  {
    slug: "raiffeisenbank-vs-air-bank",
    slugA: "raiffeisenbank",
    slugB: "air-bank",
    title: "Raiffeisenbank vs. Air Bank",
    category: "Banky & Účty",
    description:
      "Chytrý účet s bonusem 3 000 Kč nebo oblíbená Air Bank s odměnami My Air? Porovnání podmínek a výhod pro nové klienty.",
  },
  {
    slug: "mbank-vs-air-bank",
    slugA: "mbank",
    slugB: "air-bank",
    title: "mBank mKonto vs. Air Bank",
    category: "Banky & Účty",
    description:
      "Který bezpoplatkový účet je lepší pro každodenní placení? Srovnání mKonta se spořením 4,41 % p.a. a cashbackem až 250 Kč proti běžnému účtu Air Bank.",
  },
  {
    slug: "raiffeisenbank-vs-revolut",
    slugA: "raiffeisenbank",
    slugB: "revolut",
    title: "Raiffeisenbank vs. Revolut",
    category: "Banky & Účty",
    description:
      "Klasický český účet s bonusem 3 000 Kč vs. cestovatelská superaplikace Revolut s mezibankovními kurzy a jednorázovými kartami.",
  },
  {
    slug: "portu-vs-patria-finance",
    slugA: "portu",
    slugB: "patria-finance",
    title: "Portu vs. Patria Finance",
    category: "Investice & Finance",
    description:
      "Automatizovaná ETF portfolia na Portu nebo klasický český broker Patria Finance s pravidelnými ETF bez nákupních poplatků?",
  },
  {
    slug: "portu-vs-trading-212",
    slugA: "portu",
    slugB: "trading-212",
    title: "Portu.cz vs. Trading 212",
    category: "Investice & Finance",
    description:
      "Český daňový DIP a automatizovaná ETF na Portu (kód VYZKOUSEJPORTU) vs. Trading 212 s 0% komisí a akcií zdarma 8–100 EUR (kód 11PpKcAETf).",
  },
  {
    slug: "portu-vs-direct-fondee-cz",
    slugA: "portu",
    slugB: "direct-fondee-cz",
    title: "Portu.cz vs. Direct Fondee",
    category: "Investice & Finance",
    description:
      "Srovnání dvou nejpopulárnějších českých robo-advisorů pro ETF a DIP v roce 2026: poplatky, minimální vklad, výběr portfolií a bonusy.",
  },
  {
    slug: "patria-finance-vs-trading-212",
    slugA: "patria-finance",
    slugB: "trading-212",
    title: "Patria Finance vs. Trading 212",
    category: "Investice & Finance",
    description:
      "Tradiční český broker skupiny ČSOB s podporou DIP a pravidelných ETF bez poplatku vs. moderní mobilní aplikace Trading 212 s akcií zdarma až 100 EUR.",
  },
  {
    slug: "investown-vs-portu",
    slugA: "investown",
    slugB: "portu",
    title: "Investown vs. Portu.cz",
    category: "Investice & Finance",
    description:
      "Měsíční výnosy 8–10,5 % p.a. z nemovitostních úvěrů na Investown (+1 500 Kč bonus) vs. dlouhodobé globální akciové ETF a DIP na Portu.cz.",
  },
  {
    slug: "investown-vs-roier",
    slugA: "investown",
    slugB: "roier",
    title: "Investown vs. Roier",
    category: "Investice & Finance",
    description:
      "Srovnání dvou českých platforem pro investice zajištěné nemovitostmi: LTV, výnosy, bonusy a likvidita na sekundárním trhu.",
  },
  {
    slug: "investown-vs-rondainvest",
    slugA: "investown",
    slugB: "rondainvest",
    title: "Investown vs. Ronda Invest",
    category: "Investice & Finance",
    description:
      "Investown s celkovým bonusem 1 500 Kč (1 000 Kč + 500 Kč ZISKLY) vs. Ronda Invest bez poplatků s výnosem až 9 % p.a. a 1% vstupním bonusem.",
  },
  {
    slug: "roier-vs-rondainvest",
    slugA: "roier",
    slugB: "rondainvest",
    title: "Roier vs. Ronda Invest",
    category: "Investice & Finance",
    description:
      "Která platforma na úvěry zajištěné nemovitostmi nabízí lepší měsíční výnos, zabezpečení a bonus pro nové investory?",
  },
  {
    slug: "innogy-vs-eon",
    slugA: "innogy",
    slugB: "eon",
    title: "innogy vs. E.ON",
    category: "Energie, Pojištění & Tarify",
    description:
      "Porovnání dvou největších dodavatelů elektřiny a plynu v ČR. Kdy se vyplatí přejít a jak funguje nezávazná online kalkulace.",
  },
  {
    slug: "jabkolevne-vs-iphonemarket",
    slugA: "jabkolevne",
    slugB: "iphonemarket",
    title: "Jabkolevně.cz vs. iPhoneMarket.cz",
    category: "Elektro & Apple",
    description:
      "Kde koupit zánovní iPhone nejvýhodněji? Srovnání záruky, diagnostiky a ověřených slevových kódů sleva600 a SLEVA400.",
  },
  {
    slug: "istyle-vs-jabkolevne",
    slugA: "istyle",
    slugB: "jabkolevne",
    title: "iStyle.cz vs. Jabkolevně.cz",
    category: "Elektro & Apple",
    description:
      "Nový Apple od oficiálního Apple Premium Partnera iStyle nebo prověřený zánovní iPhone ze Jabkolevně se slevou 600 Kč?",
  },
  {
    slug: "airbnb-vs-booking",
    slugA: "airbnb",
    slugB: "booking",
    title: "Airbnb Hostitel vs. Booking.com Partner",
    category: "Extra příjem",
    description:
      "Kde lépe pronajímat byt, pokoj nebo chalupu? Porovnání ochrany AirCover, ZISKLY odměny 2 000 Kč u Airbnb a 0% provize na prvních 50 rezervací.",
  },
  {
    slug: "cedok-vs-fischer",
    slugA: "cedok",
    slugB: "fischer",
    title: "Čedok.cz vs. FISCHER.cz",
    category: "Dovolená & Cestování",
    description:
      "Porovnání dvou největších českých cestovních kanceláří pro rok 2026: First & Last Minute ceny, dětské kluby ČEDOG vs. Funtazie, exotika i cashback 1,9 % u Čedoku.",
  },
  {
    slug: "cedok-vs-blue-style",
    slugA: "cedok",
    slugB: "blue-style",
    title: "Čedok.cz vs. Blue-style.cz",
    category: "Dovolená & Cestování",
    description:
      "Kde pořídíte výhodnější all-inclusive dovolenou u moře? Srovnání Čedoku s cashbackem 1,9 % a Blue Style s Last Minute slevami až 64 %.",
  },
  {
    slug: "fischer-vs-blue-style",
    slugA: "fischer",
    slugB: "blue-style",
    title: "FISCHER.cz vs. Blue-style.cz",
    category: "Dovolená & Cestování",
    description:
      "Rodinné kluby Funtazie nebo Croco Club? Přehledné srovnání destinací, záloh First Minute a Last Minute akcí u CK FISCHER a Blue Style.",
  },
  {
    slug: "banggood-vs-aliexpress",
    slugA: "banggood",
    slugB: "aliexpress",
    title: "Banggood vs. AliExpress",
    category: "Elektro & Apple",
    description:
      "Srovnání dvou obřích zahraničních e-shopů: doprava z EU skladů bez cla, ceny elektroniky, doručení do ČR a ochrana kupujícího.",
  },
  {
    slug: "answear-vs-lounge-by-zalando",
    slugA: "answear",
    slugB: "lounge-by-zalando",
    title: "Answear.cz vs. Lounge by Zalando",
    category: "Móda & Doplňky",
    description:
      "Kde pořídit značkovou módu nejvýhodněji v roce 2026? Srovnání Answear.cz s cashbackem 4 % a XMAS výprodeji až -50 % proti nákupnímu klubu Lounge by Zalando.",
  },
  {
    slug: "answear-vs-eobuv",
    slugA: "answear",
    slugB: "eobuv",
    title: "Answear.cz vs. eObuv.cz",
    category: "Móda & Doplňky",
    description:
      "Answear.cz (cashback 4 %, 600+ světových značek) nebo eObuv.cz se specializací na obuv a kabelky? Přehled dopravy, vrácení zdarma a slevových kódů.",
  },
  {
    slug: "lelosi-vs-answear",
    slugA: "lelosi",
    slugB: "answear",
    title: "Lelosi.cz vs. Answear.cz",
    category: "Móda & Doplňky",
    description:
      "Ikonické pohodlné legíny Lelosi s ověřeným slevovým kódem AFFCJ15 (-15 %) a cashbackem 2,5 % vs. široká značková móda na Answear.cz s cashbackem 4 %.",
  },
  {
    slug: "bauerhockey-vs-insportline",
    slugA: "bauerhockey",
    slugB: "insportline",
    title: "Bauerhockey.cz vs. inSPORTline.cz",
    category: "Šperky, Sport & Děti",
    description:
      "Oficiální hokejová výstroj Bauer (brusle, hokejky, výprodej Cenový gól až -50 % a cashback 2,5 %) vs. univerzální sportovní e-shop inSPORTline.cz.",
  },
  {
    slug: "cedok-vs-eximtours",
    slugA: "cedok",
    slugB: "eximtours",
    title: "Čedok.cz vs. EXIM tours",
    category: "Dovolená & Cestování",
    description:
      "Srovnání dvou předních českých cestovních kanceláří pro rok 2026: destinace u moře, exotika, First & Last Minute slevy a 1,9 % cashback u Čedoku.",
  },
  {
    slug: "axa-assistance-vs-csob-pojistovna",
    slugA: "axa-assistance",
    slugB: "csob-pojistovna",
    title: "AXA Assistance vs. ČSOB Pojišťovna",
    category: "Energie, Pojištění & Tarify",
    description:
      "Které cestovní pojištění vyjde nejlépe? Srovnání AXA Assistance (online sleva 50 % + cashback 9 %) a ČSOB Pojišťovny s limity léčebných výloh a asistencí.",
  },
];

export function getComparisonsForOffer(offerSlug: string): CuratedComparison[] {
  return CURATED_COMPARISONS.filter(
    (c) => c.slugA === offerSlug || c.slugB === offerSlug
  );
}
