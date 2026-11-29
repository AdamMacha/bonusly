"use client";

import { useState } from "react";
import { REFERRAL_BONUS_AMOUNT, REFERRAL_BONUS_THRESHOLD } from "@/lib/rewards";

interface ReferralCardProps {
  referralUrl: string;
  referralCode: string;
  invitedCount: number;
  pendingReferralAmount: number;
  approvedReferralAmount: number;
}

export function ReferralCard({
  referralUrl,
  referralCode,
  invitedCount,
  pendingReferralAmount,
  approvedReferralAmount,
}: ReferralCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-labelledby="referral-heading"
      className="rounded-2xl bg-gradient-to-br from-navy via-navy-light to-[#152238] border border-amber-400/35 p-6 text-white shadow-lg"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <span aria-hidden="true">🤝</span> Pozvi kamaráda · +{REFERRAL_BONUS_AMOUNT} Kč pro oba
          </span>
          <h2 id="referral-heading" className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Doporuč BONUSLY a získej{" "}
            <span className="text-amber-300">+{REFERRAL_BONUS_AMOUNT} Kč</span> za každého kamaráda
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Pošli kamarádovi svůj unikátní odkaz. Nejdříve kamarád získá{" "}
            <strong className="text-white">{REFERRAL_BONUS_THRESHOLD} Kč schváleného cashbacku</strong> a
            připíšeme mu <strong className="text-amber-300">+{REFERRAL_BONUS_AMOUNT} Kč</strong>. Tím se
            ti v peněžence odemkne možnost získat tvůj bonus{" "}
            <strong className="text-amber-300">+{REFERRAL_BONUS_AMOUNT} Kč</strong> po nasbírání{" "}
            <strong className="text-white">{REFERRAL_BONUS_THRESHOLD} Kč cashbacku</strong> od té doby.
          </p>
        </div>

        <div className="w-full lg:w-[24rem] shrink-0 space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 p-1.5">
            <input
              type="text"
              readOnly
              value={referralUrl}
              aria-label="Tvůj doporučovací odkaz"
              onFocus={(e) => e.currentTarget.select()}
              className="w-full bg-transparent px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none truncate"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                copied
                  ? "bg-green text-navy"
                  : "bg-amber-400 text-navy hover:bg-amber-300"
              }`}
            >
              {copied ? "✓ Zkopírováno" : "Kopírovat"}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/5 border border-white/10 px-2 py-2">
              <span className="block text-base font-extrabold text-white tabular-nums">{invitedCount}</span>
              <span className="block text-[10px] text-slate-400">Pozvaných</span>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 px-2 py-2">
              <span className="block text-base font-extrabold text-amber-300 tabular-nums">
                {pendingReferralAmount.toLocaleString("cs-CZ")} Kč
              </span>
              <span className="block text-[10px] text-slate-400">Čekající</span>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 px-2 py-2">
              <span className="block text-base font-extrabold text-green-light tabular-nums">
                {approvedReferralAmount.toLocaleString("cs-CZ")} Kč
              </span>
              <span className="block text-[10px] text-slate-400">Připsáno</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 text-center lg:text-right">
            Tvůj kód: <code className="font-mono font-bold text-slate-200">{referralCode}</code>
          </p>
        </div>
      </div>
    </section>
  );
}
