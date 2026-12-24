import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Faq } from "@/components/faq";
import { AffiliateDisclosure } from "@/components/affiliate-disclosure";
import { JsonLd } from "@/components/json-ld";
import { PromosHubClient } from "@/components/promos-hub-client";
import { ExtensionStrip } from "@/components/extension-strip";
import { buildCanonical, getBaseUrl } from "@/lib/seo";
import { getCzechMonthYear } from "@/lib/offer-seo";

export const revalidate = 86400;

const canonical = buildCanonical("/akce-a-kupony");

export async function generateMetadata(): Promise<Metadata> {
  const { capitalized: monthYear, lower: monthYearLower } = getCzechMonthYear();
  const title = `Slevové kódy a kupóny (${monthYear}): 1 200+ akcí`;
  const description = `Dnešní ověřené slevové kódy a akce (${monthYearLower}) pro Samsung, Adidas, LEGO, Allegro, Lidl-shop, Answear a 930+ e-shopů. Navíc cashback + 50 Kč bonus.`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: `${title} | ZISKLY`,
      description,
      images: [{ url: `${canonical}/opengraph-image`, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ZISKLY`,
      description,
      images: [`${canonical}/opengraph-image`],
    },
  };
}

const hubFaqs = [
  {
    question: "Jsou všechny slevové kódy na této stránce ověřené a funkční?",
    answer:
      "Ano, uvádíme výhradně oficiální partnerské slevové kódy a promo akce synchronizované přímo z affiliate sítí s jasně uvedeným datem platnosti.",
  },
  {
    question: "Jak správně uplatnit slevový kód, aby sleva fungovala?",
    answer:
      "Klikněte na tlačítko pro zobrazení a zkopírování kódu, přejděte do e-shopu v otevřeném okně a kód vložte v nákupním košíku před dokončením objednávky.",
  },
  {
    question: "Mohu kombinovat slevové kódy a dopravu zdarma s cashbackem?",
    answer:
      "Ano, u většiny e-shopů můžete oficiální kupóny a akce na dopravu zdarma z ZISKLY.cz kombinovat s cashbackem zpět na účet — stačí se před nákupem prokliknout přímo přes ZISKLY.",
  },
];

export default async function AkceAKuponyPage() {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [promos, clickCounts] = await Promise.all([
    prisma.offerPromo.findMany({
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
      orderBy: [{ offer: { priority: "desc" } }, { code: "asc" }, { order: "asc" }, { createdAt: "desc" }],
    }),
    prisma.click.groupBy({
      by: ["offerId"],
      where: { createdAt: { gte: thirtyDaysAgo } },
      _count: { id: true },
    }),
  ]);

  const clicksByOfferId = new Map(clickCounts.map((row) => [row.offerId, row._count.id]));

  const serializedPromos = promos.map((p) => ({
    id: p.id,
    trackingSlug: p.trackingSlug,
    title: p.title,
    description: p.description,
    badge: p.badge,
    code: p.code,
    validUntil: p.validUntil ? p.validUntil.toISOString() : null,
    clicks30d: clicksByOfferId.get(p.offer.id) ?? 0,
    offer: {
      slug: p.offer.slug,
      name: p.offer.name,
      logo: p.offer.logo,
      cashbackAllowed: p.offer.cashbackAllowed,
      userCashbackLabel: p.offer.userCashbackLabel,
      category: p.offer.category,
    },
  }));

  const baseUrl = getBaseUrl();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Aktuální akce, promo nabídky a ověřené slevové kódy",
          description:
            "Kompletní seznam ověřených slevových kódů a časově omezených akcí na ZISKLY.",
          url: canonical,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: promos.length,
            itemListElement: promos.map((p, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              name: `${p.offer.name}: ${p.title}`,
              url: `${baseUrl}/nabidky/${p.offer.slug}`,
            })),
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "ZISKLY", item: baseUrl },
            { "@type": "ListItem", position: 2, name: "Akce a kupóny", item: canonical },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: hubFaqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }}
      />

      <Breadcrumbs items={[{ label: "Akce a kupóny" }]} />

      <header className="max-w-3xl mb-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-green/10 px-3.5 py-1 text-xs font-bold text-green-dark mb-4">
          <span aria-hidden="true">🔥</span> {promos.length} ověřených akcí & kupónů
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy tracking-tight">
          Aktuální akce a ověřené slevové kódy
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
          Všechny platné partnerské slevové kódy, Black Friday a vánoční slevy, pojištění se slevou 20 %, výhodné tarify i investice bez poplatků na jednom místě.
        </p>
      </header>

      <ExtensionStrip className="mb-8" />

      <PromosHubClient promos={serializedPromos} />

      <div className="max-w-3xl mb-12">
        <Faq items={hubFaqs} title="Časté dotazy k akcím a slevovým kódům" />
      </div>

      <div className="max-w-3xl">
        <AffiliateDisclosure />
      </div>
    </div>
  );
}
