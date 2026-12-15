import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { OfferLogo } from "@/components/offer-logo";
import { CtaButton } from "@/components/cta-button";
import { Faq } from "@/components/faq";
import { AffiliateDisclosure } from "@/components/affiliate-disclosure";
import { JsonLd } from "@/components/json-ld";
import { buildCanonical, getBaseUrl } from "@/lib/seo";

export const revalidate = 86400;

const canonical = buildCanonical("/srovnani-rychlych-pujcek-2026");

export const metadata: Metadata = {
  title: "Srovnání rychlých půjček 2026: online vyřízení a cashback až 950 Kč",
  description:
    "Aktuální srovnání ověřených rychlých a bankovních půjček v ČR pro rok 2026: Zonky, Raiffeisenbank, Home Credit (cashback 950 Kč), Flexifin (870 Kč), Provident, Razdvapujcka a Acema.",
  alternates: { canonical },
  openGraph: {
    type: "website",
    url: canonical,
    title: "Srovnání rychlých půjček 2026 | ZISKLY",
    description:
      "Porovnejte licencované bankovní i rychlé online půjčky v ČR: rozsah částek, rychlost vyřízení, výhody a férový ZISKLY cashback až 950 Kč.",
    images: [{ url: `${getBaseUrl()}/opengraph-image`, width: 1200, height: 630 }],
  },
};

interface LoanMeta {
  slug: string;
  type: string;
  amountRange: string;
  speed: string;
  highlight: string;
  badge?: string;
}

const LOAN_SPECS: LoanMeta[] = [
  {
    slug: "zonky-pujcka",
    type: "Bankovní online (Air Bank)",
    amountRange: "5 000 – 1 500 000 Kč",
    speed: "Online do 15 minut",
    highlight: "Nízký úrok, předčasné splacení zdarma",
    badge: "Nejoblíbenější",
  },
  {
    slug: "raiffeisenbank-pujcka",
    type: "Bankovní půjčka",
    amountRange: "5 000 – 1 200 000 Kč",
    speed: "Online přes BankID",
    highlight: "Úrok od 4,8 % p.a. · 3 měsíce bez úroků",
    badge: "Nejnižší úrok",
  },
  {
    slug: "home-credit",
    type: "Flexibilní půjčka / konsolidace",
    amountRange: "10 000 – 250 000 Kč",
    speed: "Online téhož dne",
    highlight: "Možnost měnit splátky + konsolidace",
    badge: "Nejvyšší fixní cashback",
  },
  {
    slug: "flexifin",
    type: "Rychlá nebankovní online",
    amountRange: "1 000 – 30 000 Kč",
    speed: "Schválení do pár minut",
    highlight: "100 % digitální žádost pro nové klienty",
  },
  {
    slug: "provident",
    type: "Nebankovní (účet i hotovost)",
    amountRange: "6 000 – 170 000 Kč",
    speed: "Převod i doručení domů",
    highlight: "Pevná splátka, 25+ let na trhu, licence ČNB",
  },
  {
    slug: "razdvapujcka",
    type: "Střednědobá online půjčka",
    amountRange: "10 000 – 250 000 Kč",
    speed: "Online bez papírování",
    highlight: "Procentuální cashback 2,1 % z výše úvěru",
  },
  {
    slug: "acema",
    type: "Úvěr se zástavou nemovitosti",
    amountRange: "100 000 – 10 000 000 Kč",
    speed: "Individuální posouzení",
    highlight: "Splatnost až 20 let, i pro OSVČ a firmy",
  },
];

const loanFaqs = [
  {
    question: "Jaký je rozdíl mezi bankovní a rychlou nebankovní půjčkou?",
    answer:
      "Bankovní půjčky (např. Zonky nebo Raiffeisenbank) mají zpravidla výrazně nižší úrok a RPSN, ale přísnější posuzování bonity a registrů. Rychlé nebankovní půjčky (Flexifin, Provident, Razdvapujcka) bývají schválené během několika minut s jednodušším procesem, ale je nutné pečlivě hlídat celkové RPSN a půjčovat si jen nezbytnou částku.",
  },
  {
    question: "Jak funguje ZISKLY cashback u vybraných půjček?",
    answer:
      "U partnerů s povoleným cashbackem (Zonky až 1,25 %, Home Credit 950 Kč, Flexifin 870 Kč, Provident až 700 Kč, Razdvapujcka 2,1 %) se stačí před proklikem přihlásit do svého účtu ZISKLY.cz. Po schválení a reálném načerpání půjčky vám připíšeme uvedenou cashback odměnu přímo do peněženky (výplata na bankovní účet od 250 Kč).",
  },
  {
    question: "Co musím před sjednáním půjčky vždy zkontrolovat?",
    answer:
      "Vždy sledujte především RPSN (roční procentní sazbu nákladů), celkovou zaplacenou částku, poplatky za předčasné splacení a zda má poskytovatel platnou licenci České národní banky (ČNB). Všichni poskytovatelé v našem přehledu v ČR legálně působí.",
  },
  {
    question: "Kde si mohu předem spočítat přesnou měsíční splátku?",
    answer:
      "Využijte naši bezplatnou Kalkulačku půjčky a refinancování v sekci Nástroje (/nastroje/kalkulacka-pujcky), která vám okamžitě ukáže měsíční splátku, celkové přeplacení i úsporu při konsolidaci.",
  },
  {
    question: "Je možné přes ZISKLY sloučit (konsolidovat) stávající půjčky?",
    answer:
      "Ano! Home Credit nabízí samostatnou akci na konsolidaci stávajících půjček, kreditních karet a kontokorentů do jedné splátky — a rovněž se na ni vztahuje ZISKLY cashback 950 Kč.",
  },
];

export default async function SrovnaniRychlychPujcekPage() {
  const slugs = LOAN_SPECS.map((s) => s.slug);
  const dbOffers = await prisma.offer.findMany({
    where: { slug: { in: slugs }, active: true },
  });

  const bySlug = new Map(dbOffers.map((o) => [o.slug, o]));
  const rows = LOAN_SPECS.map((spec) => ({
    spec,
    offer: bySlug.get(spec.slug),
  })).filter((r): r is { spec: LoanMeta; offer: (typeof dbOffers)[number] } =>
    Boolean(r.offer)
  );

  const baseUrl = getBaseUrl();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Srovnání rychlých půjček 2026",
          url: canonical,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: rows.length,
            itemListElement: rows.map((r, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              name: r.offer.name,
              url: `${baseUrl}/nabidky/${r.offer.slug}`,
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
            {
              "@type": "ListItem",
              position: 2,
              name: "Investice & Finance",
              item: `${baseUrl}/kategorie/finance`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: "Srovnání rychlých půjček 2026",
              item: canonical,
            },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: loanFaqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }}
      />

      <Breadcrumbs
        items={[
          { label: "Investice & Finance", href: "/kategorie/finance" },
          { label: "Srovnání rychlých půjček 2026" },
        ]}
      />

      {/* Header */}
      <header className="max-w-3xl mb-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-green/15 px-3 py-1 text-xs font-bold text-green-dark mb-3">
          💳 Přehledné srovnání 2026 · Licencovaní poskytovatelé
        </span>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy tracking-tight">
          Srovnání rychlých půjček 2026
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
          Porovnali jsme ověřené bankovní i rychlé online půjčky v ČR. Podívejte se na rozsah částek, rychlost vyřízení a využijte u vybraných partnerů férový{" "}
          <strong className="text-navy">ZISKLY cashback až 950 Kč (nebo až 2,1 %)</strong>.
        </p>
      </header>

      {/* Top 3 Quick Picks */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
        <div className="rounded-2xl border border-green/30 bg-gradient-to-br from-green/10 via-white to-white p-5 shadow-2xs">
          <span className="inline-flex rounded-full bg-green/15 px-2.5 py-0.5 text-[11px] font-bold text-green-dark mb-2">
            🏆 Nejlepší poměr úrok / rychlost
          </span>
          <h2 className="text-lg font-extrabold text-navy">Zonky půjčka</h2>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Oblíbená online půjčka od Air Bank s předčasným splacením zdarma a cashbackem až 1,25 %.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <CtaButton href="/go/zonky-pujcka" size="sm" gaOfferSlug="zonky-pujcka" gaLocation="loan_hub_top3">
              Přejít na Zonky
            </CtaButton>
            <Link href="/nabidky/zonky-pujcka" className="text-xs font-semibold text-slate-500 hover:text-navy">
              Detail →
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <span className="inline-flex rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300 mb-2">
            💰 Nejvyšší fixní cashback
          </span>
          <h2 className="text-lg font-extrabold text-navy">Home Credit (950 Kč)</h2>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Flexibilní půjčka i sloučení (konsolidace) stávajících úvěrů s cashbackem 950 Kč do peněženky.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <CtaButton href="/go/home-credit" size="sm" gaOfferSlug="home-credit" gaLocation="loan_hub_top3">
              Přejít na Home Credit
            </CtaButton>
            <Link href="/nabidky/home-credit" className="text-xs font-semibold text-slate-500 hover:text-navy">
              Detail →
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 mb-2">
            ⚡ Nejrychlejší online vyřízení
          </span>
          <h2 className="text-lg font-extrabold text-navy">Flexifin.cz (870 Kč)</h2>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Plně digitální nebankovní půjčka během pár minut pro nové klienty s cashbackem 870 Kč.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <CtaButton href="/go/flexifin" size="sm" gaOfferSlug="flexifin" gaLocation="loan_hub_top3">
              Přejít na Flexifin
            </CtaButton>
            <Link href="/nabidky/flexifin" className="text-xs font-semibold text-slate-500 hover:text-navy">
              Detail →
            </Link>
          </div>
        </div>
      </section>

      {/* Desktop Comparison Table */}
      <section className="hidden md:block rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs mb-12">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-5 py-4 font-bold">Poskytovatel</th>
                <th className="px-5 py-4 font-bold">Částka &amp; rychlost</th>
                <th className="px-5 py-4 font-bold">Výhoda / Cashback</th>
                <th className="px-5 py-4 font-bold text-right">Akce</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ spec, offer }) => (
                <tr key={offer.slug} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3.5">
                      <OfferLogo logo={offer.logo} name={offer.name} size="search" />
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/nabidky/${offer.slug}`}
                            className="font-bold text-navy hover:text-green-dark transition-colors"
                          >
                            {offer.name}
                          </Link>
                          {spec.badge && (
                            <span className="rounded-full bg-green/15 px-2 py-0.5 text-[10px] font-bold text-green-dark">
                              {spec.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{spec.type}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-semibold text-navy">{spec.amountRange}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{spec.speed}</p>
                  </td>
                  <td className="px-5 py-4">
                    {offer.cashbackAllowed && offer.userCashbackLabel ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-0.5 text-xs font-bold text-amber-300">
                        <span aria-hidden="true">💰</span> {offer.userCashbackLabel}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {offer.bonus}
                      </span>
                    )}
                    <p className="text-xs text-slate-500 mt-1">{spec.highlight}</p>
                  </td>
                  <td className="px-5 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2.5">
                      <Link
                        href={`/nabidky/${offer.slug}`}
                        className="text-xs font-semibold text-slate-500 hover:text-navy"
                      >
                        Recenze
                      </Link>
                      <CtaButton
                        href={`/go/${offer.trackingSlug}`}
                        size="sm"
                        gaOfferSlug={offer.slug}
                        gaHasCashback={offer.cashbackAllowed}
                        gaLocation="loan_hub_table"
                      >
                        Přejít
                      </CtaButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Stacked Comparison Cards */}
      <section className="md:hidden space-y-3.5 mb-10">
        {rows.map(({ spec, offer }) => (
          <article
            key={offer.slug}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div className="flex items-center gap-3 mb-3">
              <OfferLogo logo={offer.logo} name={offer.name} size="search" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href={`/nabidky/${offer.slug}`}
                    className="text-base font-extrabold text-navy hover:text-green-dark"
                  >
                    {offer.name}
                  </Link>
                  {spec.badge && (
                    <span className="rounded-full bg-green/15 px-2 py-0.5 text-[10px] font-bold text-green-dark">
                      {spec.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{spec.type}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs mb-3">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                  Rozsah částky
                </span>
                <strong className="text-navy">{spec.amountRange}</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                  Vyřízení
                </span>
                <strong className="text-navy">{spec.speed}</strong>
              </div>
            </div>

            <div className="mb-3">
              {offer.cashbackAllowed && offer.userCashbackLabel ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-xs font-bold text-amber-300">
                  <span aria-hidden="true">💰</span> {offer.userCashbackLabel}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {offer.bonus}
                </span>
              )}
              <p className="mt-1.5 text-xs text-slate-600">{spec.highlight}</p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <Link
                href={`/nabidky/${offer.slug}`}
                className="text-xs font-semibold text-slate-600 hover:text-navy"
              >
                Detail &amp; podmínky →
              </Link>
              <CtaButton
                href={`/go/${offer.trackingSlug}`}
                size="sm"
                gaOfferSlug={offer.slug}
                gaHasCashback={offer.cashbackAllowed}
                gaLocation="loan_hub_mobile"
              >
                Přejít na nabídku
              </CtaButton>
            </div>
          </article>
        ))}
      </section>

      {/* Loan Calculator Banner */}
      <section className="rounded-2xl bg-navy text-white p-6 sm:p-8 mb-12 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-green/20 px-2.5 py-0.5 text-[11px] font-bold text-green mb-2">
            🧮 Bezplatný nástroj 2026
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white">
            Spočítejte si přesnou splátku a RPSN předem
          </h2>
          <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
            Než si o půjčku požádáte, zkontrolujte si v naší kalkulačce měsíční splátku, celkové přeplacení i úsporu při konsolidaci stávajících úvěrů.
          </p>
        </div>
        <Link
          href="/nastroje/kalkulacka-pujcky"
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-green px-5 py-3 text-sm font-bold text-navy hover:bg-green-light transition-colors"
        >
          Otevřít kalkulačku půjčky →
        </Link>
      </section>

      {/* Responsible Borrowing Notice */}
      <section className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-5 sm:p-6 mb-12">
        <h2 className="text-sm font-extrabold text-amber-900 mb-1.5">
          ⚠️ Půjčujte si zodpovědně
        </h2>
        <p className="text-xs sm:text-sm text-amber-900/85 leading-relaxed">
          Půjčku sjednávejte pouze tehdy, pokud máte jistotu, že ji zvládnete bez potíží splácet. Vždy porovnávejte především <strong>RPSN</strong> (roční procentní sazbu nákladů), efektivní úrok (ověřit si ho můžete také v{" "}
          <a
            href="https://praktikator.cz/finance/kalkulacky/kalkulacka-uroku/"
            target="_blank"
            rel="noopener"
            className="font-semibold underline underline-offset-2 hover:text-amber-950"
          >
            kalkulačce úroku na Praktikátor.cz
          </a>
          ) a celkovou částku k zaplacení. ZISKLY.cz je nezávislý srovnávač, nikoli poskytovatel ani zprostředkovatel spotřebitelských úvěrů.
        </p>
      </section>

      {/* FAQ */}
      <section className="mb-12">
        <h2 className="text-2xl font-extrabold text-navy tracking-tight mb-6">
          Časté dotazy k rychlým půjčkám 2026
        </h2>
        <Faq items={loanFaqs} />
      </section>

      <AffiliateDisclosure />
    </div>
  );
}
