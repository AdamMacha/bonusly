"use client";

import { useState, useTransition } from "react";
import { triggerCouponSync } from "@/lib/actions/admin-wallet";

export function SyncCouponsButton({ disabled = false }: { disabled?: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleClick = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await triggerCouponSync();
      setFeedback({ ok: res.success, text: res.message });
    });
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending || disabled}
        title="Stáhnout nové slevové kupóny a akce z eHUB API, CJ.com API, Dognet API a AffiliatePort"
        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-navy hover:bg-amber-300 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
      >
        <span>{isPending ? "⏳" : "🏷️"}</span>
        <span>{isPending ? "Synchronizuji kupóny..." : "Synchronizovat kupóny"}</span>
      </button>
      {feedback && (
        <p
          className={`text-[11px] font-medium rounded-lg px-2.5 py-1 max-w-md text-right ${
            feedback.ok
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
