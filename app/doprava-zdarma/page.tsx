import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Faq } from "@/components/faq";
import { AffiliateDisclosure } from "@/components/affiliate-disclosure";
import { JsonLd } from "@/components/json-ld";
import { OfferLogo } from "@/components/offer-logo";
import { CopyCodeButton } from "@/components/copy-code-button";
import { DealRevealButton } from "@/components/deal-reveal-button";
import { ExtensionStrip } from "@/components/extension-strip";
import { buildCanonical, getBaseUrl } from "@/lib/seo";
import { getCzechMonthYear, isFreeShippingPromo } from "@/lib/offer-seo";
import { formatPromoValidUntil } from "@/lib/date";
import { getSafePromoBadge, sanitizeCodeFromCopy } from "@/lib/promo-display";

export const revalidate = 86400;

const canonical = buildCanonical("/doprava-zdarma");

export async function generateMetadata(): Promise<Metadata> {
  const { capitalized: monthYear, lower: monthYearLower } = getCzechMonthYear();
  const title = `Doprava zdarma (${monthYear}) – kódy a e-shopy`;
  const description = `Aktuální kódy na dopravu a poštovné zdarma (${monthYearLower}) pro Lidl-shop.cz, Allegro, eObuv, Samsung a 930+ e-shopů. Zkombinujte s cashbackem + 50 Kč bonusem.`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: `${title} | ZISKLY`,
      description,
      locale: "cs_CZ",
      siteName: "ZISKLY",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ZISKLY`,
      description,
    },
  };
}

export default async function DopravaZdarmaPage() {
  const now = new Date();
  const { capitalized: monthYear, lower: monthYearLower } = getCzechMonthYear(now);
  const baseUrl = getBaseUrl();

  const allActivePromos = await prisma.offerPromo.findMany({
    where: {
      active: true,
      offer: { active: true },
      OR: [{ validUntil: null }, { validUntil: { gte: now } }],
    },
    include: {
      offer: {
        select: {
          id: true,
          slug: true,
          name: true,
          logo: true,
          cashbackAllowed: true,
          userCashbackLabel: true,
          category: { select: { name: true, slug: true } },
        },
      },
    },
    orderBy: [{ offer: { priority: "desc" } }, { order: "asc" }, { createdAt: "desc" }],
  });

  const freeShippingPromos = allActivePromos.filter((p) => isFreeShippingPromo(p));

  const faqs = [
    {
      question: "Jak získat dopravu zdarma v českých e-shopech?",
      answer:
        "Nejčastěji stačí splnit minimální hodnotu objednávky (např. nad 1 300 Kč na Lidl-shop.cz) nebo využít speciální slevový kód na dopravu zdarma. Všechny aktuální akce pravidelně aktualizujeme přímo v tomto přehledu.",
    },
    {
      question: "Mohu kombinovat dopravu zdarma s cashbackem na ZISKLY?",
      answer:
        "Ano! Pokud se do e-shopu prokliknete přes ZISKLY.cz a uplatníte standardní dopravu zdarma nad určitou částku nebo oficiální kupón z tohoto přehledu, získáte u zapojených partnerů zároveň i cashback zpět do své peněženky.",
    },
    {
      question: "Kdy bývají Dny dopravy zdarma v ČR?",
      answer:
        "Hlavní vlny Dnů dopravy zdarma probíhají tradičně na jaře a v listopadu před Vánoci, ale desítky velkých českých e-shopů nabízejí dopravu zdarma průběžně po celý rok při splnění minimální útraty nebo v rámci víkendových promo akcí.",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "ZISKLY", item: `${baseUrl}/` },
            { "@type": "ListItem", position: 2, name: "Akce a slevové kódy", item: `${baseUrl}/akce-a-kupony` },
            { "@type": "ListItem", position: 3, name: "Doprava zdarma", item: canonical },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }}
      />

      <Breadcrumbs
        items={[
          { label: "Akce a slevové kódy", href: "/akce-a-kupony" },
          { label: "Doprava zdarma" },
        ]}
      />

      <header className="max-w-3xl mb-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-green/10 border border-green/25 px-3.5 py-1 text-xs font-semibold text-green-dark mb-4">
          <span aria-hidden="true">🚚</span>
          Ověřeno pro {monthYearLower} · {freeShippingPromos.length} aktivních akcí
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
          Doprava zdarma v českých e-shopech ({monthYear})
        </h1>
        <p className="mt-3 text-base text-slate-600 leading-relaxed">
          Přehled aktuálně platných akcí a slevových kódů na dopravu zdarma. Nakupujte bez poštovného a u zapojených
          partnerů získejte navíc cashback zpět na účet.
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-sm">
          <Link
            href="/akce-a-kupony"
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 font-semibold text-white hover:bg-navy-light transition-colors"
          >
            Všechny slevové kódy →
          </Link>
          <Link
            href="/nabidky"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 font-semibold text-navy hover:border-green/50 transition-colors"
          >
            Všech 930+ partnerů
          </Link>
        </div>
      </header>

      <ExtensionStrip className="mb-8" />

      {freeShippingPromos.length > 0 ? (
        <section aria-label="Aktuální akce s dopravou zdarma" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {freeShippingPromos.map((promo) => {
            const safeBadge = getSafePromoBadge(promo.badge, promo.code) || "Doprava zdarma";
            const safeTitle = sanitizeCodeFromCopy(promo.title, promo.code) || promo.title;
            const safeDesc = sanitizeCodeFromCopy(promo.description, promo.code);
            const validInfo = promo.validUntil ? formatPromoValidUntil(promo.validUntil) : null;
            const cashbackLabel = promo.offer.cashbackAllowed ? promo.offer.userCashbackLabel : null;

            return (
              <article
                key={promo.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-green/40 hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <Link
                      href={`/nabidky/${promo.offer.slug}`}
                      className="flex items-center gap-2.5 min-w-0 group"
                    >
                      <OfferLogo logo={promo.offer.logo} name={promo.offer.name} size="card" />
                      <div className="min-w-0">
                        <span className="block text-sm font-bold text-navy group-hover:text-green-dark transition-colors truncate">
                          {promo.offer.name}
                        </span>
                        <span className="block text-[11px] text-slate-500 truncate">
                          {promo.offer.category.name}
                        </span>
                      </div>
                    </Link>
                    {cashbackLabel && (
                      <span className="shrink-0 rounded-full bg-green/10 px-2.5 py-0.5 text-[11px] font-bold text-green-dark">
                        +{cashbackLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      🚚 {safeBadge}
                    </span>
                    {validInfo && (
                      <span
                        className={`text-[11px] font-medium ${
                          validInfo.isUrgent ? "text-amber-700 font-semibold" : "text-slate-500"
                        }`}
                      >
                        {validInfo.label}
                      </span>
                    )}
                  </div>

                  <h2 className="text-base font-bold text-navy leading-snug">{safeTitle}</h2>
                  {safeDesc && (
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-3">{safeDesc}</p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  {promo.code ? (
                    <CopyCodeButton
                      code={promo.code}
                      offerSlug={promo.offer.slug}
                      offerName={promo.offer.name}
                      offerLogo={promo.offer.logo}
                      promoTitle={safeTitle}
                      cashbackLabel={cashbackLabel}
                      revealUrl={`/go/promo/${promo.trackingSlug}`}
                      revealId={`freeship-${promo.id}`}
                      size="sm"
                    />
                  ) : (
                    <DealRevealButton
                      offerSlug={promo.offer.slug}
                      offerName={promo.offer.name}
                      offerLogo={promo.offer.logo}
                      promoTitle={safeTitle}
                      promoNote={safeDesc}
                      cashbackLabel={cashbackLabel}
                      revealUrl={`/go/promo/${promo.trackingSlug}`}
                      revealId={`freeship-${promo.id}`}
                      label="Získat dopravu zdarma"
                      categorySlug={promo.offer.category.slug}
                      hasCashback={promo.offer.cashbackAllowed}
                      gaLocation="free_shipping_hub"
                      size="sm"
                    />
                  )}
                  <Link
                    href={`/nabidky/${promo.offer.slug}`}
                    className="text-xs font-semibold text-slate-500 hover:text-navy transition-colors shrink-0"
                  >
                    Detail →
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-slate-600 text-sm">
            Aktuálně připravujeme nové akce na dopravu zdarma. Podívejte se na všechny{" "}
            <Link href="/akce-a-kupony" className="font-semibold text-green-dark hover:underline">
              ověřené slevové kódy a kupóny
            </Link>
            .
          </p>
        </div>
      )}

      <section className="mt-14">
        <h2 className="text-xl font-bold text-navy mb-5">Časté dotazy k dopravě zdarma</h2>
        <Faq items={faqs} />
      </section>

      <div className="mt-10">
        <AffiliateDisclosure />
      </div>
    </div>
  );
}
