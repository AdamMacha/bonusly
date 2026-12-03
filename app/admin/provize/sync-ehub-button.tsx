"use client";

import { useState, useTransition } from "react";
import {
  triggerEhubSync,
  triggerCjSync,
  triggerEspolupraceSync,
  triggerCouponSync,
} from "@/lib/actions/admin-wallet";

interface SyncButtonsProps {
  configured: boolean;
  cjConfigured?: boolean;
  espolupraceConfigured?: boolean;
}

export function SyncEhubButton({
  configured,
  cjConfigured = false,
  espolupraceConfigured = false,
}: SyncButtonsProps) {
  const [isPending, startTransition] = useTransition();
  const [activeNetwork, setActiveNetwork] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const runSync = (
    network: "ehub" | "cj" | "espoluprace" | "coupons",
    fn: () => Promise<{ success: boolean; message: string }>
  ) => {
    setFeedback(null);
    setActiveNetwork(network);
    startTransition(async () => {
      const res = await fn();
      setFeedback({ ok: res.success, text: res.message });
      setActiveNetwork(null);
    });
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => runSync("ehub", () => triggerEhubSync(90))}
          disabled={isPending || !configured}
          className="inline-flex items-center gap-1.5 rounded-xl bg-green px-3.5 py-2 text-xs font-bold text-navy hover:bg-green-light transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
        >
          <span>{isPending && activeNetwork === "ehub" ? "⏳" : "🔄"}</span>
          <span>{isPending && activeNetwork === "ehub" ? "Sync eHUB..." : "Sync eHUB"}</span>
        </button>

        <button
          type="button"
          onClick={() => runSync("cj", () => triggerCjSync(90))}
          disabled={isPending || !cjConfigured}
          title={cjConfigured ? "Stáhnout provize z CJ.com API" : "Přidejte CJ_PERSONAL_ACCESS_TOKEN do Vercel env"}
          className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3.5 py-2 text-xs font-bold text-white hover:bg-navy-light transition-colors disabled:opacity-45 cursor-pointer shadow-xs"
        >
          <span>{isPending && activeNetwork === "cj" ? "⏳" : "🔄"}</span>
          <span>{isPending && activeNetwork === "cj" ? "Sync CJ.com..." : "Sync CJ.com"}</span>
        </button>

        <button
          type="button"
          onClick={() => runSync("espoluprace", () => triggerEspolupraceSync(90))}
          disabled={isPending || !espolupraceConfigured}
          title={
            espolupraceConfigured
              ? "Stáhnout konverze z eSpolupráce API"
              : "Přidejte ESPOLUPRACE_API_KEY do Vercel env (nebo použijte S2S postback)"
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-navy hover:bg-slate-50 transition-colors disabled:opacity-45 cursor-pointer shadow-xs"
        >
          <span>{isPending && activeNetwork === "espoluprace" ? "⏳" : "🔄"}</span>
          <span>
            {isPending && activeNetwork === "espoluprace"
              ? "Sync eSpolupráce..."
              : "Sync eSpolupráce"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => runSync("coupons", () => triggerCouponSync())}
          disabled={isPending || (!configured && !cjConfigured)}
          title="Stáhnout aktuální slevové kódy a promo akce z eHUB Vouchers API a CJ Link Search API"
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-navy hover:bg-amber-300 transition-colors disabled:opacity-45 cursor-pointer shadow-xs"
        >
          <span>{isPending && activeNetwork === "coupons" ? "⏳" : "🏷️"}</span>
          <span>
            {isPending && activeNetwork === "coupons"
              ? "Synchronizuji kupóny..."
              : "Synchronizovat kupóny"}
          </span>
        </button>
      </div>

      {(!configured || !cjConfigured || !espolupraceConfigured) && (
        <p className="text-[11px] text-slate-500 text-right">
          Chybějící env klíče:{" "}
          {[
            !configured && "EHUB_API_KEY",
            !cjConfigured && "CJ_PERSONAL_ACCESS_TOKEN",
            !espolupraceConfigured && "ESPOLUPRACE_API_KEY",
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}

      {feedback && (
        <p
          className={`text-xs font-medium rounded-lg px-3 py-1.5 ${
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
