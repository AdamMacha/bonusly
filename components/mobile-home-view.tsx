"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MobileShopCard, type MobileShopCardItem } from "./mobile-shop-card";
import { HeroPartnerMarquee, type HeroPartnerLogo } from "./hero-partner-marquee";

interface MobileCategoryPill {
  slug: string;
  name: string;
  count: number;
}

interface MobileHomeViewProps {
  offers: MobileShopCardItem[];
  categories: MobileCategoryPill[];
  totalOfferCount: number;
  marqueePartners?: HeroPartnerLogo[];
}

export function MobileHomeView({
  offers,
  categories,
  totalOfferCount,
  marqueePartners: marqueePartnersProp,
}: MobileHomeViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [mode, setMode] = useState<"popular" | "cashback">("popular");

  const filteredOffers = useMemo(() => {
    let list = offers;
    if (selectedCategory !== "all") {
      list = list.filter((o) => o.categorySlug === selectedCategory);
    }
    if (mode === "cashback") {
      list = list.filter((o) => Boolean(o.cashbackLabel));
    }
    return list.slice(0, 12);
  }, [offers, selectedCategory, mode]);

  const activeCategoryName =
    selectedCategory === "all"
      ? mode === "cashback"
        ? "Top obchody s cashbackem"
        : "Nejoblíbenější obchody"
      : categories.find((c) => c.slug === selectedCategory)?.name || "Vybraná kategorie";

  const roundedOfferCount = Math.floor(totalOfferCount / 10) * 10;
  const marqueePartners = useMemo(
    () =>
      marqueePartnersProp && marqueePartnersProp.length > 0
        ? marqueePartnersProp
        : offers
            .filter((o): o is MobileShopCardItem & { logo: string } => Boolean(o.logo))
            .slice(0, 18)
            .map((o) => ({ slug: o.slug, name: o.name, logo: o.logo })),
    [marqueePartnersProp, offers]
  );

  return (
    <section className="md:hidden bg-white">
      {/* Moderní, vzdušná mobilní Hero sekce */}
      <div className="relative overflow-hidden bg-navy text-white">
        <div className="relative px-5 pt-8 pb-6">
        {/* Jemný mřížkový vzor sladěný s desktopovým Hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />
        {/* Ambientní záře */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-[-3rem] h-56 w-56 rounded-full bg-green/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-[-3rem] h-52 w-52 rounded-full bg-amber-400/10 blur-3xl"
        />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] border border-white/10 px-3.5 py-1.5 mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-green animate-pulse-green" />
            <span className="text-[11px] font-medium text-slate-300">
              Ověřené nabídky · Pravidelně aktualizujeme
            </span>
          </div>

          <h1 className="text-[32px] font-extrabold tracking-tight leading-[1.12] text-white text-balance">
            Objev bonusy, slevy a výhody, které se{" "}
            <span className="text-green">vyplatí</span>.
          </h1>

          <p className="mt-3.5 text-[15px] text-slate-300 leading-relaxed">
            Porovnáváme přes {roundedOfferCount} ověřených nabídek v ČR — bankovní bonusy až 3 000 Kč, slevové kódy i férový cashback 50/50.
          </p>

          {/* 3 přehledné důvěryhodnostní metriky */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2.5 text-center backdrop-blur-xs">
              <div className="text-base font-extrabold text-white leading-none">
                {roundedOfferCount}+
              </div>
              <div className="mt-1 text-[10px] font-medium text-slate-400">
                ověřených značek
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2.5 text-center backdrop-blur-xs">
              <div className="text-base font-extrabold text-green leading-none">
                50 / 50
              </div>
              <div className="mt-1 text-[10px] font-medium text-slate-400">
                férový cashback
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2.5 text-center backdrop-blur-xs">
              <div className="text-base font-extrabold text-amber-300 leading-none">
                od 250 Kč
              </div>
              <div className="mt-1 text-[10px] font-medium text-slate-400">
                výplata na účet
              </div>
            </div>
          </div>

          {/* Prémiový +50 Kč vstupní bonus banner */}
          <Link
            href="/prihlaseni"
            className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-green/35 bg-gradient-to-r from-green/15 via-white/[0.05] to-amber-400/12 px-4 py-3.5 shadow-md shadow-black/20 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green/20 border border-green/35 text-lg shadow-inner"
              >
                🎁
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-white leading-snug">
                  Vstupní bonus{" "}
                  <span className="text-amber-300 font-extrabold">+50 Kč</span> za registraci
                </p>
                <p className="text-[11px] text-slate-300/90 truncate">
                  Zdarma za 30 sekund · přes Google i e-mail
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-amber-300 px-3 py-2 text-xs font-extrabold text-navy shadow-xs">
              Získat →
            </span>
          </Link>

          {/* Dvě výrazná moderní CTA tlačítka */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link
              href="/nabidky"
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-green px-4 py-3 text-[13px] font-bold text-navy shadow-lg shadow-green/20 hover:bg-green-light transition-all"
            >
              Prozkoumat nabídky →
            </Link>
            <Link
              href="/akce-a-kupony"
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-[13px] font-semibold text-white hover:bg-white/10 transition-colors"
            >
              🔥 Akce &amp; kódy
            </Link>
          </div>
        </div>
        </div>

        {/* Černobílý běžící carousel partnerů i v mobilní Hero sekci */}
        {marqueePartners.length > 0 && (
          <HeroPartnerMarquee partners={marqueePartners} compact />
        )}
      </div>

      {/* Horizontálně posouvatelné pilulky kategorií hned pod Hero */}
      <div className="pt-4 pb-3 border-b border-slate-100">
        <div className="px-4 text-center">
          <h2 className="text-[17px] font-extrabold tracking-tight text-navy">
            Obchody s cashbackem a bonusy
          </h2>
        </div>

        {/* Horizontally scrollable category pills with counts */}
        <div
          role="region"
          aria-label="Kategorie obchodů"
          className="mt-3 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`snap-start shrink-0 inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl px-4 py-2 text-[13px] font-semibold transition-all cursor-pointer ${
              selectedCategory === "all"
                ? "bg-navy text-white shadow-xs"
                : "border border-slate-200 bg-white text-navy hover:border-green/40"
            }`}
          >
            <span>Vše</span>
            <span
              className={
                selectedCategory === "all"
                  ? "text-green-light font-bold"
                  : "text-green-dark font-semibold"
              }
            >
              ({totalOfferCount})
            </span>
          </button>

          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`snap-start shrink-0 inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl px-4 py-2 text-[13px] font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-navy text-white shadow-xs"
                    : "border border-slate-200 bg-white text-navy hover:border-green/40"
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={
                    active
                      ? "text-green-light font-bold"
                      : "text-green-dark font-semibold"
                  }
                >
                  ({cat.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bright light-gray shop showcase grid (immediate above-the-fold scannability) */}
      <div className="bg-slate-50/90 px-4 pt-5 pb-7 border-b border-slate-200/70">
        <div className="text-center mb-3.5">
          <h2 className="text-[17px] font-extrabold text-navy tracking-tight">
            {activeCategoryName}
          </h2>
        </div>

        {/* Clean full-width filter pill switch (mirrors Tipli's clean secondary button) */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={() => setMode("popular")}
            className={`min-h-[42px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              mode === "popular"
                ? "bg-white border-navy/25 text-navy shadow-2xs"
                : "bg-transparent border-slate-200 text-slate-500"
            }`}
          >
            Nejoblíbenější
          </button>
          <button
            type="button"
            onClick={() => setMode("cashback")}
            className={`min-h-[42px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              mode === "cashback"
                ? "bg-white border-green/50 text-green-dark shadow-2xs"
                : "bg-transparent border-slate-200 text-slate-500"
            }`}
          >
            💰 Jen s cashbackem
          </button>
        </div>

        {/* 2-column bright white shop grid */}
        <div className="grid grid-cols-2 gap-3">
          {filteredOffers.map((item) => (
            <MobileShopCard key={item.slug} item={item} />
          ))}
        </div>

        {/* Quick action footer links */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Link
            href={
              selectedCategory === "all"
                ? "/nabidky"
                : `/kategorie/${selectedCategory}`
            }
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-green px-3 py-2.5 text-xs font-bold text-navy shadow-xs hover:bg-green-light transition-colors"
          >
            Všech {totalOfferCount} obchodů →
          </Link>
          <Link
            href="/akce-a-kupony"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-navy hover:border-green/40 transition-colors"
          >
            🔥 Slevové kupóny
          </Link>
        </div>
      </div>
    </section>
  );
}
