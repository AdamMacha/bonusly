import Link from "next/link";
import { OfferLogo } from "./offer-logo";
import { CopyCodeButton } from "./copy-code-button";
import { formatCzDate } from "@/lib/date";

export interface ArticleDealItem {
  id: string;
  offerSlug: string;
  offerName: string;
  offerLogo: string | null;
  offerTrackingSlug: string;
  categorySlug: string;
  cashbackLabel: string | null;
  title: string;
  badge: string | null;
  code: string | null;
  validUntil: Date | null;
  promoTrackingSlug: string;
}

interface ArticleDealsWidgetProps {
  deals: ArticleDealItem[];
  title?: string;
}

function normalizeShortCashback(label: string | null): string | null {
  if (!label) return null;
  return label.replace(/^Cashback\s+/i, "CB ").replace(/^ZISKLY odměna\s+/i, "Bonus ");
}

/**
 * Interaktivní přehled ověřených kódů a povánočních/akčních nabídek zmíněných v článku.
 * U kódů využívá Tipli Click-to-Reveal (CopyCodeButton) -> zkopíruje kód a nastaví cookie.
 */
export function ArticleDealsWidget({
  deals,
  title = "Ověřené slevové kódy a akce k tomuto článku",
}: ArticleDealsWidgetProps) {
  if (deals.length === 0) return null;

  return (
    <section
      id="overene-kody"
      aria-label={title}
      className="my-8 scroll-mt-24 rounded-2xl border border-emerald-200/90 bg-white shadow-sm overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-navy via-slate-900 to-emerald-950 px-4 sm:px-5 py-3.5 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <span aria-hidden="true" className="text-base">
            🎟️
          </span>
          <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
            {title}
          </h2>
        </div>
        <span className="inline-flex items-center rounded-full bg-green/20 border border-green/35 px-2.5 py-0.5 text-[11px] font-bold text-green-light whitespace-nowrap">
          {deals.length} živých akcí · 1-klik kopírování
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {deals.map((deal) => {
          const shortCb = normalizeShortCashback(deal.cashbackLabel);
          const revealUrl = `/go/promo/${deal.promoTrackingSlug}`;
          const validText = deal.validUntil
            ? `do ${formatCzDate(deal.validUntil, { day: "numeric", month: "numeric", year: "numeric" })}`
            : null;

          return (
            <div
              key={deal.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-emerald-50/35 transition-colors"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                <Link href={`/nabidky/${deal.offerSlug}`} className="shrink-0">
                  <OfferLogo
                    logo={deal.offerLogo}
                    name={deal.offerName}
                    size="sticky"
                    alt={deal.offerName}
                    fallback="navy-initial"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link
                      href={`/nabidky/${deal.offerSlug}`}
                      className="text-sm font-extrabold text-navy hover:text-green-dark transition-colors"
                    >
                      {deal.offerName}
                    </Link>
                    {shortCb && (
                      <span className="inline-flex items-center rounded-md bg-green/12 px-1.5 py-0.5 text-[11px] font-bold text-green-dark whitespace-nowrap">
                        {shortCb}
                      </span>
                    )}
                    {deal.badge && (
                      <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 whitespace-nowrap">
                        {deal.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 leading-snug line-clamp-2">
                    {deal.title}
                    {validText && <span className="text-slate-400"> · {validText}</span>}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
                {deal.code ? (
                  <CopyCodeButton
                    code={deal.code}
                    offerSlug={deal.offerSlug}
                    offerName={deal.offerName}
                    offerLogo={deal.offerLogo}
                    promoTitle={deal.title}
                    cashbackLabel={deal.cashbackLabel}
                    revealUrl={revealUrl}
                    revealId={deal.promoTrackingSlug}
                    size="sm"
                  />
                ) : (
                  <a
                    href={revealUrl}
                    target="_blank"
                    rel="nofollow sponsored noopener"
                    data-ga-offer={deal.offerSlug}
                    data-ga-category={deal.categorySlug}
                    data-ga-location="article_deals_table"
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-green hover:bg-green-light px-3.5 py-2 text-xs font-extrabold text-navy shadow-xs transition-colors whitespace-nowrap"
                  >
                    Aktivovat
                    <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 sm:px-5 py-2.5 text-xs text-slate-500">
        <span>Všechny kódy zde jsou ověřené a kombinovatelné s 50/50 cashbackem.</span>
        <Link
          href="/akce-a-kupony"
          className="font-bold text-green-dark hover:text-navy whitespace-nowrap"
        >
          Všechny kupóny →
        </Link>
      </div>
    </section>
  );
}
