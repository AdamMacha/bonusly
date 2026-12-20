"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getTransactionSourceMeta } from "@/lib/admin-notifications";

export interface BellTransactionItem {
  id: string;
  source: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  offerName: string | null;
  description: string | null;
  userEmail: string | null;
  grossCommission: number | null;
  amount: number;
  createdAt: string;
  isNew: boolean;
}

interface TransactionBellProps {
  initialUnseenCount: number;
  recentTransactions: BellTransactionItem[];
  renderTimeIso: string;
}

function formatCzDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("cs-CZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatStatusLabel(status: BellTransactionItem["status"]): {
  label: string;
  className: string;
} {
  if (status === "APPROVED") {
    return {
      label: "Schváleno",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (status === "REJECTED") {
    return {
      label: "Zamítnuto",
      className: "bg-red-50 text-red-700 border-red-200",
    };
  }
  return {
    label: "Čeká",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  };
}

export function TransactionBell({
  initialUnseenCount,
  recentTransactions,
  renderTimeIso,
}: TransactionBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [markedSeenFor, setMarkedSeenFor] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unseenCount = markedSeenFor === renderTimeIso ? 0 : initialUnseenCount;

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  async function handleMarkAllSeen() {
    if (marking) return;
    setMarking(true);
    try {
      const res = await fetch("/api/admin/transactions/mark-seen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seenAt: renderTimeIso }),
      });
      if (res.ok) {
        setMarkedSeenFor(renderTimeIso);
        router.refresh();
      }
    } finally {
      setMarking(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unseenCount > 0
            ? `Notifikace: ${unseenCount} nových transakcí`
            : "Notifikace transakcí"
        }
        aria-expanded={open}
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
          unseenCount > 0
            ? "border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-navy"
        }`}
      >
        <svg
          className="h-4.5 w-4.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unseenCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-[1.2rem] h-[1.2rem] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold leading-none text-white shadow-sm ring-2 ring-slate-50">
            {unseenCount > 99 ? "99+" : unseenCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-navy">Transakce</h3>
              {unseenCount > 0 ? (
                <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {unseenCount} nových
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  Vše přečteno
                </span>
              )}
            </div>
            {unseenCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllSeen}
                disabled={marking}
                className="text-[11px] font-semibold text-slate-600 hover:text-navy underline underline-offset-2 cursor-pointer disabled:opacity-50"
              >
                {marking ? "Ukládám…" : "Označit přečtené"}
              </button>
            )}
          </div>

          {recentTransactions.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              Zatím nebyly zaznamenány žádné transakce.
            </div>
          ) : (
            <ul className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const sourceMeta = getTransactionSourceMeta(tx.source);
                const statusMeta = formatStatusLabel(tx.status);
                const gross = tx.grossCommission ?? tx.amount;
                const highlight = tx.isNew && unseenCount > 0;
                return (
                  <li key={tx.id}>
                    <Link
                      href="/admin/transakce"
                      onClick={() => setOpen(false)}
                      className={`block px-4 py-3 transition-colors hover:bg-slate-50 ${
                        highlight ? "bg-rose-50/35" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            {highlight && (
                              <span
                                className="h-2 w-2 rounded-full bg-rose-500 shrink-0"
                                aria-label="Nová transakce"
                              />
                            )}
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none ${sourceMeta.badgeClass}`}
                            >
                              {sourceMeta.label}
                            </span>
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-navy truncate">
                            {tx.offerName || tx.description || "Transakce"}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {tx.userEmail || "Anonymní proklik"} ·{" "}
                            <span className="tabular-nums">{formatCzDateTime(tx.createdAt)}</span>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-extrabold text-navy tabular-nums">
                            {gross.toLocaleString("cs-CZ")} Kč
                          </p>
                          {tx.amount > 0 && (
                            <p className="text-[10px] font-semibold text-emerald-700 tabular-nums">
                              CB: {tx.amount.toLocaleString("cs-CZ")} Kč
                            </p>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
            <Link
              href="/admin/transakce"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1 text-xs font-bold text-navy hover:text-green-dark transition-colors"
            >
              Zobrazit všechny transakce <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
