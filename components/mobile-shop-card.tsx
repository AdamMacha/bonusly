import Link from "next/link";
import { OfferLogo } from "./offer-logo";

export interface MobileShopCardItem {
  slug: string;
  name: string;
  logo?: string | null;
  cashbackLabel?: string | null;
  bonus?: string | null;
  promoCode?: string | null;
  categorySlug?: string;
}

interface ParsedReward {
  prefix: string;
  highlight: string;
  suffix: string;
  isCashback: boolean;
}

function parseMobileReward(
  cashbackLabel?: string | null,
  bonus?: string | null
): ParsedReward {
  const cb = cashbackLabel?.trim();
  if (cb) {
    // Např. "Cashback až 3,5 %", "Cashback 5 %", "Cashback až 1 000 Kč", "BONUSLY odměna 500 Kč"
    const pctMatch = cb.match(/(až\s+)?(\d+(?:[.,]\d+)?\s*%)/i);
    if (pctMatch) {
      return {
        prefix: pctMatch[1] ? "až" : "",
        highlight: pctMatch[2].replace(/\s+/g, " ").trim(),
        suffix: "zpět z nákupu",
        isCashback: true,
      };
    }
    const czkMatch = cb.match(/(až\s+)?(\d[\d\s]*\s*Kč)/i);
    if (czkMatch) {
      const isReward = /odměna|bonus/i.test(cb);
      return {
        prefix: czkMatch[1] ? "až" : "",
        highlight: czkMatch[2].replace(/\s+/g, " ").trim(),
        suffix: isReward ? "odměna BONUSLY" : "cashback zpět",
        isCashback: true,
      };
    }
    return {
      prefix: "",
      highlight: cb.replace(/^Cashback\s+/i, ""),
      suffix: "zpět z nákupu",
      isCashback: true,
    };
  }

  const b = bonus?.trim() || "";
  const bonusCzk = b.match(/(až\s+)?(\d[\d\s]*\s*Kč)/i);
  if (bonusCzk) {
    return {
      prefix: bonusCzk[1] ? "až" : "",
      highlight: bonusCzk[2].replace(/\s+/g, " ").trim(),
      suffix: "bonus na účet",
      isCashback: false,
    };
  }
  const bonusPct = b.match(/(až\s+)?(\d+(?:[.,]\d+)?\s*%)/i);
  if (bonusPct) {
    return {
      prefix: bonusPct[1] ? "až" : "",
      highlight: bonusPct[2].replace(/\s+/g, " ").trim(),
      suffix: "výhoda / sleva",
      isCashback: false,
    };
  }

  return {
    prefix: "",
    highlight: b || "Ověřená nabídka",
    suffix: "více informací",
    isCashback: false,
  };
}

export function MobileShopCard({ item }: { item: MobileShopCardItem }) {
  const reward = parseMobileReward(item.cashbackLabel, item.bonus);

  return (
    <Link
      href={`/nabidky/${item.slug}`}
      className="group relative flex flex-col items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-3 pt-4 pb-3.5 text-center shadow-[0_1px_4px_rgba(11,18,32,0.04)] active:scale-[0.98] transition-all"
    >
      {item.promoCode && (
        <span className="absolute top-2 right-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-800">
          Kód
        </span>
      )}

      {/* Prominent centered brand logo */}
      <div className="h-14 w-full flex items-center justify-center">
        <OfferLogo logo={item.logo} name={item.name} size="mobile-tile" />
      </div>

      {/* Subtle wavy divider (clean scannable separation like Tipli) */}
      <svg
        viewBox="0 0 64 6"
        fill="none"
        aria-hidden="true"
        className="w-14 h-1.5 text-slate-200 my-2.5 shrink-0"
      >
        <path
          d="M1 3C4.5 1 8.5 5 12 3C15.5 1 19.5 5 23 3C26.5 1 30.5 5 34 3C37.5 1 41.5 5 45 3C48.5 1 52.5 5 56 3C59.5 1 61.5 4 63 3"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>

      {/* Bold emerald cashback / bonus number */}
      <div className="w-full">
        <div className="flex items-baseline justify-center gap-1 leading-none">
          {reward.prefix && (
            <span className="text-xs font-medium text-slate-600">{reward.prefix}</span>
          )}
          <span
            className={
              reward.highlight.length <= 10
                ? "text-xl font-extrabold tracking-tight text-green-dark"
                : "text-sm font-extrabold leading-tight text-green-dark line-clamp-2"
            }
          >
            {reward.highlight}
          </span>
        </div>
        <p className="mt-1 text-[11px] font-medium text-slate-500 leading-tight">
          {reward.suffix}
        </p>
        <p className="mt-1.5 text-[11px] font-semibold text-navy/80 truncate">
          {item.name}
        </p>
      </div>
    </Link>
  );
}
