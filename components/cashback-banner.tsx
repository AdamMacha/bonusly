"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchClientAuthState } from "@/lib/client-session";

interface CashbackBannerProps {
  cashbackAllowed?: boolean;
  userCashbackLabel?: string | null;
  rewardAmount?: number | null;
  bonusText?: string | null;
  variant?: "prominent" | "compact";
  className?: string;
}

export function CashbackBanner({
  cashbackAllowed,
  userCashbackLabel,
  rewardAmount,
  variant = "prominent",
  className = "",
}: CashbackBannerProps) {
  const [isAuth, setIsAuth] = useState(false);

  const hasFixedReward = Boolean(rewardAmount && rewardAmount > 0);
  const enabled = cashbackAllowed !== undefined ? cashbackAllowed : hasFixedReward;
  const displayLabel =
    userCashbackLabel?.trim() ||
    (hasFixedReward && rewardAmount
      ? `${rewardAmount.toLocaleString("cs-CZ")} Kč`
      : null);

  useEffect(() => {
    if (!enabled || !displayLabel) return;
    let active = true;
    fetchClientAuthState().then((auth) => {
      if (active && auth) {
        setIsAuth(true);
      }
    });
    return () => {
      active = false;
    };
  }, [enabled, displayLabel]);

  // Zobrazujeme výhradně u nabídek s explicitně povoleným cashbackem
  // (striktně dodržuje zákaz cashbacku u partnerských programů).
  if (!enabled || !displayLabel) {
    return null;
  }

  const normalizedLabel = /^cashback|^ziskly/i.test(displayLabel)
    ? displayLabel
    : `Cashback ${displayLabel}`;

  if (variant === "compact") {
    if (isAuth) {
      return (
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-emerald-50 border border-emerald-300/80 px-4 py-3 text-sm text-emerald-950 ${className}`}
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white text-xs font-bold"
            >
              ✓
            </span>
            <p className="leading-snug">
              <strong className="font-bold">Cashback aktivní ({displayLabel}):</strong>{" "}
              <span className="text-emerald-900">
                Tvůj proklik měříme a odměnu připíšeme do{" "}
                <Link href="/dashboard" className="font-bold underline underline-offset-2">
                  peněženky
                </Link>
                .
              </span>
            </p>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-navy px-4 py-3.5 text-white border border-amber-400/35 shadow-sm ${className}`}
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 border border-amber-400/30 text-lg"
          >
            💰
          </span>
          <div className="text-sm leading-snug">
            <strong className="font-extrabold text-amber-300">{normalizedLabel} navíc</strong>{" "}
            <span className="text-slate-200">do tvé ZISKLY peněženky po přihlášení zdarma.</span>
          </div>
        </div>
        <Link
          href="/prihlaseni"
          className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-navy hover:bg-amber-300 transition-colors self-start sm:self-auto"
        >
          Aktivovat cashback <span aria-hidden="true">→</span>
        </Link>
      </div>
    );
  }

  // Prominent variant for /nabidky/[slug]
  if (isAuth) {
    return (
      <section
        id="ziskly-cashback"
        aria-label="Aktivní ZISKLY cashback"
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-50 via-green/10 to-white border-2 border-emerald-400/70 p-5 sm:p-6 shadow-sm ${className}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-200 animate-pulse" />
                Cashback aktivní
              </span>
              <span className="inline-flex items-center rounded-full bg-white border border-emerald-300 px-3 py-0.5 text-xs font-extrabold text-emerald-900">
                💰 {displayLabel}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-navy leading-snug">
              Odměna <span className="text-emerald-700">{normalizedLabel}</span> je pro vás připravena
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed max-w-2xl">
              Jste přihlášeni — po kliknutí na tlačítko výše váš nákup automaticky změříme a po
              schválení partnerem připíšeme odměnu přímo do vaší{" "}
              <Link
                href="/dashboard"
                className="font-bold text-emerald-800 hover:text-emerald-950 underline underline-offset-2"
              >
                ZISKLY peněženky
              </Link>
              .
            </p>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900 bg-emerald-100/80 border border-emerald-200 rounded-lg px-2.5 py-1.5 w-fit">
              <span aria-hidden="true">🍪</span>
              <span>
                Pro správné připsání v e-shopu vždy <strong>povolte cookies</strong> a vypněte AdBlock.
              </span>
            </p>
          </div>
          <div className="flex flex-row sm:flex-col items-center sm:items-end gap-3 shrink-0">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shadow-xs"
            >
              Moje peněženka <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/jak-funguje-cashback"
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-2 whitespace-nowrap"
            >
              Tipy pro správné připsání
            </Link>
          </div>
        </div>
        <details className="mt-4 pt-3.5 border-t border-emerald-200/80 text-xs text-emerald-950/90 group">
          <summary className="cursor-pointer font-bold text-emerald-900 select-none flex items-center justify-between gap-2 list-none [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true">🛡️</span> Jak nepřijít o cashback (důležité podmínky)
            </span>
            <span aria-hidden="true" className="text-[11px] text-emerald-700 group-open:rotate-180 transition-transform">
              ▼
            </span>
          </summary>
          <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] leading-relaxed text-emerald-900">
            <li className="flex items-start gap-1.5">
              <span aria-hidden="true" className="text-emerald-600 font-bold">✓</span>
              <span>Nakupujte přímo v okně otevřeném z ZISKLY bez přepínání na jiné srovnávače.</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span aria-hidden="true" className="text-emerald-600 font-bold">✓</span>
              <span>Mějte povolené cookies a vypnutý AdBlock (blokátory ruší měření objednávky).</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span aria-hidden="true" className="text-emerald-600 font-bold">✓</span>
              <span>Nepoužívejte slevové kódy z cizích webů — mohou přepsat připsání odměny jinam.</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span aria-hidden="true" className="text-emerald-600 font-bold">✓</span>
              <span>Nákup dokončete v jedné relaci (ideálně do 30 minut od prokliku).</span>
            </li>
          </ul>
        </details>
      </section>
    );
  }

  return (
    <section
      id="ziskly-cashback"
      aria-label="ZISKLY cashback navíc"
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy via-navy-light to-[#152238] border border-amber-400/40 p-5 sm:p-6 text-white shadow-lg ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-400/10 blur-2xl"
      />
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <span aria-hidden="true">💰</span> ZISKLY Cashback · Odměna navíc
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-white">
            Získejte <span className="text-amber-300">{normalizedLabel}</span> navíc
          </h2>

          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            Kromě samotné nabídky partnera vám vrátíme peníze zpět do vaší ZISKLY peněženky — stačí
            se před proklikem za 20 sekund zdarma přihlásit.
          </p>

          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs font-medium text-slate-300">
            <li className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="text-amber-300 font-bold">🎁</span> +50 Kč vstupní bonus
            </li>
            <li className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="text-green-light font-bold">✓</span> Výplata na účet už od 250 Kč
            </li>
            <li className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="text-green-light font-bold">✓</span> Platí i se slevou u partnera
            </li>
          </ul>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 w-fit">
            <span aria-hidden="true">🍪</span>
            <span>
              Pro správné měření nákupu v e-shopu vždy <strong className="text-white">povolte cookies</strong> a vypněte AdBlock.
            </span>
          </p>
        </div>

        <div className="flex flex-col items-stretch sm:items-end gap-2.5 shrink-0">
          <Link
            href="/prihlaseni"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-navy hover:bg-amber-300 transition-all shadow-md shadow-amber-400/20 whitespace-nowrap"
          >
            Aktivovat cashback zdarma <span aria-hidden="true">→</span>
          </Link>
          <Link
            href="/jak-funguje-cashback"
            className="text-center sm:text-right text-xs font-semibold text-slate-300 hover:text-white underline underline-offset-2 transition-colors"
          >
            Jak funguje cashback?
          </Link>
        </div>
      </div>

      <details className="relative mt-4 pt-3.5 border-t border-white/10 text-xs text-slate-300 group">
        <summary className="cursor-pointer font-semibold text-slate-200 hover:text-white select-none flex items-center justify-between gap-2 list-none [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true">🛡️</span> Podmínky pro připsání cashbacku (jak o něj nepřijít)
          </span>
          <span aria-hidden="true" className="text-[11px] text-amber-300 group-open:rotate-180 transition-transform">
            ▼
          </span>
        </summary>
        <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] leading-relaxed text-slate-300">
          <li className="flex items-start gap-1.5">
            <span aria-hidden="true" className="text-amber-300 font-bold">✓</span>
            <span>Přihlaste se do ZISKLY před proklikem a dokončete nákup v otevřeném okně.</span>
          </li>
          <li className="flex items-start gap-1.5">
            <span aria-hidden="true" className="text-amber-300 font-bold">✓</span>
            <span>Povolte cookies a vypněte AdBlock (blokátory mohou zablokovat měření).</span>
          </li>
          <li className="flex items-start gap-1.5">
            <span aria-hidden="true" className="text-amber-300 font-bold">✓</span>
            <span>Nepoužívejte slevové kódy z jiných webů — mohou zrušit připsání cashbacku.</span>
          </li>
          <li className="flex items-start gap-1.5">
            <span aria-hidden="true" className="text-amber-300 font-bold">✓</span>
            <span>Používejte pouze kódy z ZISKLY a dokončete objednávku v jedné relaci.</span>
          </li>
        </ul>
      </details>
    </section>
  );
}
