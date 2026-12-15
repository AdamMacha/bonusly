"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

export interface HeroPartnerLogo {
  slug: string;
  name: string;
  logo: string;
}

function PartnerLogoItem({
  partner,
  duplicate = false,
  compact = false,
}: {
  partner: HeroPartnerLogo;
  duplicate?: boolean;
  compact?: boolean;
}) {
  const isSvg = partner.logo.endsWith(".svg");

  return (
    <Link
      href={`/nabidky/${partner.slug}`}
      tabIndex={duplicate ? -1 : undefined}
      title={partner.name}
      aria-label={duplicate ? undefined : partner.name}
      className={`group/logo relative flex items-center justify-center shrink-0 rounded-lg ${
        compact ? "px-4 py-1.5" : "px-6 sm:px-8 py-2"
      }`}
    >
      <div
        className={`relative flex items-center justify-center ${
          compact ? "h-6 w-24" : "h-7 sm:h-8 w-28 sm:w-32"
        }`}
      >
        <Image
          src={partner.logo}
          alt={duplicate ? "" : partner.name}
          fill
          sizes={compact ? "96px" : "128px"}
          unoptimized={isSvg}
          className="object-contain object-center select-none pointer-events-none grayscale invert contrast-125 brightness-115 mix-blend-screen opacity-65 group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100 transition-opacity duration-200"
        />
      </div>
    </Link>
  );
}

export function HeroPartnerMarquee({
  partners,
  compact = false,
}: {
  partners: HeroPartnerLogo[];
  compact?: boolean;
}) {
  const [paused, setPaused] = useState(false);

  if (partners.length === 0) return null;

  return (
    <div
      className="relative border-t border-white/[0.07] bg-navy"
      aria-label="Naši nejznámější partneři"
    >
      <div
        className={
          compact
            ? "px-4 pt-3.5 pb-4"
            : "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-6 sm:pt-6 sm:pb-7"
        }
      >
        <div
          className={`flex items-center justify-between gap-3 ${
            compact ? "mb-2.5" : "mb-3.5"
          }`}
        >
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400/80">
            Ověření partneři &amp; nejznámější značky
          </p>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={
              paused
                ? "Spustit posouvání log partnerů"
                : "Pozastavit posouvání log partnerů"
            }
            title={paused ? "Spustit posouvání" : "Pozastavit posouvání"}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] sm:text-[11px] font-medium text-slate-400 hover:border-white/20 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {paused ? (
              <>
                <svg
                  className="h-2.5 w-2.5 fill-current"
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                >
                  <path d="M2.5 1.75v8.5L10 6 2.5 1.75Z" />
                </svg>
                Spustit
              </>
            ) : (
              <>
                <svg
                  className="h-2.5 w-2.5 fill-current"
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                >
                  <rect x="2.25" y="1.75" width="2.5" height="8.5" rx="0.6" />
                  <rect x="7.25" y="1.75" width="2.5" height="8.5" rx="0.6" />
                </svg>
                Pauza
              </>
            )}
          </button>
        </div>

        <div className="hero-marquee-container relative overflow-hidden bg-navy">
          {/* Edge fade overlays */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 z-10 bg-gradient-to-r from-navy to-transparent ${
              compact ? "w-8" : "w-14 sm:w-24"
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-0 z-10 bg-gradient-to-l from-navy to-transparent ${
              compact ? "w-8" : "w-14 sm:w-24"
            }`}
          />

          <div
            className="hero-marquee-track items-center bg-navy"
            data-paused={paused ? "true" : "false"}
          >
            <div className="flex items-center shrink-0">
              {partners.map((partner) => (
                <PartnerLogoItem
                  key={partner.slug}
                  partner={partner}
                  compact={compact}
                />
              ))}
            </div>
            <div className="flex items-center shrink-0" aria-hidden="true">
              {partners.map((partner) => (
                <PartnerLogoItem
                  key={`dup-${partner.slug}`}
                  partner={partner}
                  duplicate
                  compact={compact}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
