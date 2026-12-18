import Link from "next/link";
import { CHROME_WEB_STORE_URL } from "@/lib/extension-config";

interface ExtensionCtaBannerProps {
  totalOfferCount: number;
}

export function ExtensionCtaBanner({ totalOfferCount }: ExtensionCtaBannerProps) {
  const hasStoreUrl = Boolean(CHROME_WEB_STORE_URL);

  return (
    <section
      aria-label="Rozšíření ZISKLY Asistent pro prohlížeč"
      className="bg-white border-b border-slate-200/70 home-section-deferred"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="relative overflow-hidden rounded-3xl bg-navy text-white p-6 sm:p-8 lg:p-10 shadow-lg border border-white/10">
          {/* Jemný zelený glow v pozadí */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-green/20 blur-3xl"
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green/20 border border-green/35 px-3 py-1 text-xs font-bold text-green-light mb-3.5">
                <span aria-hidden="true">🧩</span> Rozšíření pro Chrome, Edge &amp; Brave · Zdarma
              </span>

              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-white">
                Už nikdy nezapomeňte na cashback ani slevový kód
              </h2>

              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Přidejte si zdarma <strong className="text-white">ZISKLY Asistenta</strong> do
                prohlížeče. Při návštěvě více než{" "}
                <strong className="text-green-light">
                  {totalOfferCount.toLocaleString("cs-CZ")} českých e-shopů
                </strong>{" "}
                vám automaticky připomene cashback i ověřené kupóny a aktivuje odměnu 1 kliknutím.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {hasStoreUrl ? (
                  <>
                    <a
                      href={CHROME_WEB_STORE_URL!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-green px-5 py-3 text-sm font-extrabold text-navy hover:bg-green-light transition-colors shadow-sm"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <circle cx="12" cy="12" r="4" />
                        <path d="M21.17 8H12" />
                        <path d="M3.95 6.06 8.54 14" />
                        <path d="M10.88 21.94 15.46 14" />
                      </svg>
                      Přidat do Chrome zdarma
                    </a>
                    <Link
                      href="/rozsireni"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                    >
                      Jak rozšíření funguje →
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/rozsireni"
                      className="inline-flex items-center gap-2 rounded-xl bg-green px-5 py-3 text-sm font-extrabold text-navy hover:bg-green-light transition-colors shadow-sm"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <circle cx="12" cy="12" r="4" />
                        <path d="M21.17 8H12" />
                        <path d="M3.95 6.06 8.54 14" />
                        <path d="M10.88 21.94 15.46 14" />
                      </svg>
                      Přidat ZISKLY Asistenta do Chrome →
                    </Link>
                    <Link
                      href="/ochrana-soukromi"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                    >
                      🛡️ 100% lokální ověřování bez sledování
                    </Link>
                  </>
                )}
              </div>

              <p className="mt-3 text-xs text-slate-400">
                Instalace zabere pár sekund · Funguje v Chrome, Edge i Brave · Žádné sledování historie
              </p>
            </div>

            {/* Kompaktní náhled plovoucí lišty rozšíření */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white text-navy border border-slate-200 shadow-2xl overflow-hidden max-w-sm mx-auto">
                <div className="bg-navy-light px-4 py-2.5 flex items-center justify-between text-white border-b border-white/10">
                  <div className="flex items-center gap-2 font-extrabold text-xs tracking-wide">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-green text-navy font-black text-[11px]">
                      Z
                    </span>
                    <span>ZISKLY Asistent</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Nalezen cashback
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-navy">Allegro.cz / Answear.cz</p>
                    <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-extrabold text-green-dark whitespace-nowrap">
                      Cashback až 4 %
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Aktivujte si odměnu 1 kliknutím a nakupujte dál jako obvykle.
                  </p>
                  <div className="mt-3.5 rounded-xl bg-green px-4 py-2 text-center text-xs font-extrabold text-navy">
                    Aktivovat cashback &amp; přejít →
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
