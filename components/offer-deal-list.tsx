import Link from "next/link";
import { CopyCodeButton } from "@/components/copy-code-button";
import { DealRevealButton } from "@/components/deal-reveal-button";
import { formatPromoValidUntil } from "@/lib/date";
import { formatCzShortDate, type OfferDealRow } from "@/lib/offer-seo";

interface OfferDealListProps {
  offerSlug: string;
  offerName: string;
  offerLogo?: string | null;
  categorySlug: string;
  cashbackAllowed: boolean;
  cashbackDisplayLabel: string | null;
  deals: OfferDealRow[];
}

function getCzechDealsCountLabel(count: number): string {
  if (count === 1) return "1 sleva a akce";
  if (count >= 2 && count <= 4) return `${count} slevy a akce`;
  return `${count} slev a akcí`;
}

const STUB_TONE_STYLES: Record<
  OfferDealRow["tone"],
  {
    bg: string;
    value: string;
    label: string;
    divider: string;
  }
> = {
  discount: {
    bg: "bg-emerald-50/85",
    value: "text-navy",
    label: "text-green-dark",
    divider: "border-emerald-200/90",
  },
  code: {
    bg: "bg-amber-50/90",
    value: "text-navy",
    label: "text-amber-700",
    divider: "border-amber-200/90",
  },
  cashback: {
    bg: "bg-navy",
    value: "text-amber-300",
    label: "text-emerald-300",
    divider: "border-slate-700/70",
  },
  shipping: {
    bg: "bg-sky-50/90",
    value: "text-navy",
    label: "text-sky-700",
    divider: "border-sky-200/90",
  },
  deal: {
    bg: "bg-slate-50/95",
    value: "text-navy",
    label: "text-slate-600",
    divider: "border-slate-200",
  },
};

export function OfferDealList({
  offerSlug,
  offerName,
  offerLogo,
  categorySlug,
  cashbackAllowed,
  cashbackDisplayLabel,
  deals,
}: OfferDealListProps) {
  if (deals.length === 0) return null;

  return (
    <section className="mt-8" aria-labelledby="promos-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 id="promos-heading" className="text-xl font-extrabold text-navy tracking-tight">
            Probíhající akce a slevy
          </h2>
          <span className="text-sm font-medium text-slate-500">
            {getCzechDealsCountLabel(deals.length)}
          </span>
        </div>
        <Link
          href="/akce-a-kupony"
          className="text-xs font-semibold text-green-dark hover:text-green transition-colors"
        >
          Všechny akce →
        </Link>
      </div>

      <div className="space-y-3.5">
        {deals.map((deal) => {
          const toneStyle = STUB_TONE_STYLES[deal.tone];
          const validity = formatPromoValidUntil(deal.validUntil);
          const verifiedShort = formatCzShortDate(deal.verifiedDate);
          const valueIsCompact = deal.stubValue.length <= 6;

          return (
            <article
              key={deal.id}
              className="@container group relative overflow-hidden rounded-2xl border border-slate-200/95 bg-white shadow-xs hover:border-green/50 hover:shadow-md transition-all"
            >
              <div className="flex flex-col @lg:flex-row @lg:items-stretch">
                {/* Levý kupónový útržek (Tipli-style stub s perforací) */}
                <div
                  className={`relative flex @lg:flex-col items-center justify-between @lg:justify-center gap-2 px-4 py-3 @lg:w-32 @lg:shrink-0 @lg:px-3 @lg:py-5 border-b @lg:border-b-0 @lg:border-r border-dashed ${toneStyle.bg} ${toneStyle.divider}`}
                >
                  {/* Jemné půlkruhové výřezy perforace na desktopu */}
                  <span
                    aria-hidden="true"
                    className="hidden @lg:block absolute -top-2 -right-2 h-4 w-4 rounded-full border border-slate-200 bg-white"
                  />
                  <span
                    aria-hidden="true"
                    className="hidden @lg:block absolute -bottom-2 -right-2 h-4 w-4 rounded-full border border-slate-200 bg-white"
                  />

                  <div className="flex @lg:flex-col items-baseline @lg:items-center gap-2 @lg:gap-1 text-center">
                    <span
                      className={`font-black tracking-tight leading-none ${toneStyle.value} ${
                        valueIsCompact ? "text-xl @lg:text-2xl" : "text-base @lg:text-lg"
                      }`}
                    >
                      {deal.stubValue}
                    </span>
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-wider leading-tight ${toneStyle.label}`}
                    >
                      {deal.stubLabel}
                    </span>
                  </div>

                  {/* Mobilní štítek ověření v hlavičce karty */}
                  <span className="@lg:hidden inline-flex items-center gap-1 rounded-full bg-white/90 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-green-dark">
                    <span aria-hidden="true">✓</span> ověřeno {verifiedShort}
                  </span>
                </div>

                {/* Střední textová část + pravé CTA tlačítko */}
                <div className="flex flex-1 flex-col @lg:flex-row @lg:items-center justify-between gap-4 p-4 sm:p-5 min-w-0">
                  <div className="min-w-0 space-y-2">
                    <h3 className="text-[15px] sm:text-base font-bold text-navy leading-snug group-hover:text-green-dark transition-colors">
                      {deal.title}
                    </h3>

                    {deal.description && (
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                        {deal.description}
                      </p>
                    )}

                    {/* Meta pilulky: platnost + ověření + cashback */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {validity?.urgencyLabel && (
                        <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-700">
                          {validity.urgencyLabel}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 16 16"
                          fill="currentColor"
                          aria-hidden="true"
                          className="h-3 w-3 text-slate-400 shrink-0"
                        >
                          <path
                            fillRule="evenodd"
                            d="M1 8a7 7 0 1 1 14 0A7 7 0 0 1 1 8Zm7.75-4.25a.75.75 0 0 0-1.5 0V8c0 .414.336.75.75.75h3.25a.75.75 0 0 0 0-1.5h-2.5v-3.5Z"
                            clipRule="evenodd"
                          />
                        </svg>
                        {validity ? (
                          validity.isLongTerm ? (
                            validity.label
                          ) : (
                            <>
                              Platí do <time dateTime={validity.iso}>{validity.label}</time>
                            </>
                          )
                        ) : (
                          deal.validityText
                        )}
                      </span>

                      <span className="hidden @lg:inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-green-dark">
                        <span aria-hidden="true">✓</span> ověřeno {verifiedShort}
                      </span>

                      {deal.showCashbackTag && cashbackDisplayLabel && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-navy/5 border border-navy/15 px-2.5 py-0.5 text-[11px] font-bold text-navy">
                          <span aria-hidden="true">💰</span> + {cashbackDisplayLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Pravé akční tlačítko */}
                  <div className="shrink-0 flex flex-col @lg:items-end justify-center">
                    {deal.code ? (
                      <CopyCodeButton
                        code={deal.code}
                        offerSlug={offerSlug}
                        offerName={offerName}
                        offerLogo={offerLogo}
                        promoTitle={deal.title}
                        promoNote={deal.description}
                        cashbackLabel={cashbackDisplayLabel}
                        revealUrl={deal.revealUrl}
                        revealId={deal.revealId}
                        className="w-full @lg:w-auto justify-center"
                      />
                    ) : (
                      <DealRevealButton
                        offerSlug={offerSlug}
                        offerName={offerName}
                        offerLogo={offerLogo}
                        promoTitle={deal.title}
                        promoNote={deal.description}
                        cashbackLabel={cashbackDisplayLabel}
                        revealUrl={deal.revealUrl}
                        revealId={deal.revealId}
                        label={deal.ctaLabel}
                        categorySlug={categorySlug}
                        hasCashback={cashbackAllowed}
                        gaLocation={
                          deal.tone === "cashback"
                            ? "offer_deal_list_cashback"
                            : deal.isRealPromo
                              ? "offer_promo_list_deal"
                              : "offer_evergreen_deal"
                        }
                        size="md"
                        className="w-full @lg:w-auto min-w-[152px]"
                      />
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
