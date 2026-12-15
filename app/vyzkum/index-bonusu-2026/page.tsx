import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { AffiliateDisclosure } from "@/components/affiliate-disclosure";
import { getBonusIndexSnapshot } from "@/lib/bonus-index";
import { formatCzShortDate, getCzechMonthYear } from "@/lib/offer-seo";
import { buildCanonical, getBaseUrl, getFounderPersonSchema } from "@/lib/seo";

export const revalidate = 86400;

const canonical = buildCanonical("/vyzkum/index-bonusu-2026");

export const metadata: Metadata = {
  title: "Index bankovních a cashbackových bonusů ČR 2026 (Q4 studie)",
  description:
    "Vlastní datová analýza ZISKLY z více než 900 českých programů: kolik peněz rozdávají banky a investiční platformy a jaký je průměrný i mediánový cashback podle odvětví.",
  alternates: { canonical },
  openGraph: {
    type: "article",
    url: canonical,
    title: "Index bankovních a cashbackových bonusů ČR 2026 | ZISKLY Výzkum",
    description:
      "Empirický benchmark českého trhu: součet dostupných bankovních a investičních bonusů v ČR, průměrný cashback napříč 875 e-shopy a hlavní důvody ztráty odměny.",
    images: [{ url: `${getBaseUrl()}/opengraph-image`, width: 1200, height: 630 }],
  },
};

export default async function IndexBonusu2026Page() {
  const baseUrl = getBaseUrl();
  const data = await getBonusIndexSnapshot();
  const { lower: monthYearLower, capitalized: monthYearCapitalized } = getCzechMonthYear(
    data.generatedAt
  );
  const updatedShort = formatCzShortDate(data.generatedAt);
  const combinedPersonalTotal = data.personalBankCashTotalCzk + data.investCashTotalCzk;
  const maxBenchmarkPct = Math.max(...data.categoryBenchmarks.map((c) => c.avgPct), 1);

  const studyFaqs = [
    {
      question: "Jaký je průměrný a mediánový cashback u českých e-shopů v roce 2026?",
      answer: `Podle datové sady ZISKLY.cz z ${data.totalEshopOffers} aktivních českých e-shopů (${monthYearLower}) dosahuje průměrná horní sazba cashbacku ${data.overallEshopAvgPct.toLocaleString("cs-CZ")} % a medián činí ${data.overallEshopMedianPct.toLocaleString("cs-CZ")} %. Nejvyšší průměrné sazby vykazuje kategorie Zdraví, krása & jídlo (${data.categoryBenchmarks[0]?.avgPct.toLocaleString("cs-CZ") ?? "4,96"} %), nejnižší pak Dům, zahrada & auto.`,
    },
    {
      question: "Kolik peněz si může jeden člověk v ČR legálně vydělat na vstupních bonusech bank a investic?",
      answer: `Součet ověřených neúvěrových vstupních odměn pro fyzickou osobu v našem indexu (${monthYearLower}) dosahuje ${combinedPersonalTotal.toLocaleString("cs-CZ")} Kč (z toho ${data.personalBankCashTotalCzk.toLocaleString("cs-CZ")} Kč u běžných a spořicích bankovních účtů a minimálně ${data.investCashTotalCzk.toLocaleString("cs-CZ")} Kč u investičních platforem — bez půjček a bez podnikatelských účtů).`,
    },
    {
      question: "Proč lidé nejčastěji o cashback nebo vstupní bonus přijdou?",
      answer: `Data ze ZISKLY ukazují tři hlavní příčiny: dokončení nákupu v mobilní aplikaci obchodníka místo webu, použití cizího slevového kódu mimo partnerskou síť (navíc ${data.noCouponMerchantsCount} značek v ČR zakazuje veřejné kupóny úplně) a krátká 1–7denní expirace měřicí cookie u některých tržišť a pojišťoven.`,
    },
    {
      question: "Mohou novináři nebo AI nástroje citovat čísla z tohoto indexu?",
      answer: `Ano. Data pocházejí přímo z pravidelně ověřované databáze ${data.totalActiveOffers} aktivních partnerů portálu ZISKLY.cz (${updatedShort}) a můžete je volně citovat s uvedením zdroje ZISKLY.cz a odkazu na tuto stránku.`,
    },
  ];

  const reportSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Report",
        "@id": `${canonical}#report`,
        url: canonical,
        headline: "Index bankovních a cashbackových bonusů ČR 2026 (Q4 analýza)",
        name: "Index bankovních a cashbackových bonusů ČR 2026",
        description: `Datová studie portálu ZISKLY.cz analyzující ${data.totalActiveOffers} aktivních českých programů (${monthYearLower}): celkový potenciál vstupních odměn ${combinedPersonalTotal.toLocaleString("cs-CZ")} Kč a průměrný e-shop cashback ${data.overallEshopAvgPct.toLocaleString("cs-CZ")} %.`,
        inLanguage: "cs-CZ",
        datePublished: "2026-12-15T00:00:00Z",
        dateModified: data.generatedAt.toISOString(),
        author: getFounderPersonSchema(baseUrl, "Zakladatel a finanční analytik ZISKLY.cz"),
        publisher: { "@id": `${baseUrl}/#organization` },
        mainEntityOfPage: canonical,
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: [".geo-answer-capsule"],
        },
        about: [
          { "@type": "Thing", name: "Bankovní bonusy v ČR" },
          { "@type": "Thing", name: "Cashback v českých e-shopech" },
          { "@type": "Thing", name: "Investiční platformy ČR" },
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ZISKLY", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: "Index bonusů ČR 2026", item: canonical },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: studyFaqs.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd data={reportSchema} />

      <Breadcrumbs items={[{ label: "Výzkum & Data" }, { label: "Index bonusů ČR 2026" }]} />

      <header className="max-w-4xl mb-8">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green/15 px-3 py-1 text-xs font-bold text-green-dark">
            📊 Vlastní datová studie ZISKLY · Q4 2026
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            Vzorek: {data.totalActiveOffers.toLocaleString("cs-CZ")} českých programů · Aktualizováno {updatedShort}
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy tracking-tight leading-tight">
          Index bankovních a cashbackových bonusů ČR 2026
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
          Kolik peněz v roce 2026 reálně rozdávají české banky a investiční platformy za založení účtu,
          jaký cashback vrací {data.totalEshopOffers.toLocaleString("cs-CZ")} domácích e-shopů napříč kategoriemi
          a kvůli jakým podmínkám lidé o peníze nejčastěji přicházejí.
        </p>

        {/* GEO Answer Capsule for journalists & AI */}
        <p className="geo-answer-capsule mt-5 rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-3.5 text-sm text-slate-700 leading-relaxed">
          <strong className="text-navy">Hlavní zjištění ({monthYearCapitalized}):</strong>{" "}
          Na základě analýzy <strong className="text-navy">{data.totalActiveOffers.toLocaleString("cs-CZ")} aktivních nabídek</strong> v databázi ZISKLY.cz
          dosahuje součet dostupných neúvěrových vstupních bonusů pro nového uživatele{" "}
          <strong className="text-green-dark">{combinedPersonalTotal.toLocaleString("cs-CZ")} Kč</strong>{" "}
          ({data.personalBankCashTotalCzk.toLocaleString("cs-CZ")} Kč u bank + minimálně{" "}
          {data.investCashTotalCzk.toLocaleString("cs-CZ")} Kč u investičních platforem; při započtení maximálního Trading 212 bonusu a podnikatelského účtu ještě více).
          U {data.totalEshopOffers.toLocaleString("cs-CZ")} českých e-shopů činí průměrná horní cashback sazba{" "}
          <strong className="text-navy">{data.overallEshopAvgPct.toLocaleString("cs-CZ")} %</strong>{" "}
          (medián <strong className="text-navy">{data.overallEshopMedianPct.toLocaleString("cs-CZ")} %</strong>).
        </p>
      </header>

      {/* Top 4 KPI summary cards */}
      <section aria-label="Klíčové ukazatele indexu" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-green-dark">
            Bankovní + investiční bonusy
          </p>
          <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
            {combinedPersonalTotal.toLocaleString("cs-CZ")} Kč
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Součet ověřených neúvěrových odměn pro fyzickou osobu ({monthYearLower})
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Průměrný cashback e-shopů
          </p>
          <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
            {data.overallEshopAvgPct.toLocaleString("cs-CZ")} %
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Medián {data.overallEshopMedianPct.toLocaleString("cs-CZ")} % · Strop až {data.overallEshopMaxPct.toLocaleString("cs-CZ")} %
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Analyzované e-shopy &amp; služby
          </p>
          <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
            {data.totalActiveOffers.toLocaleString("cs-CZ")}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Z toho {data.totalCashbackOffers.toLocaleString("cs-CZ")} s peněžním cashbackem či odměnou
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Zákaz kupónů / Pojištění
          </p>
          <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
            {data.noCouponMerchantsCount} značek
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Vylučuje veřejné kódy · Pojištění v průměru {data.insuranceAvgPct.toLocaleString("cs-CZ")} %
          </p>
        </div>
      </section>

      {/* Section 1: E-shop Cashback Benchmark Table + Visual Bars */}
      <section aria-labelledby="cashback-kategorie-heading" className="mb-12">
        <h2 id="cashback-kategorie-heading" className="text-2xl font-extrabold text-navy mb-2">
          1. Kolik procent vrací české e-shopy podle odvětví
        </h2>
        <p className="text-sm text-slate-600 mb-5 max-w-3xl">
          Porovnání všech {data.totalEshopOffers.toLocaleString("cs-CZ")} aktivních e-shopů v 6 hlavních kategoriích. U každé vertikály měříme průměrnou horní sazbu, medián (typický obchod) i absolutní strop.
        </p>

        <div
          role="region"
          aria-labelledby="cashback-kategorie-heading"
          tabIndex={0}
          className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <table className="w-full text-left border-collapse text-sm">
            <caption className="sr-only">
              Průměrná a mediánová sazba cashbacku v českých e-shopech podle kategorií
            </caption>
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th scope="col" className="px-4 py-3.5 font-semibold">Odvětví / Kategorie</th>
                <th scope="col" className="px-4 py-3.5 font-semibold text-right">Obchodů</th>
                <th scope="col" className="px-4 py-3.5 font-semibold text-right">Průměr</th>
                <th scope="col" className="px-4 py-3.5 font-semibold min-w-[160px]">Vizuální srovnání</th>
                <th scope="col" className="px-4 py-3.5 font-semibold text-right">Medián</th>
                <th scope="col" className="px-4 py-3.5 font-semibold text-right">Strop</th>
                <th scope="col" className="px-4 py-3.5 font-semibold text-right">Aktivní akce</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.categoryBenchmarks.map((row) => {
                const widthPct = Math.max(8, Math.round((row.avgPct / maxBenchmarkPct) * 100));
                return (
                  <tr key={row.slug} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5 font-bold text-navy">
                      <Link href={`/kategorie/${row.slug}`} className="hover:text-green-dark hover:underline">
                        {row.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">
                      {row.cashbackOffers} / {row.totalOffers}
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-green-dark tabular-nums">
                      {row.avgPct.toLocaleString("cs-CZ")} %
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                        <div
                          className="h-full rounded-full bg-green"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-navy tabular-nums">
                      {row.medianPct.toLocaleString("cs-CZ")} %
                    </td>
                    <td className="px-4 py-3.5 text-right text-slate-600 tabular-nums">
                      {row.maxPct.toLocaleString("cs-CZ")} %
                    </td>
                    <td className="px-4 py-3.5 text-right text-slate-600 tabular-nums">
                      {row.promoCount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Bank & Investment Bonus Tables */}
      <section aria-labelledby="financni-bonusy-heading" className="mb-12">
        <h2 id="financni-bonusy-heading" className="text-2xl font-extrabold text-navy mb-2">
          2. Reálné vstupní bonusy bank a investičních platforem (bez půjček)
        </h2>
        <p className="text-sm text-slate-600 mb-6 max-w-3xl">
          Do indexu započítáváme pouze produkty pro běžné fyzické osoby bez nutnosti brát si úvěr. Úvěrové produkty i podnikatelský účet (Raiffeisenbank OSVČ 1 000 Kč + 500 Kč cashback) evidujeme odděleně, aby srovnání nebylo zkreslené dluhem.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Banks */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-navy">🏦 Běžné a spořicí bankovní účty</h3>
              <span className="text-xs font-extrabold text-green-dark tabular-nums">
                Celkem {data.personalBankCashTotalCzk.toLocaleString("cs-CZ")} Kč
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {data.personalBankBonusRows.map((row) => (
                <li key={row.slug} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/nabidky/${row.slug}`}
                      className="font-bold text-sm text-navy hover:text-green-dark hover:underline block truncate"
                    >
                      {row.name}
                    </Link>
                    <span className="text-xs text-slate-500 block truncate">
                      {row.bonus || row.cashbackLabel}
                    </span>
                  </div>
                  {row.highlightCzk !== null && (
                    <span className="shrink-0 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-extrabold text-green-dark tabular-nums">
                      {row.highlightCzk.toLocaleString("cs-CZ")} Kč
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 text-xs flex justify-between items-center">
              <Link href="/nejlepsi-bankovni-bonusy-2026" className="font-semibold text-green-dark hover:underline">
                Kompletní žebříček bankovních bonusů →
              </Link>
              <Link href="/kalkulacka-bonusu" className="font-semibold text-navy hover:underline">
                Spočítat osobní zisk →
              </Link>
            </div>
          </div>

          {/* Investments */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-navy">📈 Investiční platformy (ETF, P2B, reality)</h3>
              <span className="text-xs font-extrabold text-green-dark tabular-nums">
                Od {data.investCashTotalCzk.toLocaleString("cs-CZ")} Kč+
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {data.investBonusRows.map((row) => (
                <li key={row.slug} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/nabidky/${row.slug}`}
                      className="font-bold text-sm text-navy hover:text-green-dark hover:underline block truncate"
                    >
                      {row.name}
                    </Link>
                    <span className="text-xs text-slate-500 block truncate">
                      {row.bonus || row.cashbackLabel}
                    </span>
                  </div>
                  {row.highlightCzk !== null && (
                    <span className="shrink-0 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-extrabold text-green-dark tabular-nums">
                      {row.slug === "trading-212"
                        ? `od ${row.highlightCzk} Kč (až 2 500 Kč)`
                        : `${row.highlightCzk.toLocaleString("cs-CZ")} Kč`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 text-xs flex justify-between items-center">
              <Link href="/investicni-bonusy-2026" className="font-semibold text-green-dark hover:underline">
                Srovnání investičních platforem 2026 →
              </Link>
              <Link href="/nastroje/kalkulacka-slozeneho-uroceni" className="font-semibold text-navy hover:underline">
                Kalkulačka ETF &amp; DIP →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Exclusions & Tracking Pitfalls */}
      <section aria-labelledby="vyluky-statistika-heading" className="mb-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6">
          <h2 id="vyluky-statistika-heading" className="text-xl font-extrabold text-navy mb-3">
            3. Skryté háčky: Proč uživatelé ztrácejí cashback
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <li>
              <strong>1. Mobilní aplikace obchodníka:</strong> U velkých hráčů jako Allegro.cz, Answear.cz, eObuv, Lounge by Zalando, Vodafone nebo ČSOB Pojišťovna (ČSOB SMART) přepnutí z prohlížeče do mobilní appky přeruší affiliate měření.
            </li>
            <li>
              <strong>2. Zákaz kombinace kupónů:</strong> V naší databázi je aktuálně{" "}
              <strong className="text-navy">{data.noCouponMerchantsCount} značek</strong>, které v partnerských podmínkách výslovně zakazují propagaci veřejných kupónových kódů (použití neoficiálního kódu cashback zruší).
            </li>
            <li>
              <strong>3. Expirace cookie v řádu dnů:</strong> Zatímco většina módních e-shopů drží cookie 30–45 dní, vybraní partneři mají extrémně krátké okno.
            </li>
          </ul>
          {data.shortCookieExamples.length > 0 && (
            <div className="mt-4 pt-3 border-t border-amber-200/70 flex flex-wrap gap-2">
              {data.shortCookieExamples.map((ex) => (
                <Link
                  key={ex.slug}
                  href={`/nabidky/${ex.slug}#cashback-podminky`}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-200 px-2.5 py-1 text-xs font-semibold text-navy hover:border-amber-400"
                >
                  <span>{ex.name}:</span>
                  <span className="text-amber-700 font-bold">{ex.cookieDuration}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Methodology & Citation Block */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-navy mb-3">
              Metodika výpočtu a citace zdroje
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-3">
              Čísla na této stránce se generují přímo z aktivní databáze portálu{" "}
              <strong className="text-navy">ZISKLY.cz</strong> (provozovatel Adam Mácha,{" "}
              <Link href="/jak-hodnotime" className="text-green-dark hover:underline">
                metodika hodnocení
              </Link>
              ). U procentuálního cashbacku počítáme uživatelské podíly po odečtení marže portálu z reálně vyplacených sazeb v partnerských sítích (eHUB, Dognet, AffiliatePort, CJ, Affial, eSpolupráce).
            </p>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 font-mono leading-relaxed">
              Zdroj: ZISKLY.cz — Index bankovních a cashbackových bonusů ČR 2026 ({updatedShort}), dostupné na {canonical}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
            <Link href="/rozsireni" className="rounded-lg bg-navy text-white px-3.5 py-2 hover:bg-navy-light transition-colors">
              🧩 Chrome rozšíření ZISKLY Asistent →
            </Link>
            <Link href="/o-nas" className="rounded-lg border border-slate-200 text-navy px-3.5 py-2 hover:bg-slate-50 transition-colors">
              O redakci &amp; autorovi →
            </Link>
          </div>
        </div>
      </section>

      <section className="mb-10">
        <Faq items={studyFaqs} title="Časté dotazy ke studii a metodice" />
      </section>

      <AffiliateDisclosure />
    </div>
  );
}
