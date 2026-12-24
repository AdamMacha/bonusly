import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Faq } from "@/components/faq";
import { JsonLd } from "@/components/json-ld";
import { buildCanonical, getBaseUrl } from "@/lib/seo";
import {
  CHROME_WEB_STORE_URL,
  EXTENSION_VERSION,
  EXTENSION_ZIP_PATH,
} from "@/lib/extension-config";

export const revalidate = 86400;

const canonical = buildCanonical("/rozsireni");

export const metadata: Metadata = {
  title: "ZISKLY Asistent do Chrome — Cashback a kupóny 1 klikem",
  description:
    "Stáhněte si zdarma rozšíření ZISKLY Asistent pro Google Chrome, Edge a Brave. Automaticky upozorní na cashback a ověřené slevy ve více než 900 českých e-shopech.",
  alternates: { canonical },
  openGraph: {
    type: "website",
    url: canonical,
    title: "ZISKLY Asistent pro Chrome — Automatický cashback & slevové kódy",
    description:
      "Už nikdy nezapomeňte na cashback nebo slevový kód. Rozšíření vás při návštěvě českých e-shopů samo upozorní a aktivuje odměnu jedním klikem.",
    images: [{ url: `${getBaseUrl()}/opengraph-image`, width: 1200, height: 630 }],
  },
};

const extensionFaqs = [
  {
    question: "Jak ZISKLY Asistent v prohlížeči funguje?",
    answer:
      "Jakmile navštívíte podporovaný český e-shop (více než 900 obchodů z katalogu ZISKLY), v pravém horním rohu se zobrazí kompaktní upozornění s aktuálním cashbackem a ověřenými slevovými kódy. Kliknutím na „Aktivovat cashback & přejít“ zapíšete měřicí cookie a pokračujete v nákupu.",
  },
  {
    question: "Sbírá rozšíření moji historii prohlížení nebo osobní údaje?",
    answer:
      "Ne. Doménu navštíveného webu kontrolujeme výhradně lokálně přímo ve vašem prohlížeči oproti veřejnému seznamu obchodů staženému ze ZISKLY.cz. Žádné navštívené adresy ani obsah stránek se nikdy neodesílají na naše servery ani třetím stranám.",
  },
  {
    question: "V jakých prohlížečích ZISKLY Asistent funguje?",
    answer:
      "Rozšíření je postaveno na standardu Manifest V3 pro Google Chrome, Microsoft Edge, Brave, Opera a další prohlížeče založené na Chromiu.",
  },
  {
    question: "Musím mít na ZISKLY účet, aby se mi připsal cashback?",
    answer:
      "Pro vyhledání slev a akcí účet nepotřebujete. Pro připsání peněžního cashbacku do vaší peněženky a výplatu od 250 Kč zdarma na bankovní účet stačí být před kliknutím na aktivaci přihlášen ke svému bezplatnému účtu na ziskly.cz.",
  },
];

export default async function ExtensionLandingPage() {
  const baseUrl = getBaseUrl();
  const [activeOffersCount, cashbackOffersCount, sampleMerchants] = await Promise.all([
    prisma.offer.count({ where: { active: true } }),
    prisma.offer.count({ where: { active: true, cashbackAllowed: true } }),
    prisma.offer.findMany({
      where: { active: true, cashbackAllowed: true, userCashbackLabel: { not: null } },
      orderBy: [{ priority: "desc" }, { featured: "desc" }],
      select: { slug: true, name: true, userCashbackLabel: true },
      take: 12,
    }),
  ]);

  const softwareSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${canonical}#app`,
        name: "ZISKLY Asistent — Cashback & Slevy",
        operatingSystem: "Windows, macOS, Linux (Chrome, Edge, Brave)",
        applicationCategory: "BrowserApplication",
        applicationSubCategory: "Shopping",
        inLanguage: "cs-CZ",
        url: canonical,
        downloadUrl: CHROME_WEB_STORE_URL,
        installUrl: CHROME_WEB_STORE_URL,
        sameAs: CHROME_WEB_STORE_URL,
        softwareVersion: EXTENSION_VERSION,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "CZK",
        },
        publisher: { "@id": `${baseUrl}/#organization` },
        description:
          "Rozšíření prohlížeče pro automatické upozornění na cashback, ověřené slevové kódy a podmínky nákupu u více než 900 českých partnerů.",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ZISKLY", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: "Nástroje", item: `${baseUrl}/nastroje` },
          { "@type": "ListItem", position: 3, name: "Rozšíření ZISKLY Asistent", item: canonical },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: extensionFaqs.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <JsonLd data={softwareSchema} />

      <Breadcrumbs
        items={[
          { label: "Nástroje", href: "/nastroje" },
          { label: "Rozšíření pro Chrome" },
        ]}
      />

      {/* Hero Section */}
      <section className="rounded-3xl bg-navy text-white p-6 sm:p-10 lg:p-12 shadow-lg overflow-hidden relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green/20 border border-green/35 px-3 py-1 text-xs font-bold text-green-light mb-4">
              <span aria-hidden="true">🧩</span> Chrome · Edge · Brave (Manifest V3)
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              ZISKLY Asistent: Cashback a kupóny přímo v e-shopu
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed">
              Už nemusíte před každým nákupem chodit na náš web. Rozšíření samo pozná více než{" "}
              <strong className="text-white">{activeOffersCount.toLocaleString("cs-CZ")} českých obchodů a služeb</strong>{" "}
              (včetně <strong className="text-green-light">{cashbackOffersCount.toLocaleString("cs-CZ")} partnerů s cashbackem</strong>) a upozorní vás 1 kliknutím.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              {CHROME_WEB_STORE_URL ? (
                <a
                  href={CHROME_WEB_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-green px-6 py-3.5 text-sm font-extrabold text-navy hover:bg-green-light transition-colors shadow-sm"
                >
                  <span aria-hidden="true">🧩</span> Přidat do Chrome z Chrome Web Store
                </a>
              ) : (
                <a
                  href={EXTENSION_ZIP_PATH}
                  download
                  className="inline-flex items-center gap-2 rounded-xl bg-green px-6 py-3.5 text-sm font-extrabold text-navy hover:bg-green-light transition-colors shadow-sm"
                >
                  <span aria-hidden="true">⬇️</span> Stáhnout pro Chrome (ZIP · v{EXTENSION_VERSION})
                </a>
              )}
              <Link
                href="/ochrana-soukromi"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                <span aria-hidden="true">🛡️</span> 100% lokální ověřování domén
              </Link>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              {CHROME_WEB_STORE_URL
                ? `Oficiálně v Chrome Web Store (v${EXTENSION_VERSION}) · Zdarma navždy · Žádné sledování historie`
                : "Zdarma navždy · Žádné sledování historie prohlížení · Aktuální feed synchronizován každých 6 hodin"}
            </p>
          </div>

          {/* Live visual preview of the floating card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white text-navy border border-slate-200 shadow-2xl overflow-hidden max-w-sm mx-auto">
              <div className="bg-navy px-4 py-3 flex items-center justify-between text-white">
                <div className="flex items-center gap-2 font-extrabold text-xs tracking-wide">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-green text-navy font-black">
                    Z
                  </span>
                  <span>ZISKLY Asistent</span>
                </div>
                <span className="text-xs text-emerald-300 font-semibold">Aktivní ochrana nákupu</span>
              </div>
              <div className="p-5">
                <p className="text-base font-extrabold text-navy">Answear.cz</p>
                <span className="mt-1.5 inline-block rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-extrabold text-green-dark">
                  Cashback 4 % zpět
                </span>
                <p className="mt-2 text-xs text-slate-500">
                  Klikněte pro zápis měřicí cookie · Cookie 30 dní
                </p>
                <div className="mt-4 rounded-xl bg-green px-4 py-2.5 text-center text-xs font-extrabold text-navy">
                  Aktivovat cashback &amp; přejít →
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-[11px] font-semibold text-slate-500">
                  <span>Výluky a podmínky →</span>
                  <span>Můj účet</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How to install */}
      <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <h2 className="text-2xl font-extrabold text-navy">
          {CHROME_WEB_STORE_URL
            ? "Jak ZISKLY Asistenta nainstalovat na 1 kliknutí"
            : "Jak ZISKLY Asistenta nainstalovat za 30 sekund"}
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {CHROME_WEB_STORE_URL
            ? "Rozšíření je oficiálně dostupné v Chrome Web Store a funguje v Google Chrome, Microsoft Edge, Brave i Opeře:"
            : "Balíček je připravený v oficiálním standardu Chrome Manifest V3. Níže je rychlý postup instalace v prohlížečích Chrome, Edge nebo Brave:"}
        </p>

        <ol className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(CHROME_WEB_STORE_URL
            ? [
                {
                  step: "1",
                  title: "Otevřete Chrome Web Store",
                  desc: "Klikněte výše na „Přidat do Chrome z Chrome Web Store“ a potvrďte tlačítkem Přidat rozšíření.",
                },
                {
                  step: "2",
                  title: "Připněte ikonu ZISKLY",
                  desc: "V horní liště prohlížeče klikněte na ikonu puzzle a připněte si ZISKLY Asistenta pro okamžitý přehled.",
                },
                {
                  step: "3",
                  title: "Nakupujte jako obvykle",
                  desc: "Při návštěvě zapojeného e-shopu se automaticky zobrazí lišta s dostupným cashbackem a kódy.",
                },
                {
                  step: "4",
                  title: "Aktivujte 1 kliknutím",
                  desc: "Klikněte na „Aktivovat cashback & přejít“ a odměna se po dokončení nákupu připíše do vaší peněženky.",
                },
              ]
            : [
                {
                  step: "1",
                  title: "Stáhněte a rozbalte ZIP",
                  desc: "Klikněte výše na Stáhnout pro Chrome a stažený archiv rozbalte do libovolné složky v počítači.",
                },
                {
                  step: "2",
                  title: "Otevřete Správce rozšíření",
                  desc: "Do adresního řádku v Chrome zadejte chrome://extensions/ (v Edge edge://extensions/) a vpravo nahoře zapněte Režim pro vývojáře.",
                },
                {
                  step: "3",
                  title: "Načtěte složku",
                  desc: "Klikněte na tlačítko „Načíst rozbalené“ (Load unpacked) a vyberte rozbalenou složku s rozšířením.",
                },
                {
                  step: "4",
                  title: "Připněte ikonu ZISKLY",
                  desc: "V horní liště prohlížeče klikněte na ikonu puzzle a připněte si ZISKLY Asistenta, aby vám už žádný cashback neutekl.",
                },
              ]
          ).map((item) => (
            <li
              key={item.step}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col gap-2"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-navy text-green font-extrabold text-xs">
                {item.step}
              </span>
              <h3 className="text-sm font-bold text-navy">{item.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Key benefits & supported shops preview */}
      <section className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy mb-4">Co rozšíření hlídá automaticky</h2>
          <ul className="space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-2.5">
              <span aria-hidden="true" className="text-green-dark font-bold">✓</span>
              <span><strong>Upozornění při příchodu z Googlu nebo ChatGPT:</strong> I když kliknete přímo na e-shop mimo ZISKLY, lišta vám připomene cashback.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span aria-hidden="true" className="text-green-dark font-bold">✓</span>
              <span><strong>Zelený odznak aktivace:</strong> Na kartě obchodu vidíte, že cookie už byla za posledních 12 hodin uložena.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span aria-hidden="true" className="text-green-dark font-bold">✓</span>
              <span><strong>Rychlé hledání v popupu:</strong> Kdykoliv vyhledáte jakýkoliv z více než 900 obchodů, bank či pojišťoven bez otevírání nové stránky.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span aria-hidden="true" className="text-green-dark font-bold">✓</span>
              <span><strong>Okamžitý odkaz na výluky:</strong> Přímo z lišty se dostanete na přesné sazby po kategoriích a seznam výluk daného obchodu.</span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy mb-3">Ukázka zapojených TOP obchodů</h2>
          <p className="text-xs text-slate-500 mb-4">
            Rozšíření si automaticky stahuje celý seznam {activeOffersCount.toLocaleString("cs-CZ")} partnerů ze endpointu{" "}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded">/api/extension/merchants</code>.
          </p>
          <div className="flex flex-wrap gap-2">
            {sampleMerchants.map((m) => (
              <Link
                key={m.slug}
                href={`/nabidky/${m.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-navy hover:border-green hover:bg-emerald-50/40 transition-colors"
              >
                <span>{m.name}</span>
                {m.userCashbackLabel && (
                  <span className="text-green-dark font-bold">{m.userCashbackLabel.replace(/^Cashback\s+/i, "")}</span>
                )}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-12">
        <Faq items={extensionFaqs} title="Časté dotazy k rozšíření ZISKLY Asistent" />
      </section>
    </div>
  );
}
