"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MobileShopCard, type MobileShopCardItem } from "./mobile-shop-card";

interface MobileCategoryPill {
  slug: string;
  name: string;
  count: number;
}

interface MobileHomeViewProps {
  offers: MobileShopCardItem[];
  categories: MobileCategoryPill[];
  totalOfferCount: number;
}

export function MobileHomeView({
  offers,
  categories,
  totalOfferCount,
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

  return (
    <section className="md:hidden bg-white">
      {/* Kompaktní, přehledná mobilní Hero sekce */}
      <div className="relative overflow-hidden bg-navy px-4 pt-5 pb-6 text-white">
        <div className="pointer-events-none absolute -top-16 right-0 h-44 w-44 rounded-full bg-green/15 blur-3xl" />

        <div className="relative">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/5 border border-white/10 px-3 py-1 mb-3">
            <span className="h-1.5 w-1.5 rounded-full bg-green animate-pulse-green" />
            <span className="text-[11px] font-medium text-slate-300">
              Přes {roundedOfferCount} ověřených nabídek v ČR
            </span>
          </div>

          <h1 className="text-[26px] font-extrabold tracking-tight leading-[1.15] text-white text-balance">
            Objev bonusy, slevy a výhody, které se{" "}
            <span className="text-green">vyplatí</span>.
          </h1>

          <p className="mt-2.5 text-[13px] text-slate-300 leading-relaxed">
            Bankovní bonusy až 3 000 Kč, ověřené slevové kódy i férový cashback 50/50 na jednom místě.
          </p>

          {/* Kompaktní +50 Kč vstupní bonus mini-banner */}
          <Link
            href="/prihlaseni"
            className="mt-4 flex items-center justify-between gap-2.5 rounded-xl border border-green/35 bg-gradient-to-r from-green/15 via-white/[0.04] to-amber-400/10 px-3.5 py-2.5 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green/20 border border-green/30 text-sm"
              >
                🎁
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white leading-tight">
                  Registrace zdarma ={" "}
                  <span className="text-amber-300 font-extrabold">+50 Kč bonus</span>
                </p>
                <p className="text-[11px] text-slate-300/90 truncate">
                  Výplata z peněženky už od 250 Kč
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-navy">
              Získat →
            </span>
          </Link>

          {/* Dvě přehledná CTA tlačítka vedle sebe */}
          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <Link
              href="/nabidky"
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-green px-3 py-2.5 text-xs font-bold text-navy shadow-xs hover:bg-green-light transition-colors"
            >
              Všechny nabídky →
            </Link>
            <Link
              href="/akce-a-kupony"
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              🔥 Akce &amp; kódy
            </Link>
          </div>
        </div>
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
