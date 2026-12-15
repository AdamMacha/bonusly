"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { isAiAttributionClick, matchAiSourceLabel } from "@/lib/ai-attribution";

export interface AdminClickRow {
  id: string;
  createdAt: string; // ISO string
  referrer: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  userAgent: string | null;
  userEmail: string | null;
  offerName: string;
  offerSlug: string;
  partnerNetwork: string | null;
}

interface ClicksOverviewProps {
  clicks: AdminClickRow[];
  totalAllTime: number;
  nowIso: string;
}

function getPragueDateKey(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function getPragueHour(iso: string): number {
  const h = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Prague",
    hour: "2-digit",
    hour12: false,
  }).format(new Date(iso));
  const parsed = parseInt(h, 10);
  return Number.isNaN(parsed) ? 0 : parsed % 24;
}

function formatPragueDateTime(iso: string): string {
  return new Intl.DateTimeFormat("cs-CZ", {
    timeZone: "Europe/Prague",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(iso));
}

function formatShortDay(dateKey: string): string {
  const [, m, d] = dateKey.split("-");
  return `${parseInt(d, 10)}. ${parseInt(m, 10)}.`;
}

function parseDevice(ua: string | null): { icon: string; label: string } {
  if (!ua) return { icon: "❓", label: "Neznámé" };
  if (/bot|crawler|spider|facebookexternalhit|meta-externalagent|curl|python/i.test(ua)) {
    return { icon: "🤖", label: "Bot" };
  }
  if (/iPhone|iPad/i.test(ua)) return { icon: "📱", label: "iOS" };
  if (/Android/i.test(ua)) return { icon: "📱", label: "Android" };
  if (/Macintosh|Mac OS/i.test(ua)) return { icon: "💻", label: "Mac" };
  if (/Windows/i.test(ua)) return { icon: "💻", label: "Windows" };
  if (/Linux/i.test(ua)) return { icon: "🐧", label: "Linux" };
  return { icon: "🌐", label: "Jiné" };
}

function formatReferrerPath(referrer: string | null): string {
  if (!referrer) return "Přímý vstup";
  try {
    const u = new URL(referrer);
    if (u.hostname.includes("ziskly.cz") || u.hostname === "localhost") {
      return u.pathname || "/";
    }
    return `${u.hostname}${u.pathname === "/" ? "" : u.pathname}`;
  } catch {
    return referrer.slice(0, 40);
  }
}

function formatNetworkLabel(network: string | null): string {
  const key = (network || "").trim().toLowerCase();
  if (key === "ehub") return "eHUB";
  if (key === "cj" || key === "cj.com") return "CJ.com";
  if (key === "espoluprace") return "eSpolupráce";
  if (key === "direct") return "Přímá";
  return network?.trim() || "Ostatní";
}

function buildLastNDaysKeys(days: number, nowMs: number): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(nowMs - i * 24 * 60 * 60 * 1000);
    keys.push(getPragueDateKey(d.toISOString()));
  }
  return keys;
}

export function ClicksOverview({ clicks, totalAllTime, nowIso }: ClicksOverviewProps) {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [chartMode, setChartMode] = useState<"daily" | "hourly">("daily");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [networkFilter, setNetworkFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "ai" | "logged_in" | "other">("all");
  const [search, setSearch] = useState("");
  const [visibleRows, setVisibleRows] = useState(25);

  const nowMs = useMemo(() => new Date(nowIso).getTime(), [nowIso]);
  const todayKey = useMemo(() => getPragueDateKey(nowIso), [nowIso]);
  const yesterdayKey = useMemo(
    () => getPragueDateKey(new Date(nowMs - 24 * 60 * 60 * 1000).toISOString()),
    [nowMs]
  );

  const enriched = useMemo(
    () =>
      clicks.map((c) => {
        const isAi = isAiAttributionClick({ utmSource: c.utmSource, referrer: c.referrer });
        const aiSourceLabel =
          matchAiSourceLabel(c.utmSource) ||
          matchAiSourceLabel(c.referrer) ||
          (isAi ? "chatgpt.com" : null);
        return {
          ...c,
          dayKey: getPragueDateKey(c.createdAt),
          hour: getPragueHour(c.createdAt),
          network: formatNetworkLabel(c.partnerNetwork),
          isAi,
          aiSourceLabel,
        };
      }),
    [clicks]
  );

  const networks = useMemo(() => {
    const set = new Set<string>();
    for (const c of enriched) set.add(c.network);
    return Array.from(set).sort();
  }, [enriched]);

  const kpis = useMemo(() => {
    const last7Keys = new Set(buildLastNDaysKeys(7, nowMs));
    let today = 0;
    let todayLoggedIn = 0;
    let todayAi = 0;
    let yesterday = 0;
    let yesterdayAi = 0;
    let last7 = 0;
    let last7Ai = 0;
    let last30Ai = 0;
    for (const c of enriched) {
      if (c.isAi) last30Ai++;
      if (c.dayKey === todayKey) {
        today++;
        if (c.userEmail) todayLoggedIn++;
        if (c.isAi) todayAi++;
      }
      if (c.dayKey === yesterdayKey) {
        yesterday++;
        if (c.isAi) yesterdayAi++;
      }
      if (last7Keys.has(c.dayKey)) {
        last7++;
        if (c.isAi) last7Ai++;
      }
    }
    return {
      today,
      todayLoggedIn,
      todayAi,
      yesterday,
      yesterdayAi,
      last7,
      last7Ai,
      last30: enriched.length,
      last30Ai,
    };
  }, [enriched, todayKey, yesterdayKey, nowMs]);

  const dayKeys = useMemo(() => buildLastNDaysKeys(rangeDays, nowMs), [rangeDays, nowMs]);
  const dayKeySet = useMemo(() => new Set(dayKeys), [dayKeys]);

  const networkFiltered = useMemo(() => {
    return enriched.filter((c) => {
      if (networkFilter !== "all" && c.network !== networkFilter) return false;
      if (sourceFilter === "ai" && !c.isAi) return false;
      if (sourceFilter === "logged_in" && !c.userEmail) return false;
      if (sourceFilter === "other" && (c.isAi || Boolean(c.userEmail))) return false;
      return true;
    });
  }, [enriched, networkFilter, sourceFilter]);

  // Daily bar chart data
  const dailySeries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const k of dayKeys) counts.set(k, 0);
    for (const c of networkFiltered) {
      if (counts.has(c.dayKey)) {
        counts.set(c.dayKey, (counts.get(c.dayKey) ?? 0) + 1);
      }
    }
    return dayKeys.map((k) => ({ key: k, label: formatShortDay(k), count: counts.get(k) ?? 0 }));
  }, [dayKeys, networkFiltered]);

  // Hourly bar chart data (for selectedDay or today)
  const activeHourlyDay = selectedDay || todayKey;
  const hourlySeries = useMemo(() => {
    const counts = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
    for (const c of networkFiltered) {
      if (c.dayKey === activeHourlyDay) {
        counts[c.hour].count += 1;
      }
    }
    return counts;
  }, [networkFiltered, activeHourlyDay]);

  // Top offers in current range (or selectedDay)
  const topOffers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; slug: string; network: string; count: number; loggedIn: number }
    >();
    for (const c of networkFiltered) {
      if (selectedDay ? c.dayKey !== selectedDay : !dayKeySet.has(c.dayKey)) continue;
      const existing = map.get(c.offerSlug);
      if (existing) {
        existing.count += 1;
        if (c.userEmail) existing.loggedIn += 1;
      } else {
        map.set(c.offerSlug, {
          name: c.offerName,
          slug: c.offerSlug,
          network: c.network,
          count: 1,
          loggedIn: c.userEmail ? 1 : 0,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [networkFiltered, selectedDay, dayKeySet]);

  // Detailed table rows
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return networkFiltered.filter((c) => {
      if (selectedDay && c.dayKey !== selectedDay) return false;
      if (!selectedDay && !dayKeySet.has(c.dayKey)) return false;
      if (q) {
        const hay = `${c.offerName} ${c.offerSlug} ${c.network} ${c.userEmail || ""} ${c.utmCampaign || ""} ${c.referrer || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [networkFiltered, selectedDay, dayKeySet, search]);

  const maxDaily = Math.max(1, ...dailySeries.map((d) => d.count));
  const maxHourly = Math.max(1, ...hourlySeries.map((h) => h.count));
  const maxTopOffer = Math.max(1, ...(topOffers.map((o) => o.count)));

  return (
    <section className="mb-10 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-navy flex items-center gap-2">
            <span>📊</span> Přehled prokliků podle data a času
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Časové pásmo Europe/Prague · kliknutím na den v grafu vyfiltruješ detailní výpis i hodinový graf
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Chart mode toggle */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChartMode("daily")}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                chartMode === "daily" ? "bg-navy text-white" : "text-slate-600 hover:text-navy"
              }`}
            >
              📅 Po dnech
            </button>
            <button
              type="button"
              onClick={() => setChartMode("hourly")}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                chartMode === "hourly" ? "bg-navy text-white" : "text-slate-600 hover:text-navy"
              }`}
            >
              🕐 Po hodinách ({activeHourlyDay === todayKey ? "Dnes" : formatShortDay(activeHourlyDay)})
            </button>
          </div>

          {/* Range toggle */}
          {chartMode === "daily" && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setRangeDays(d);
                    setSelectedDay(null);
                    setVisibleRows(25);
                  }}
                  className={`rounded-md px-2 py-1 transition-colors cursor-pointer ${
                    rangeDays === d ? "bg-white text-navy shadow-xs" : "text-slate-500 hover:text-navy"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          )}

          {/* Source filter (AI / Logged-in / Other) */}
          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value as "all" | "ai" | "logged_in" | "other");
              setVisibleRows(25);
            }}
            aria-label="Filtrovat podle zdroje"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy focus:border-green focus:outline-none"
          >
            <option value="all">Všechny zdroje</option>
            <option value="ai">🤖 ChatGPT &amp; AI ({kpis.last30Ai})</option>
            <option value="logged_in">👤 Přihlášení</option>
            <option value="other">🌐 Ostatní anonymní</option>
          </select>

          {/* Network filter */}
          <select
            value={networkFilter}
            onChange={(e) => {
              setNetworkFilter(e.target.value);
              setVisibleRows(25);
            }}
            aria-label="Filtrovat podle sítě"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy focus:border-green focus:outline-none"
          >
            <option value="all">Všechny sítě</option>
            {networks.map((net) => (
              <option key={net} value={net}>
                {net}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/50">
        <button
          type="button"
          onClick={() => {
            setSelectedDay(selectedDay === todayKey ? null : todayKey);
            setVisibleRows(25);
          }}
          className={`px-5 py-3.5 text-left transition-colors cursor-pointer hover:bg-white ${
            selectedDay === todayKey ? "bg-green/10" : ""
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Dnes
          </span>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xl font-extrabold text-navy">{kpis.today}</span>
            <span className="text-[11px] text-green-dark font-semibold">
              {kpis.todayLoggedIn} přihl.
            </span>
            {kpis.todayAi > 0 && (
              <span className="text-[11px] text-violet-700 font-semibold">
                🤖 {kpis.todayAi} AI
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedDay(selectedDay === yesterdayKey ? null : yesterdayKey);
            setVisibleRows(25);
          }}
          className={`px-5 py-3.5 text-left transition-colors cursor-pointer hover:bg-white ${
            selectedDay === yesterdayKey ? "bg-green/10" : ""
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Včera
          </span>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xl font-extrabold text-navy">{kpis.yesterday}</span>
            <span className="text-[11px] text-slate-400">prokliků</span>
            {kpis.yesterdayAi > 0 && (
              <span className="text-[11px] text-violet-700 font-semibold">
                🤖 {kpis.yesterdayAi} AI
              </span>
            )}
          </div>
        </button>

        <div className="px-5 py-3.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Posledních 7 dní
          </span>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xl font-extrabold text-navy">{kpis.last7}</span>
            <span className="text-[11px] text-slate-400">
              ~{Math.round(kpis.last7 / 7)} / den
            </span>
            {kpis.last7Ai > 0 && (
              <span className="text-[11px] text-violet-700 font-semibold">
                🤖 {kpis.last7Ai} AI
              </span>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Posledních 30 dní
          </span>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-xl font-extrabold text-navy">{kpis.last30}</span>
            <span className="text-[11px] text-slate-400">
              z {totalAllTime.toLocaleString("cs-CZ")} celkem
            </span>
          </div>
        </div>
      </div>

      {/* Chart + Top Offers */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-6 border-b border-slate-100">
        {/* Bar Chart */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {chartMode === "daily"
                ? `Prokliky po dnech (posledních ${rangeDays} dní)`
                : `Prokliky po hodinách – ${activeHourlyDay === todayKey ? "Dnes" : formatShortDay(activeHourlyDay)}`}
            </h4>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="text-xs font-semibold text-green-dark hover:underline cursor-pointer"
              >
                Zrušit filtr dne ({formatShortDay(selectedDay)}) ✕
              </button>
            )}
          </div>

          {chartMode === "daily" ? (
            <div className="flex items-end gap-1.5 sm:gap-2 h-44 pt-5 px-1 overflow-x-auto">
              {dailySeries.map((day) => {
                const heightPct = day.count > 0 ? Math.max(8, Math.round((day.count / maxDaily) * 100)) : 2;
                const isSelected = selectedDay === day.key;
                const isToday = day.key === todayKey;
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => {
                      setSelectedDay(isSelected ? null : day.key);
                      setVisibleRows(25);
                    }}
                    title={`${day.label}: ${day.count} prokliků`}
                    className="flex-1 min-w-[20px] h-full flex flex-col items-center justify-end gap-1 group cursor-pointer"
                  >
                    <span
                      className={`text-[10px] font-bold transition-colors ${
                        day.count > 0
                          ? isSelected || isToday
                            ? "text-navy"
                            : "text-slate-500 group-hover:text-navy"
                          : "text-transparent"
                      }`}
                    >
                      {day.count}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-md transition-all ${
                          isSelected
                            ? "bg-navy"
                            : isToday
                              ? "bg-green"
                              : day.count > 0
                                ? "bg-emerald-400/75 group-hover:bg-green"
                                : "bg-slate-100"
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[10px] whitespace-nowrap ${
                        isSelected || isToday ? "font-bold text-navy" : "text-slate-400"
                      }`}
                    >
                      {rangeDays <= 14 ? day.label : day.key.slice(8)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-end gap-1 h-44 pt-5 px-1 overflow-x-auto">
              {hourlySeries.map((slot) => {
                const heightPct =
                  slot.count > 0 ? Math.max(8, Math.round((slot.count / maxHourly) * 100)) : 2;
                return (
                  <div
                    key={slot.hour}
                    title={`${String(slot.hour).padStart(2, "0")}:00–${String(slot.hour).padStart(2, "0")}:59 — ${slot.count} prokliků`}
                    className="flex-1 min-w-[14px] h-full flex flex-col items-center justify-end gap-1 group"
                  >
                    <span
                      className={`text-[10px] font-bold ${
                        slot.count > 0 ? "text-navy" : "text-transparent"
                      }`}
                    >
                      {slot.count}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-sm transition-all ${
                          slot.count > 0 ? "bg-green group-hover:bg-navy" : "bg-slate-100"
                        }`}
                      />
                    </div>
                    <span className="text-[9px] text-slate-400">
                      {slot.hour % 2 === 0 ? `${slot.hour}h` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Offers */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Top nabídky ({selectedDay ? formatShortDay(selectedDay) : `${rangeDays} dní`})
          </h4>
          {topOffers.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Žádné prokliky v tomto období.</p>
          ) : (
            <div className="space-y-2.5">
              {topOffers.map((item) => (
                <div key={item.slug} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Link
                      href={`/nabidky/${item.slug}`}
                      target="_blank"
                      className="font-semibold text-navy hover:text-green-dark truncate"
                    >
                      {item.name}
                    </Link>
                    <span className="shrink-0 font-bold text-navy">
                      {item.count}×{" "}
                      <span className="font-normal text-[10px] text-slate-400">
                        ({item.network})
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-green"
                      style={{ width: `${Math.max(6, Math.round((item.count / maxTopOffer) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detailed Click Log Table */}
      <div className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Detailní log prokliků ({filteredRows.length})
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleRows(25);
            }}
            placeholder="Hledat nabídku, síť, uživatele, promo..."
            className="w-full sm:w-72 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none"
          />
        </div>

        {filteredRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Žádné prokliky neodpovídají zvolenému filtru.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Datum a čas</th>
                    <th className="py-2 pr-3 font-semibold">Nabídka / Promo</th>
                    <th className="py-2 pr-3 font-semibold">Síť</th>
                    <th className="py-2 pr-3 font-semibold">Uživatel</th>
                    <th className="py-2 pr-3 font-semibold">Odkud</th>
                    <th className="py-2 font-semibold">Zařízení</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.slice(0, visibleRows).map((row) => {
                    const device = parseDevice(row.userAgent);
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {formatPragueDateTime(row.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Link
                            href={`/nabidky/${row.offerSlug}`}
                            target="_blank"
                            className="font-semibold text-navy hover:text-green-dark"
                          >
                            {row.offerName}
                          </Link>
                          {row.utmCampaign && (
                            <span className="ml-1.5 inline-flex items-center rounded bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                              {row.utmCampaign}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            {row.network}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          {row.userEmail ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-green/10 px-2 py-0.5 text-[10px] font-semibold text-green-dark">
                              ✓ {row.userEmail}
                            </span>
                          ) : (
                            <span className="text-slate-400">Anonymní</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-500 max-w-[210px] truncate" title={row.referrer || row.utmSource || ""}>
                          {row.isAi && (
                            <span className="mr-1.5 inline-flex items-center rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-800">
                              🤖 {row.aiSourceLabel === "chatgpt.com" ? "ChatGPT" : row.aiSourceLabel}
                            </span>
                          )}
                          {formatReferrerPath(row.referrer)}
                        </td>
                        <td className="py-2.5 whitespace-nowrap text-slate-600">
                          <span aria-hidden="true">{device.icon}</span> {device.label}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredRows.length > visibleRows && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleRows((v) => v + 50)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-navy hover:border-green/50 transition-colors cursor-pointer"
                >
                  Zobrazit další ({filteredRows.length - visibleRows} zbývá)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
