"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { getTransactionSourceMeta } from "@/lib/admin-notifications";

export interface AdminTransactionRow {
  id: string;
  source: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  payoutStatus: string | null;
  affiliateId: string | null;
  orderId: string | null;
  clickId: string | null;
  description: string | null;
  orderAmount: number | null;
  grossCommission: number | null;
  cashbackSharePct: number | null;
  amount: number;
  platformProfit: number | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  offer: {
    id: string;
    name: string;
    slug: string;
    partnerNetwork: string | null;
  } | null;
  isNew: boolean;
}

interface TransactionsTableProps {
  transactions: AdminTransactionRow[];
}

function formatMoney(value: number): string {
  return `${value.toLocaleString("cs-CZ", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} Kč`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("cs-CZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("cs-CZ", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getStatusBadge(status: AdminTransactionRow["status"]): {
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

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function TransactionsTable({ transactions }: TransactionsTableProps) {
  // Zmrazíme ID nových transakcí při načtení stránky, aby zůstaly zvýrazněné i po router.refresh() ze zvonečku
  const [newIds] = useState<Set<string>>(
    () => new Set(transactions.filter((t) => t.isNew).map((t) => t.id))
  );

  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [onlyNew, setOnlyNew] = useState(false);

  const sourcesWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      map.set(tx.source, (map.get(tx.source) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (sourceFilter !== "ALL" && tx.source !== sourceFilter) return false;
      if (statusFilter !== "ALL" && tx.status !== statusFilter) return false;
      if (onlyNew && !newIds.has(tx.id)) return false;
      if (q) {
        const haystack = [
          tx.id,
          tx.source,
          tx.description,
          tx.affiliateId,
          tx.orderId,
          tx.clickId,
          tx.payoutStatus,
          tx.offer?.name,
          tx.offer?.slug,
          tx.user?.email,
          tx.user?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, sourceFilter, statusFilter, onlyNew, search, newIds]);

  const summary = useMemo(() => {
    let totalOrder = 0;
    let totalGross = 0;
    let totalUser = 0;
    let totalProfit = 0;

    for (const tx of filtered) {
      if (tx.status === "REJECTED") continue;
      totalOrder += tx.orderAmount ?? 0;
      const hasGross = tx.grossCommission !== null;
      const gross = tx.grossCommission ?? 0;
      totalGross += gross;
      totalUser += tx.amount;
      totalProfit +=
        tx.platformProfit ?? (hasGross ? Math.max(0, gross - tx.amount) : 0);
    }

    return { totalOrder, totalGross, totalUser, totalProfit };
  }, [filtered]);

  function handleExportCsv() {
    const header = [
      "Datum a čas",
      "Platforma",
      "Stav",
      "Stav sítě",
      "Nabídka",
      "Popis",
      "Uživatel",
      "E-mail",
      "Objednávka (Kč)",
      "Hrubá provize (Kč)",
      "Cashback uživatele (Kč)",
      "Podíl (%)",
      "Zisk ZISKLY (Kč)",
      "Order ID",
      "Affiliate ID",
      "Click ID",
      "Transakce ID",
    ];

    const lines = filtered.map((tx) => {
      const hasGross = tx.grossCommission !== null;
      const gross = tx.grossCommission ?? 0;
      const profit =
        tx.platformProfit ?? (hasGross ? Math.max(0, gross - tx.amount) : "");
      return [
        `${formatDate(tx.createdAt)} ${formatTime(tx.createdAt)}`,
        tx.source,
        tx.status,
        tx.payoutStatus ?? "",
        tx.offer?.name ?? "",
        tx.description ?? "",
        tx.user?.name ?? "",
        tx.user?.email ?? "Anonymní proklik",
        tx.orderAmount ?? "",
        tx.grossCommission ?? "",
        tx.amount,
        tx.cashbackSharePct ?? "",
        profit,
        tx.orderId ?? "",
        tx.affiliateId ?? "",
        tx.clickId ?? "",
        tx.id,
      ]
        .map(escapeCsvCell)
        .join(";");
    });

    const csv = `\uFEFF${header.map(escapeCsvCell).join(";")}\n${lines.join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ziskly-transakce-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip (dynamicky z filtrovaných řádků) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Zobrazeno transakcí
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-black text-navy tabular-nums">
            {filtered.length}
          </p>
          {newIds.size > 0 && (
            <p className="mt-0.5 text-[11px] font-semibold text-rose-600">
              {newIds.size} nových od minula
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Objem objednávek
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-black text-navy tabular-nums">
            {formatMoney(summary.totalOrder)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Bez zamítnutých</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Hrubé provize
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-black text-navy tabular-nums">
            {formatMoney(summary.totalGross)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Ze sítí celkem</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Cashback uživatelů
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-black text-emerald-600 tabular-nums">
            {formatMoney(summary.totalUser)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Včetně bonusů</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Čistý zisk ZISKLY
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-black text-navy tabular-nums">
            {formatMoney(summary.totalProfit)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">Po odečtení CB</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Hledat partnera, e-mail, popis, orderId, affiliateId, clickId…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-green focus:outline-none"
          >
            <option value="ALL">Všechny stavy</option>
            <option value="PENDING">Čeká (PENDING)</option>
            <option value="APPROVED">Schváleno (APPROVED)</option>
            <option value="REJECTED">Zamítnuto (REJECTED)</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <span>📥</span> Export CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSourceFilter("ALL")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              sourceFilter === "ALL"
                ? "border-navy bg-navy text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            Všechny platformy
            <span className="opacity-75">{transactions.length}</span>
          </button>

          {sourcesWithCounts.map(([src, count]) => {
            const meta = getTransactionSourceMeta(src);
            const active = sourceFilter === src;
            return (
              <button
                key={src}
                type="button"
                onClick={() => setSourceFilter(src)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-navy bg-navy text-white"
                    : `${meta.badgeClass} hover:opacity-90`
                }`}
              >
                {meta.label}
                <span className="opacity-75">{count}</span>
              </button>
            );
          })}

          {newIds.size > 0 && (
            <button
              type="button"
              onClick={() => setOnlyNew((prev) => !prev)}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                onlyNew
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              Jen nové ({newIds.size})
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <h3 className="font-bold text-navy">Všechny transakce ({filtered.length})</h3>
          <span className="text-xs text-slate-400">
            Seřazeno od nejnovějších
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-400">
            Žádné transakce neodpovídají zvoleným filtrům.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Datum &amp; čas</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Platforma</th>
                  <th className="px-3 py-3 font-semibold">Partner / Popis</th>
                  <th className="px-3 py-3 font-semibold">Uživatel</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Objednávka</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Hrubá provize</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Cashback uživ.</th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">Zisk ZISKLY</th>
                  <th className="px-3 py-3 font-semibold text-center whitespace-nowrap">Stav</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Identifikátory</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const sourceMeta = getTransactionSourceMeta(tx.source);
                  const statusMeta = getStatusBadge(tx.status);
                  const isHighlighted = newIds.has(tx.id);
                  const hasGross = tx.grossCommission !== null;
                  const profit =
                    tx.platformProfit ??
                    (hasGross ? Math.max(0, (tx.grossCommission ?? 0) - tx.amount) : null);
                  const updatedDiffers =
                    new Date(tx.updatedAt).getTime() - new Date(tx.createdAt).getTime() > 60_000;

                  return (
                    <tr
                      key={tx.id}
                      className={`align-top transition-colors ${
                        isHighlighted
                          ? "bg-rose-50/40 hover:bg-rose-50/70"
                          : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-navy tabular-nums">
                            {formatDate(tx.createdAt)}
                          </span>
                          {isHighlighted && (
                            <span className="inline-flex items-center rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white leading-none">
                              Nové
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {formatTime(tx.createdAt)}
                        </div>
                        {updatedDiffers && (
                          <div
                            className="text-[10px] text-slate-400 tabular-nums mt-0.5"
                            title="Poslední aktualizace"
                          >
                            Akt. {formatDate(tx.updatedAt)} {formatTime(tx.updatedAt).slice(0, 5)}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${sourceMeta.badgeClass}`}
                        >
                          {sourceMeta.label}
                        </span>
                      </td>

                      <td className="px-3 py-3 min-w-[200px] max-w-[300px]">
                        {tx.offer ? (
                          <Link
                            href={`/nabidky/${tx.offer.slug}`}
                            target="_blank"
                            className="font-semibold text-navy hover:text-green-dark transition-colors"
                          >
                            {tx.offer.name}
                          </Link>
                        ) : (
                          <span className="font-semibold text-navy">
                            {tx.description || "Transakce"}
                          </span>
                        )}
                        {tx.description && tx.offer && tx.description !== tx.offer.name && (
                          <p className="text-[11px] text-slate-500 leading-snug mt-0.5 break-words">
                            {tx.description}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        {tx.user ? (
                          <div>
                            <div className="font-medium text-navy">{tx.user.email}</div>
                            {tx.user.name && (
                              <div className="text-[11px] text-slate-400">{tx.user.name}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Anonymní proklik</span>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="text-slate-700 font-medium">
                          {tx.orderAmount ? formatMoney(tx.orderAmount) : "—"}
                        </div>
                        {tx.orderId && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            #{tx.orderId}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap font-semibold text-navy tabular-nums">
                        {hasGross ? formatMoney(tx.grossCommission!) : "—"}
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-bold text-emerald-700">
                          {formatMoney(tx.amount)}
                        </div>
                        {tx.cashbackSharePct !== null && tx.cashbackSharePct > 0 && (
                          <div className="text-[10px] text-slate-400">
                            podíl {tx.cashbackSharePct} %
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap font-semibold text-slate-700 tabular-nums">
                        {profit !== null ? formatMoney(profit) : "—"}
                      </td>

                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                        {tx.payoutStatus && (
                          <div className="mt-0.5 text-[10px] text-slate-400 font-mono">
                            {tx.payoutStatus}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500 whitespace-nowrap space-y-0.5">
                        {tx.affiliateId && (
                          <div className="truncate max-w-[180px]" title={`Affiliate ID: ${tx.affiliateId}`}>
                            <span className="text-slate-400">aff:</span> {tx.affiliateId}
                          </div>
                        )}
                        {tx.clickId && (
                          <div className="truncate max-w-[180px]" title={`Click ID: ${tx.clickId}`}>
                            <span className="text-slate-400">clk:</span> {tx.clickId}
                          </div>
                        )}
                        <div className="truncate max-w-[180px]" title={`Tx ID: ${tx.id}`}>
                          <span className="text-slate-400">tx:</span> {tx.id}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
