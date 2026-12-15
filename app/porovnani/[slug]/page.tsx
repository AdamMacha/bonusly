import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OfferLogo } from "@/components/offer-logo";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CtaButton } from "@/components/cta-button";
import { CopyCodeButton } from "@/components/copy-code-button";
import { AffiliateDisclosure } from "@/components/affiliate-disclosure";
import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import {
  buildCanonical,
  CURATED_COMPARISONS,
  getBaseUrl,
  getFounderPersonSchema,
} from "@/lib/seo";
import { getCzechMonthYear } from "@/lib/offer-seo";
import { sanitizeCodeFromCopy } from "@/lib/promo-display";

export const revalidate = 86400;

interface ComparisonExternalGuide {
  badge: string;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}

const COMPARISON_PRAKTIKATOR_GUIDES: Record<string, ComparisonExternalGuide> = {
  "airbnb-vs-booking": {
    badge: "Realitní kalkulace",
    title: "Vyplatí se krátkodobý pronájem přes Airbnb/Booking, nebo dlouhodobý nájem?",
    description:
      "Krátkodobý pronájem mívá vyšší hrubý příjem za noc, ale zároveň vyžaduje vyšší náklady na úklid, správu, energie a poplatky platformám. Porovnejte si čistý roční výnos pro vaši nemovitost v ",
    href: "https://praktikator.cz/nemovitosti/kalkulacky/kalkulacka-dlouhodobeho-vs-kratkodobeho-pronajmu/",
    linkLabel: "kalkulačce dlouhodobého vs. krátkodobého pronájmu na Praktikátor.cz",
  },
  "investown-vs-roier": {
    badge: "Srovnání s přímou koupí bytu",
    title: "Crowdfunding (8–10 % p.a.) vs. koupě vlastního investičního bytu",
    description:
      "Zvažujete, zda investovat menší částky do úvěrů zajištěných nemovitostmi, nebo koupit vlastní byt na pronájem? Čistý výnos po započtení daní, oprav a neobsazenosti si můžete ověřit v ",
    href: "https://praktikator.cz/nemovitosti/kalkulacky/vynosnost-investicniho-bytu/",
    linkLabel: "kalkulačce výnosnosti investičního bytu na Praktikátor.cz",
  },
  "investown-vs-rondainvest": {
    badge: "Srovnání s přímou koupí bytu",
    title: "Porovnejte výnos nemovitostního crowdfundingu s vlastním pronájmem",
    description:
      "Před rozložením kapitálu mezi Investown a Ronda Invest si můžete spočítat, jakého reálného ročního zhodnocení dosahuje klasický investiční byt po odečtení všech nákladů v ",
    href: "https://praktikator.cz/nemovitosti/kalkulacky/cisty-vynos-z-pronajmu/",
    linkLabel: "kalkulačce čistého výnosu z pronájmu na Praktikátor.cz",
  },
  "roier-vs-rondainvest": {
    badge: "Srovnání s vlastním bytem",
    title: "Chcete vědět, jak vychází čistý výnos z pronájmu nemovitosti?",
    description:
      "Výnosy zajištěných úvěrů kolem 8–10 % p.a. vyniknou při srovnání s čistou nájemní výnosností v krajských městech — přesné cash flow si nasimulujete v ",
    href: "https://praktikator.cz/nemovitosti/kalkulacky/kalkulacka-cash-flow-nemovitosti/",
    linkLabel: "kalkulačce cash flow nemovitosti na Praktikátor.cz",
  },
  "portu-vs-patria-finance": {
    badge: "Metodika ETF & inflace",
    title: "Kolik vám dlouhodobě ukrojí poplatky ETF a inflace?",
    description:
      "U desetiletého investičního horizontu dělá rozdíl 0,5 % na ročním poplatku desítky tisíc korun. Podrobný rozbor najdete v návodu ",
    href: "https://praktikator.cz/finance/navody/jak-ochranit-uspory-pred-inflaci-a-poplatky-etf/",
    linkLabel: "Jak ochránit úspory před inflací a poplatky ETF na Praktikátor.cz",
  },
  "portu-vs-trading-212": {
    badge: "Metodika ETF & DIP",
    title: "Složené úročení a vliv 0% komisí vs. daňový odpočet DIP",
    description:
      "Podívejte se na rozdíl ve složeném úročení při 0% poplatku a s daňovým zvýhodněním DIP v ",
    href: "https://praktikator.cz/finance/kalkulacky/kalkulacka-investic/",
    linkLabel: "investiční kalkulačce na Praktikátor.cz",
  },
  "portu-vs-direct-fondee-cz": {
    badge: "Metodika ETF & inflace",
    title: "Dlouhodobé ETF investování a ochrana úspor před inflací",
    description:
      "Spočítejte si dopad průběžných poplatků a inflace na horizontu 10–30 let v průvodci ",
    href: "https://praktikator.cz/finance/navody/jak-ochranit-uspory-pred-inflaci-a-poplatky-etf/",
    linkLabel: "Jak ochránit úspory před inflací a poplatky ETF na Praktikátor.cz",
  },
  "patria-finance-vs-trading-212": {
    badge: "Složené úročení ETF",
    title: "Modelový výpočet dlouhodobého portfolia v ETF",
    description:
      "Porovnejte si dopad pravidelného měsíčního investování a poplatků za nákup v ",
    href: "https://praktikator.cz/finance/kalkulacky/kalkulacka-slozeneho-uroceni/",
    linkLabel: "kalkulačce složeného úročení na Praktikátor.cz",
  },
  "investown-vs-portu": {
    badge: "Nemovitosti vs. akcie",
    title: "Porovnání měsíčního cash flow z nemovitostí s dlouhodobými ETF",
    description:
      "Pokud zvažujete i přímou koupi bytu místo crowdfundingu nebo ETF, čistý výnos z pronájmu si ověříte v ",
    href: "https://praktikator.cz/nemovitosti/kalkulacky/vynosnost-investicniho-bytu/",
    linkLabel: "kalkulačce výnosnosti investičního bytu na Praktikátor.cz",
  },
  "wolt-kuryr-vs-foodora-kuryr": {
    badge: "Daně & náklady kurýra",
    title: "Jízda na IČO vs. flotila: kolik reálně odvedete jako OSVČ?",
    description:
      "Pokud uvažujete o rozvozu na vlastní živnostenský list (60% výdajový paušál), čistý příjem po odečtení zdravotního, sociálního pojištění a daně si spočítáte v ",
    href: "https://praktikator.cz/finance/kalkulacky/kalkulacka-osvc/",
    linkLabel: "OSVČ kalkulačce daní a odvodů na Praktikátor.cz",
  },
};

interface Props {
  params: Promise<{ slug: string }>;
}

const getComparisonOffers = cache(async (slug: string) => {
  const parts = slug.split("-vs-");
  if (parts.length !== 2) return null;

  const [slugA, slugB] = parts;
  const [offerA, offerB] = await Promise.all([
    prisma.offer.findUnique({
      where: { slug: slugA },
      include: { category: true },
    }),
    prisma.offer.findUnique({
      where: { slug: slugB },
      include: { category: true },
    }),
  ]);

  if (!offerA || !offerB || !offerA.active || !offerB.active) return null;
  return { offerA, offerB };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const pair = await getComparisonOffers(slug);
  if (!pair) return {};

  const { offerA, offerB } = pair;
  const shortA = offerA.name.replace(/\s+(Chytrý účet|běžný účet|Partner|Hostitel)$/i, "");
  const shortB = offerB.name.replace(/\s+(Chytrý účet|běžný účet|Partner|Hostitel)$/i, "");
  const rawTitle = `${shortA} vs. ${shortB}: Srovnání 2026`;
  const title = rawTitle.length > 51 ? `${shortA} vs. ${shortB} (2026)` : rawTitle;
  const description = `Porovnání ${shortA} a ${shortB} v roce 2026. Zjistěte, kde získáte vyšší bonus, lepší podmínky, nižší poplatky a ověřené výhody.`;
  const canonical = buildCanonical(`/porovnani/${slug}`);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: `${title} | ZISKLY`,
      description,
      images: [{ url: `${canonical}/opengraph-image`, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ZISKLY`,
      description,
      images: [`${canonical}/opengraph-image`],
    },
  };
}

export async function generateStaticParams() {
  return CURATED_COMPARISONS.map((c) => ({ slug: c.slug }));
}

export default async function PorovnaniSlugPage({ params }: Props) {
  const { slug } = await params;
  const pair = await getComparisonOffers(slug);
  if (!pair) notFound();

  const { offerA, offerB } = pair;
  const baseUrl = getBaseUrl();
  const pageUrl = buildCanonical(`/porovnani/${slug}`);

  const faqItems = [
    {
      question: `Co je výhodnější v roce 2026: ${offerA.name} nebo ${offerB.name}?`,
      answer: `${offerA.name} vyniká především nabídkou „${offerA.bonus || offerA.shortDescription}“, zatímco ${offerB.name} boduje díky „${offerB.bonus || offerB.shortDescription}“. Obě služby patří k prověřeným řešením a nic nebrání využít je i současně.`,
    },
    {
      question: `Jaký bonus nabízí ${offerA.name} oproti ${offerB.name}?`,
      answer: `U ${offerA.name} aktuálně získáte: ${offerA.bonus || "standardní zvýhodněnou nabídku"}. U ${offerB.name} je aktuálně k dispozici: ${offerB.bonus || "standardní zvýhodněná nabídka"}.`,
    },
  ];

  const otherComparisons = CURATED_COMPARISONS.filter((c) => c.slug !== slug).slice(0, 4);
  const externalGuide = COMPARISON_PRAKTIKATOR_GUIDES[slug];
  const curatedMeta = CURATED_COMPARISONS.find((c) => c.slug === slug);
  const { lower: monthYearLower } = getCzechMonthYear();
  const latestUpdatedIso = new Date(
    Math.max(offerA.updatedAt.getTime(), offerB.updatedAt.getTime())
  ).toISOString();
  const safeDesc = curatedMeta
    ? sanitizeCodeFromCopy(
        sanitizeCodeFromCopy(curatedMeta.description, offerA.partnerNetwork === "direct" ? null : offerA.promoCode),
        offerB.partnerNetwork === "direct" ? null : offerB.promoCode
      )
    : `Srovnání ${offerA.name} a ${offerB.name} pro ${monthYearLower}.`;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${pageUrl}#webpage`,
              url: pageUrl,
              name: `${offerA.name} vs. ${offerB.name}: Srovnání 2026`,
              description: safeDesc,
              inLanguage: "cs-CZ",
              dateModified: latestUpdatedIso,
              author: getFounderPersonSchema(baseUrl),
              isPartOf: { "@id": `${baseUrl}/#website` },
              breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
              hasPart: { "@id": `${pageUrl}#faq` },
              speakable: {
                "@type": "SpeakableSpecification",
                cssSelector: [".geo-answer-capsule"],
              },
            },
            {
              "@type": "BreadcrumbList",
              "@id": `${pageUrl}#breadcrumb`,
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "ZISKLY", item: `${baseUrl}/` },
                { "@type": "ListItem", position: 2, name: "Srovnání", item: `${baseUrl}/porovnani` },
                { "@type": "ListItem", position: 3, name: `${offerA.name} vs. ${offerB.name}`, item: pageUrl },
              ],
            },
            {
              "@type": "FAQPage",
              "@id": `${pageUrl}#faq`,
              inLanguage: "cs-CZ",
              mainEntity: faqItems.map((f) => ({
                "@type": "Question",
                name: f.question,
                acceptedAnswer: { "@type": "Answer", text: f.answer },
              })),
            },
          ],
        }}
      />

      <Breadcrumbs
        items={[
          { label: "Srovnání", href: "/porovnani" },
          { label: `${offerA.name} vs. ${offerB.name}` },
        ]}
      />

      <header className="max-w-3xl mb-10">
        <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 mb-3">
          {offerA.category.name}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
          {offerA.name} vs. {offerB.name}
        </h1>
        <p className="geo-answer-capsule mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
          {`V přímém srovnání (${monthYearLower}) nabízí ${offerA.name} benefit „${sanitizeCodeFromCopy(offerA.bonus || offerA.shortDescription, offerA.partnerNetwork === "direct" ? null : offerA.promoCode)}“${offerA.rating ? ` (hodnocení ${offerA.rating.toFixed(1)}/5)` : ""}, zatímco ${offerB.name} přináší „${sanitizeCodeFromCopy(offerB.bonus || offerB.shortDescription, offerB.partnerNetwork === "direct" ? null : offerB.promoCode)}“${offerB.rating ? ` (${offerB.rating.toFixed(1)}/5)` : ""}. Obě ověřené nabídky lze sjednat online přes ZISKLY.cz.`}
        </p>
      </header>

      {/* Side-by-side Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
        {[offerA, offerB].map((offer) => (
          <div
            key={offer.slug}
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-between shadow-xs"
          >
            <div>
              <div className="flex items-center gap-4 mb-4">
                <OfferLogo logo={offer.logo} name={offer.name} size="comparison" fallback="plain" />
                <div>
                  <h2 className="text-2xl font-bold text-navy">{offer.name}</h2>
                  <div className="flex items-center gap-2 mt-1">
                    {offer.rating && (
                      <span className="text-sm font-semibold text-amber-600">
                        ★ {offer.rating.toFixed(1)} / 5
                      </span>
                    )}
                    {offer.verified && (
                      <span className="inline-flex items-center gap-1 text-xs text-green-dark">
                        ✓ Ověřeno
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <p className="text-sm text-slate-600 mb-6">{offer.shortDescription}</p>

              {offer.bonus && (
                <div className="rounded-xl bg-green/10 border border-green/20 p-4 mb-4">
                  <span className="text-xs font-semibold text-green-dark uppercase tracking-wider block mb-1">
                    Hlavní výhoda / Bonus
                  </span>
                  <span className="text-base font-bold text-navy">{offer.bonus}</span>
                </div>
              )}

              {offer.promoCode && (
                <div className="mb-6">
                  <CopyCodeButton code={offer.promoCode} offerSlug={offer.slug} size="sm" />
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-100">
              <CtaButton
                href={`/go/${offer.trackingSlug}`}
                size="md"
                className="w-full"
                gaOfferSlug={offer.slug}
                gaLocation="comparison_card"
              >
                {offer.ctaLabel || `Získat ${offer.name}`}
              </CtaButton>
              <Link
                href={`/nabidky/${offer.slug}`}
                className="block text-center text-xs text-slate-500 hover:text-navy font-medium py-1"
              >
                Přečíst celou recenzi a FAQ →
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Comparison Table (Desktop) + Stacked Cards (Mobile) */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden mb-14 shadow-xs">
        <div className="p-5 sm:p-6 border-b border-slate-100">
          <h2 className="text-xl font-bold text-navy">Detailní porovnání parametrů</h2>
        </div>

        {/* Mobile stacked comparison */}
        <div className="md:hidden divide-y divide-slate-100">
          <div className="p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Hlavní bonus / výhoda
            </h3>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-500">{offerA.name}</p>
              <p className="mt-0.5 text-sm font-bold text-green-dark">{offerA.bonus || "—"}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-500">{offerB.name}</p>
              <p className="mt-0.5 text-sm font-bold text-green-dark">{offerB.bonus || "—"}</p>
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Promo / Doporučovací kód
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-500 truncate">{offerA.name}</p>
                <p className="mt-1 font-mono text-sm font-bold text-navy">{offerA.promoCode || "Bez kódu"}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-500 truncate">{offerB.name}</p>
                <p className="mt-1 font-mono text-sm font-bold text-navy">{offerB.promoCode || "Bez kódu"}</p>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Hodnocení redakce
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-500 truncate">{offerA.name}</p>
                <p className="mt-1 text-sm font-bold text-navy">
                  {offerA.rating ? `★ ${offerA.rating.toFixed(1)} / 5` : "Ověřeno"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-semibold text-slate-500 truncate">{offerB.name}</p>
                <p className="mt-1 text-sm font-bold text-navy">
                  {offerB.rating ? `★ ${offerB.rating.toFixed(1)} / 5` : "Ověřeno"}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Hlavní výhody
            </h3>
            {[offerA, offerB].map((item) => (
              <div key={item.slug} className="rounded-xl bg-slate-50 p-3.5">
                <p className="text-xs font-bold text-navy mb-2">{item.name}</p>
                <ul className="space-y-1.5">
                  {item.pros.slice(0, 4).map((p, i) => (
                    <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5 leading-relaxed">
                      <span className="text-green font-bold shrink-0">✓</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Na co si dát pozor
            </h3>
            {[offerA, offerB].map((item) => (
              <div key={item.slug} className="rounded-xl bg-slate-50 p-3.5">
                <p className="text-xs font-bold text-navy mb-2">{item.name}</p>
                <ul className="space-y-1.5">
                  {item.cons.slice(0, 3).map((c, i) => (
                    <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5 leading-relaxed">
                      <span className="text-red-400 font-bold shrink-0">✕</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Desktop 3-column table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
              <tr>
                <th className="p-4 sm:px-6 w-1/4 font-semibold">Parametr</th>
                <th className="p-4 sm:px-6 w-[37.5%] font-semibold text-navy">{offerA.name}</th>
                <th className="p-4 sm:px-6 w-[37.5%] font-semibold text-navy">{offerB.name}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="p-4 sm:px-6 font-medium text-slate-500">Hlavní bonus / výhoda</td>
                <td className="p-4 sm:px-6 font-semibold text-green-dark">{offerA.bonus || "—"}</td>
                <td className="p-4 sm:px-6 font-semibold text-green-dark">{offerB.bonus || "—"}</td>
              </tr>
              <tr>
                <td className="p-4 sm:px-6 font-medium text-slate-500">Promo / Doporučovací kód</td>
                <td className="p-4 sm:px-6 font-mono font-bold text-navy">{offerA.promoCode || "Bez kódu"}</td>
                <td className="p-4 sm:px-6 font-mono font-bold text-navy">{offerB.promoCode || "Bez kódu"}</td>
              </tr>
              <tr>
                <td className="p-4 sm:px-6 font-medium text-slate-500">Hodnocení redakce</td>
                <td className="p-4 sm:px-6 font-medium text-navy">
                  {offerA.rating ? `★ ${offerA.rating.toFixed(1)} / 5` : "Ověřeno"}
                </td>
                <td className="p-4 sm:px-6 font-medium text-navy">
                  {offerB.rating ? `★ ${offerB.rating.toFixed(1)} / 5` : "Ověřeno"}
                </td>
              </tr>
              <tr>
                <td className="p-4 sm:px-6 font-medium text-slate-500">Hlavní výhody</td>
                <td className="p-4 sm:px-6">
                  <ul className="space-y-1.5">
                    {offerA.pros.slice(0, 4).map((p, i) => (
                      <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                        <span className="text-green font-bold">✓</span> {p}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="p-4 sm:px-6">
                  <ul className="space-y-1.5">
                    {offerB.pros.slice(0, 4).map((p, i) => (
                      <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                        <span className="text-green font-bold">✓</span> {p}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
              <tr>
                <td className="p-4 sm:px-6 font-medium text-slate-500">Na co si dát pozor</td>
                <td className="p-4 sm:px-6">
                  <ul className="space-y-1.5">
                    {offerA.cons.slice(0, 3).map((c, i) => (
                      <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                        <span className="text-red-400 font-bold">✕</span> {c}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="p-4 sm:px-6">
                  <ul className="space-y-1.5">
                    {offerB.cons.slice(0, 3).map((c, i) => (
                      <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                        <span className="text-red-400 font-bold">✕</span> {c}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {externalGuide && (
        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 mb-14 max-w-4xl">
          <span className="inline-flex items-center rounded-full bg-green/15 px-2.5 py-0.5 text-[11px] font-bold text-green-dark mb-2">
            🧮 {externalGuide.badge}
          </span>
          <h2 className="text-lg font-extrabold text-navy mb-1.5">{externalGuide.title}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {externalGuide.description}
            <a
              href={externalGuide.href}
              target="_blank"
              rel="noopener"
              className="font-semibold text-green-dark hover:text-green underline underline-offset-2"
            >
              {externalGuide.linkLabel}
            </a>
            .
          </p>
        </section>
      )}

      <div className="max-w-3xl mb-14">
        <Faq items={faqItems} title="Často kladené otázky k tomuto srovnání" />
      </div>

      {/* Other Comparisons */}
      <nav aria-label="Další srovnání" className="mb-12 pt-10 border-t border-slate-100">
        <h2 className="text-lg font-bold text-navy mb-4">Další populární srovnání</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {otherComparisons.map((item) => (
            <Link
              key={item.slug}
              href={`/porovnani/${item.slug}`}
              className="rounded-xl border border-slate-200 bg-white p-4 hover:border-green/35 transition-colors"
            >
              <span className="text-[11px] font-medium text-slate-400">{item.category}</span>
              <p className="mt-1 text-sm font-bold text-navy hover:text-green-dark">{item.title}</p>
            </Link>
          ))}
        </div>
      </nav>

      <div className="max-w-2xl">
        <AffiliateDisclosure />
      </div>
    </div>
  );
}
