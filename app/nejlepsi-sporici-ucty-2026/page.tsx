import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CtaButton } from "@/components/cta-button";
import { CopyCodeButton } from "@/components/copy-code-button";
import { Faq } from "@/components/faq";
import { AffiliateDisclosure } from "@/components/affiliate-disclosure";
import { JsonLd } from "@/components/json-ld";
import { buildCanonical, getBaseUrl } from "@/lib/seo";

export const revalidate = 86400;

const canonical = buildCanonical("/nejlepsi-sporici-ucty-2026");

export const metadata: Metadata = {
  title: "Nejlepší spořicí účty 2026 – srovnání úroků a bonusů",
  description:
    "Aktuální srovnání spořicích účtů v ČR pro rok 2026: mBank mSpořicí účet Plus až 4,41 % p.a., Raiffeisenbank, Air Bank i výpočet čistého úroku po 15% dani.",
  alternates: { canonical },
  openGraph: {
    type: "website",
    url: canonical,
    title: "Nejlepší spořicí účty 2026 – srovnání úroků a bonusů | ZISKLY",
    description:
      "Který spořicí účet nabízí v roce 2026 nejvyšší úrok a bonus k založení? Přehledné porovnání podmínek, limitů i čistého výnosu po dani.",
    images: [{ url: `${getBaseUrl()}/opengraph-image`, width: 1200, height: 630 }],
  },
};

const SAVINGS_SLUGS = [
  "mbank-sporici-ucet",
  "raiffeisenbank",
  "air-bank",
  "mbank",
  "revolut",
];

const savingsComparisonFaqs = [
  {
    question: "Který spořicí účet má v roce 2026 nejvýhodnější úrok k novému účtu?",
    answer:
      "Mezi nejzajímavější nabídky pro nové klienty patří mBank mKonto + mSpořicí účet Plus se zvýhodněnou sazbou až 4,41 % p.a. (akce platí do 31. 1. 2027), a také kombinace Raiffeisenbank Chytrého účtu s bonusem až 3 000 Kč za založení online a spořením zdarma.",
  },
  {
    question: "Kolik je skutečný čistý výnos na spořicím účtu po zdanění?",
    answer:
      "Všechny úroky ze spořicích účtů v ČR podléhají automatické 15% srážkové dani, kterou odvádí přímo banka. Například sazba 4,41 % p.a. odpovídá čistému výnosu zhruba 3,75 % ročně — ze 100 000 Kč tak po zdanění získáte přibližně 3 749 Kč za rok. Přesnou částku pro váš vklad spočítáte v naší kalkulačce spořicího účtu.",
  },
  {
    question: "Jsou peníze na spořicím účtu v ČR bezpečně pojištěné?",
    answer:
      "Ano. Vklady u všech bank s českou nebo evropskou bankovní licencí (včetně mBank, Raiffeisenbank, Air Bank i Revolut Bank UAB) jsou ze zákona pojištěny do výše 100 000 EUR (cca 2,5 mil. Kč) na osobu a banku.",
  },
  {
    question: "Na jaké podmínky si dát u spořicích účtů pozor?",
    answer:
      "Banky často podmiňují nejvyšší úrokovou sazbu pravidelnou aktivitou — nejčastěji 3 až 5 platbami kartou měsíčně, případně limitují maximální úročenou částku (např. do 500 000 Kč). Vždy si také ověřte, zda jde o dočasnou promo sazbu, nebo dlouhodobý standardní úrok.",
  },
  {
    question: "Kdy už se místo spořicího účtu vyplatí investice nebo DIP?",
    answer:
      "Na spořicím účtu má smysl držet pohotovostní rezervu na 3 až 6 měsíců výdajů a peníze, které budete potřebovat během 1–2 let. Úspory s horizontem 3 a více let dlouhodobě lépe ochrání před inflací ETF, dluhopisy/úvěry zajištěné nemovitostmi nebo daňově zvýhodněný DIP.",
  },
];

export default async function NejlepsiSporiciUctyPage() {
  const rawOffers = await prisma.offer.findMany({
    where: { active: true, slug: { in: SAVINGS_SLUGS } },
  });

  // Seřadíme podle priority v SAVINGS_SLUGS (mSpořicí účet Plus první)
  const orderMap = new Map(SAVINGS_SLUGS.map((slug, idx) => [slug, idx]));
  const savingsOffers = [...rawOffers].sort(
    (a, b) => (orderMap.get(a.slug) ?? 99) - (orderMap.get(b.slug) ?? 99)
  );

  const baseUrl = getBaseUrl();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Nejlepší spořicí účty 2026 – srovnání úroků a bonusů",
          url: canonical,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: savingsOffers.length,
            itemListElement: savingsOffers.map((o, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              name: o.name,
              url: `${baseUrl}/nabidky/${o.slug}`,
            })),
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "ZISKLY", item: `${baseUrl}/` },
            { "@type": "ListItem", position: 2, name: "Banky & Účty", item: `${baseUrl}/kategorie/banky` },
            { "@type": "ListItem", position: 3, name: "Nejlepší spořicí účty 2026", item: canonical },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: savingsComparisonFaqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }}
      />

      <Breadcrumbs
        items={[
          { label: "Banky & Účty", href: "/kategorie/banky" },
          { label: "Nejlepší spořicí účty 2026" },
        ]}
      />

      <header className="max-w-3xl mb-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-green/15 px-3 py-1 text-xs font-bold text-green-dark mb-3">
          📈 Srovnání spořicích účtů 2026
        </span>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy tracking-tight">
          Nejlepší spořicí účty 2026: srovnání úroků a bonusů
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
          Přehledné porovnání nejvýhodnějších spořicích a běžných účtů v ČR pro rok 2026 — bez
          poplatků za vedení, s pojištěním vkladů do 100 000 EUR a aktuálními vstupními bonusy.
        </p>
      </header>

      {/* Comparison Table */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs mb-12">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-5 py-4 font-bold">Banka / Spořicí produkt</th>
                <th className="px-5 py-4 font-bold">Aktuální úrok / bonus</th>
                <th className="px-5 py-4 font-bold">Kód</th>
                <th className="px-5 py-4 font-bold">Hodnocení</th>
                <th className="px-5 py-4 font-bold text-right">Akce</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {savingsOffers.map((offer) => (
                <tr key={offer.slug} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-4">
                    <Link
                      href={`/nabidky/${offer.slug}`}
                      className="font-bold text-navy hover:text-green-dark transition-colors block"
                    >
                      {offer.name}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5 max-w-sm line-clamp-1">
                      {offer.shortDescription}
                    </p>
                  </td>
                  <td className="px-5 py-4 font-semibold text-green-dark">
                    {offer.bonus || "Účet zdarma"}
                  </td>
                  <td className="px-5 py-4">
                    {offer.promoCode ? (
                      <CopyCodeButton code={offer.promoCode} offerSlug={offer.slug} size="sm" />
                    ) : (
                      <span className="text-xs text-slate-400">Přes odkaz</span>
                    )}
                  </td>
                  <td className="px-5 py-4 font-bold text-amber-600 whitespace-nowrap">
                    {offer.rating ? `★ ${offer.rating.toFixed(1)}` : "Ověřeno"}
                  </td>
                  <td className="px-5 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/nabidky/${offer.slug}`}
                        className="text-xs font-semibold text-slate-500 hover:text-navy"
                      >
                        Detail
                      </Link>
                      <CtaButton
                        href={`/go/${offer.trackingSlug}`}
                        size="sm"
                        gaOfferSlug={offer.slug}
                        gaCategory="banky"
                        gaLocation="savings_comparison_table"
                      >
                        Založit
                      </CtaButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Editorial Guide + Calculator CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-14">
        <div className="lg:col-span-2 prose">
          <h2>Jak vybrat nejlepší spořicí účet v roce 2026</h2>
          <p>
            Při srovnání spořicích účtů v Česku nerozhoduje jen samotné procento v reklamě, ale{" "}
            <strong>čistý výnos po 15% srážkové dani</strong>, výše úročeného limitu a případný{" "}
            <strong>vstupní bonus za založení účtu</strong>. Právě kombinace slušného úroku a
            finančního bonusu dokáže v prvním roce zvednout celkové zhodnocení rezervy o několik
            procentních bodů navíc.
          </p>
          <h3>Na co si dát při porovnání spořicích účtů pozor</h3>
          <ul>
            <li>
              <strong>Podmínky aktivity:</strong> Řada bank podmiňuje nejvyšší sazbu 3–5 platbami
              kartou měsíčně nebo minimálním příchozím příjmem. Pokud podmínku nesplníte, sazba
              může spadnout k nule.
            </li>
            <li>
              <strong>Horní limit vkladu:</strong> Zvýhodněný úrok často platí jen do určité částky
              (např. 250 000 Kč nebo 500 000 Kč). Vyšší rezervu se vyplatí rozdělit mezi dvě banky.
            </li>
            <li>
              <strong>Srážková daň 15 %:</strong> Každý připsaný úrok banka automaticky zdaní
              15 %. Přesnou částku v čistém si můžete hned ověřit v naší{" "}
              <Link href="/nastroje/kalkulacka-sporiciho-uctu">
                kalkulačce spořicího účtu 2026
              </Link>
              , případně si v{" "}
              <a
                href="https://praktikator.cz/finance/kalkulacky/kalkulacka-sporeni/"
                target="_blank"
                rel="noopener"
              >
                rozšířené kalkulačce spoření na Praktikátor.cz
              </a>{" "}
              nasimulovat i reálné znehodnocení úspor inflací v čase.
            </li>
            <li>
              <strong>Kombinace se vstupním bonusem:</strong> U vybraných účtů získáte navíc
              jednorázovou odměnu 1 000 až 3 000 Kč — podívejte se na přehled{" "}
              <Link href="/nejlepsi-bankovni-bonusy-2026">nejlepších bankovních bonusů 2026</Link>.
            </li>
          </ul>
          <h3>Kdy spořicí účet nestačí?</h3>
          <p>
            Spořicí účet je ideální pro likvidní pohotovostní rezervu (3–6 měsíčních výdajů). Pokud
            odkládáte peníze na 3 a více let, podívejte se také na{" "}
            <Link href="/investicni-bonusy-2026">ověřené investiční platformy s bonusem 2026</Link>{" "}
            (např. ETF portfolia, DIP nebo úvěry zajištěné nemovitostmi s výnosem kolem 8–10 % p.a.).
          </p>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl bg-navy text-white p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-green mb-2">
              🧮 Kalkulačka čistého úroku
            </p>
            <h3 className="text-lg font-bold mb-2">Spočítejte si výnos po 15% dani</h3>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Zadejte svůj vklad, úrokovou sazbu a měsíční odkládání — okamžitě uvidíte čistý úrok
              po zdanění i efekt složeného úročení.
            </p>
            <Link
              href="/nastroje/kalkulacka-sporiciho-uctu"
              className="inline-flex w-full items-center justify-center rounded-xl bg-green px-4 py-2.5 text-sm font-bold text-navy hover:bg-green-light transition-colors"
            >
              Otevřít kalkulačku spoření →
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Související srovnání a duely
            </p>
            <ul className="space-y-2 text-sm font-semibold text-navy">
              <li>
                <Link href="/nejlepsi-bankovni-bonusy-2026" className="hover:text-green-dark">
                  Nejlepší bankovní bonusy 2026 →
                </Link>
              </li>
              <li>
                <Link href="/porovnani/raiffeisenbank-vs-mbank" className="hover:text-green-dark">
                  Raiffeisenbank vs. mBank →
                </Link>
              </li>
              <li>
                <Link href="/porovnani/mbank-vs-air-bank" className="hover:text-green-dark">
                  mBank vs. Air Bank →
                </Link>
              </li>
              <li>
                <Link href="/investicni-bonusy-2026" className="hover:text-green-dark">
                  Investiční bonusy a platformy 2026 →
                </Link>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      <div className="max-w-3xl mb-12">
        <Faq items={savingsComparisonFaqs} title="Časté dotazy ke spořicím účtům 2026" />
      </div>

      <div className="max-w-3xl">
        <AffiliateDisclosure />
      </div>
    </div>
  );
}
