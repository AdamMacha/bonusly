import Link from "next/link";
import type { ResolvedOfferTerms } from "@/lib/offer-terms";

interface OfferTermsSectionProps {
  offerName: string;
  isEshop: boolean;
  hasCashback: boolean;
  terms: ResolvedOfferTerms;
  monthYearLower: string;
}

export function OfferTermsSection({
  offerName,
  isEshop,
  hasCashback,
  terms,
  monthYearLower,
}: OfferTermsSectionProps) {
  if (terms.tiers.length === 0 && terms.exclusions.length === 0) {
    return null;
  }

  const headingText = hasCashback
    ? `Přesné sazby cashbacku a výluky u ${offerName}`
    : `Na co si dát pozor u ${offerName}`;

  return (
    <section
      id="cashback-podminky"
      aria-labelledby="cashback-podminky-heading"
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-green-dark">
            <span aria-hidden="true">📋</span> Transparentní podmínky ({monthYearLower})
          </span>
          <h2 id="cashback-podminky-heading" className="text-xl font-bold text-navy mt-0.5">
            {headingText}
          </h2>
        </div>
        {terms.cookieDuration && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
            <span aria-hidden="true">🍪</span> Platnost cookie: {terms.cookieDuration}
          </span>
        )}
      </div>

      {/* Price after Cash Back calculator preview */}
      {terms.priceAfterCashbackExample && (
        <div className="mb-5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            <strong className="text-navy">Příklad čisté ceny po cashbacku ({terms.priceAfterCashbackExample.ratePct.toLocaleString("cs-CZ")} %):</strong>{" "}
            Při nákupu za{" "}
            <strong className="text-navy">
              {terms.priceAfterCashbackExample.samplePriceCzk.toLocaleString("cs-CZ")} Kč
            </strong>{" "}
            vám vrátíme{" "}
            <strong className="text-green-dark">
              {terms.priceAfterCashbackExample.cashbackCzk.toLocaleString("cs-CZ")} Kč
            </strong>{" "}
            do peněženky.
          </div>
          <div className="shrink-0 inline-flex items-center gap-2 rounded-lg bg-white border border-emerald-200 px-3 py-1.5">
            <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
              Výsledná cena:
            </span>
            <span className="text-base font-extrabold text-green-dark">
              {terms.priceAfterCashbackExample.netPriceCzk.toLocaleString("cs-CZ")} Kč
            </span>
          </div>
        </div>
      )}

      <div className={`grid grid-cols-1 ${terms.tiers.length > 0 && terms.exclusions.length > 0 ? "lg:grid-cols-2" : ""} gap-6`}>
        {terms.tiers.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-navy uppercase tracking-wider mb-3">
              {isEshop ? "Sazby podle sortimentu" : "Přehled odměn podle typu"}
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-sm">
                <caption className="sr-only">
                  Přehled sazeb cashbacku u partnera {offerName}
                </caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5 font-semibold">
                      Kategorie / typ
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-semibold text-right whitespace-nowrap">
                      Odměna
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {terms.tiers.map((tier, idx) => {
                    const isExcluded = tier.rate.includes("0 %");
                    return (
                      <tr key={idx} className={isExcluded ? "bg-rose-50/40" : "bg-white"}>
                        <td className="px-3.5 py-2.5 align-top">
                          <div className="font-medium text-navy">{tier.label}</div>
                          {tier.note && (
                            <div className="text-xs text-slate-500 mt-0.5">{tier.note}</div>
                          )}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-bold whitespace-nowrap align-top ${
                            isExcluded ? "text-rose-600" : "text-green-dark"
                          }`}
                        >
                          {tier.rate}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {terms.exclusions.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-navy uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <span aria-hidden="true">⚠️</span>
              {hasCashback ? "Výluky a omezení cashbacku" : "Hlavní omezení nabídky"}
            </h3>
            <ul className="space-y-2.5 rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
              {terms.exclusions.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <span aria-hidden="true" className="text-amber-600 font-bold shrink-0 mt-0.5">
                    •
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {hasCashback && (
              <p className="mt-3 text-xs text-slate-500 leading-relaxed">
                Tip: S{" "}
                <Link href="/rozsireni" className="font-semibold text-green-dark hover:underline">
                  rozšířením ZISKLY Asistent (v Chrome Web Store)
                </Link>{" "}
                do Chrome aktivujete cashback 1 kliknutím přímo v košíku. Pokud se transakce nepřipíše,
                podáte{" "}
                <Link href="/reklamace" className="font-semibold text-navy hover:underline">
                  reklamaci cashbacku
                </Link>{" "}
                do 60 dnů.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
