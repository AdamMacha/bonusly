"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { OfferLogo } from "@/components/offer-logo";
import { saveOfferOrder } from "@/lib/actions/offers";

export interface ReorderOfferItem {
  id: string;
  slug: string;
  name: string;
  logo: string | null;
  priority: number;
  featured: boolean;
  partnerNetwork: string;
  cashbackAllowed: boolean;
  userCashbackLabel: string | null;
  bonus: string | null;
  promoCode: string | null;
  categoryId: string;
  categoryName: string;
  clicksCount: number;
  promosCount: number;
}

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function moveItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    fromIndex >= list.length ||
    toIndex < 0 ||
    toIndex >= list.length
  ) {
    return list;
  }
  const next = list.slice();
  const [removed] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, removed);
  return next;
}

function RankInput({
  rank,
  max,
  brandName,
  onCommit,
}: {
  rank: number;
  max: number;
  brandName: string;
  onCommit: (targetRank: number) => void;
}) {
  const [draft, setDraft] = useState(String(rank));
  const [focused, setFocused] = useState(false);

  const commit = () => {
    const parsed = parseInt(draft.trim(), 10);
    setFocused(false);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(1, Math.min(max, parsed));
      if (clamped !== rank) {
        onCommit(clamped);
        return;
      }
    }
    setDraft(String(rank));
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={`Pozice pro ${brandName}`}
      title="Zadejte cílovou pozici a stiskněte Enter"
      value={focused ? draft : String(rank)}
      onFocus={(e) => {
        setDraft(String(rank));
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ""))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(String(rank));
          setFocused(false);
          e.currentTarget.blur();
        }
      }}
      className="w-14 rounded-md border border-slate-200 bg-white px-2 py-1 text-center text-xs font-bold text-navy focus:border-green focus:outline-none focus:ring-2 focus:ring-green/20 tabular-nums"
    />
  );
}

export function OrderManager({
  initialOffers,
  categories,
}: {
  initialOffers: ReorderOfferItem[];
  categories: CategoryOption[];
}) {
  const [items, setItems] = useState<ReorderOfferItem[]>(initialOffers);
  const [savedOrderIds, setSavedOrderIds] = useState<string[]>(() =>
    initialOffers.map((o) => o.id)
  );
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [limitMode, setLimitMode] = useState<"50" | "100" | "all">("50");

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    position: "before" | "after";
  } | null>(null);

  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [isPending, startTransition] = useTransition();
  const blockDragRef = useRef(false);

  const savedRankMap = useMemo(() => {
    const map = new Map<string, number>();
    savedOrderIds.forEach((id, idx) => map.set(id, idx));
    return map;
  }, [savedOrderIds]);

  const globalIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((item, idx) => map.set(item.id, idx));
    return map;
  }, [items]);

  const changedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < items.length; i++) {
      if (savedOrderIds[i] !== items[i].id) count++;
    }
    return count;
  }, [items, savedOrderIds]);

  const isDirty = changedCount > 0;

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const isFiltered = search.trim().length > 0 || categoryFilter !== "all";

  const visibleItems = useMemo(() => {
    const q = normalizeText(search.trim());
    const filtered = items.filter((item) => {
      if (categoryFilter !== "all" && item.categoryId !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const hay = normalizeText(
        `${item.name} ${item.slug} ${item.categoryName} ${item.partnerNetwork} ${item.promoCode || ""}`
      );
      return hay.includes(q);
    });

    if (isFiltered || limitMode === "all") return filtered;
    const limit = limitMode === "50" ? 50 : 100;
    return filtered.slice(0, limit);
  }, [items, search, categoryFilter, isFiltered, limitMode]);

  const handleMoveToRank = (id: string, targetRank: number) => {
    const fromIdx = globalIndexMap.get(id);
    if (fromIdx === undefined) return;
    const toIdx = Math.max(0, Math.min(items.length - 1, targetRank - 1));
    if (fromIdx === toIdx) return;

    const brand = items[fromIdx];
    setItems((prev) => moveItem(prev, fromIdx, toIdx));
    setStatusMessage(null);
    setLiveAnnouncement(`${brand.name} přesunuto na pozici ${toIdx + 1}`);
  };

  const handleStep = (id: string, delta: -1 | 1) => {
    const fromIdx = globalIndexMap.get(id);
    if (fromIdx === undefined) return;
    handleMoveToRank(id, fromIdx + 1 + delta);
  };

  const handleDragStart = (e: React.DragEvent<HTMLTableRowElement>, id: string) => {
    if (blockDragRef.current) {
      e.preventDefault();
      return;
    }
    setDraggedId(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
  };

  const handleDragOver = (e: React.DragEvent<HTMLTableRowElement>, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) {
      if (dropTarget) setDropTarget(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const position: "before" | "after" =
      e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    e.dataTransfer.dropEffect = "move";
    if (
      !dropTarget ||
      dropTarget.id !== targetId ||
      dropTarget.position !== position
    ) {
      setDropTarget({ id: targetId, position });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLTableRowElement>, targetId: string) => {
    e.preventDefault();
    const sourceId = draggedId || e.dataTransfer.getData("text/plain");
    const pos = dropTarget?.id === targetId ? dropTarget.position : "before";
    setDraggedId(null);
    setDropTarget(null);

    if (!sourceId || sourceId === targetId) return;

    setItems((prev) => {
      const fromIdx = prev.findIndex((x) => x.id === sourceId);
      const targetIdx = prev.findIndex((x) => x.id === targetId);
      if (fromIdx === -1 || targetIdx === -1) return prev;

      let toIdx = pos === "before" ? targetIdx : targetIdx + 1;
      if (fromIdx < toIdx) toIdx -= 1;
      if (fromIdx === toIdx) return prev;

      const movedBrand = prev[fromIdx];
      setLiveAnnouncement(`${movedBrand.name} přesunuto na pozici ${toIdx + 1}`);
      return moveItem(prev, fromIdx, toIdx);
    });
    setStatusMessage(null);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDropTarget(null);
    blockDragRef.current = false;
  };

  const handleReset = () => {
    const byId = new Map(items.map((o) => [o.id, o]));
    const restored = savedOrderIds
      .map((id) => byId.get(id))
      .filter((x): x is ReorderOfferItem => Boolean(x));
    setItems(restored);
    setStatusMessage(null);
    setLiveAnnouncement("Neuložené změny pořadí byly vráceny zpět.");
  };

  const handleSave = () => {
    const orderedIds = items.map((o) => o.id);
    setStatusMessage(null);

    startTransition(async () => {
      try {
        const res = await saveOfferOrder(orderedIds);
        setSavedOrderIds(orderedIds);
        setStatusMessage({
          type: "success",
          text: `Pořadí uloženo (upraveno ${res.updatedCount} značek). Homepage, katalog, kategorie i vyhledávání se okamžitě aktualizovaly.`,
        });
        setLiveAnnouncement("Nové pořadí značek bylo uloženo na web.");
      } catch (err) {
        setStatusMessage({
          type: "error",
          text:
            err instanceof Error
              ? `Nepodařilo se uložit pořadí: ${err.message}`
              : "Nepodařilo se uložit pořadí značek.",
        });
      }
    });
  };

  return (
    <div className="space-y-5">
      <div role="status" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy">
            Pořadí značek na webu{" "}
            <span className="text-sm font-normal text-slate-400">
              ({items.length} aktivních)
            </span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Přetahujte řádky myší (<span className="font-mono text-slate-500">⋮⋮</span>),
            přepište přímo číslo pozice nebo použijte šipky. Po uložení se pořadí
            propíše na homepage, do katalogu, kategorií, kupónů i vyhledávání.
          </p>
        </div>
        <Link
          href="/admin/nabidky"
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 hover:border-slate-300 hover:text-navy transition-colors"
        >
          ← Správa nabídek
        </Link>
      </div>

      {/* Zone legend */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <span className="font-semibold text-navy">Zóny zobrazení:</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-800">
          #1–#9 · Homepage TOP 9 + mobil
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 font-semibold text-sky-800">
          #10–#12 · Homepage lišta TOP 12
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-semibold text-amber-800">
          #13–#30 · TOP 30 v katalogu
        </span>
      </div>

      {/* Sticky Toolbar */}
      <div className="sticky top-2 z-20 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs p-3.5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Hledat značku (např. Answear, Lelosi…)"
                className="w-full sm:w-64 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none focus:ring-2 focus:ring-green/20"
              />
            </div>

            <select
              aria-label="Filtrovat podle kategorie"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-navy focus:border-green focus:bg-white focus:outline-none"
            >
              <option value="all">Všechny kategorie</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            {!isFiltered && (
              <div
                className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium"
                role="group"
                aria-label="Počet zobrazených značek"
              >
                {(
                  [
                    ["50", "TOP 50"],
                    ["100", "TOP 100"],
                    ["all", `Vše (${items.length})`],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={limitMode === val}
                    onClick={() => setLimitMode(val)}
                    className={`rounded-md px-2.5 py-1.5 transition-colors cursor-pointer ${
                      limitMode === val
                        ? "bg-white text-navy font-semibold shadow-2xs"
                        : "text-slate-500 hover:text-navy"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Save Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Neuložené změny ({changedCount})
              </span>
            ) : (
              <span className="text-xs font-medium text-slate-400">
                Pořadí odpovídá webu
              </span>
            )}

            {isDirty && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleReset}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Vrátit změny
              </button>
            )}

            <button
              type="button"
              disabled={!isDirty || isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-lg bg-green px-4 py-2 text-sm font-bold text-navy shadow-xs hover:bg-green-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isPending ? "Ukládám…" : "Uložit pořadí na web"}
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`mt-3 rounded-lg border px-3.5 py-2.5 text-sm font-medium ${
              statusMessage.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="w-10 px-3 py-3 text-center" aria-label="Přetáhnout">
                  ⋮⋮
                </th>
                <th className="w-40 px-3 py-3 text-left font-semibold">Pozice</th>
                <th className="px-4 py-3 text-left font-semibold">Značka</th>
                <th className="px-4 py-3 text-left font-semibold">Kategorie &amp; síť</th>
                <th className="px-4 py-3 text-left font-semibold">Cashback / Akce</th>
                <th className="w-40 px-4 py-3 text-right font-semibold">Rychlý přesun</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleItems.map((item) => {
                const globalIdx = globalIndexMap.get(item.id) ?? 0;
                const rank = globalIdx + 1;
                const origIdx = savedRankMap.get(item.id);
                const delta = origIdx !== undefined ? origIdx - globalIdx : 0;
                const isDragging = draggedId === item.id;
                const isDropBefore =
                  dropTarget?.id === item.id && dropTarget.position === "before";
                const isDropAfter =
                  dropTarget?.id === item.id && dropTarget.position === "after";

                let zoneBadge: { label: string; cls: string } | null = null;
                if (rank <= 9) {
                  zoneBadge = {
                    label: "HP TOP 9",
                    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
                  };
                } else if (rank <= 12) {
                  zoneBadge = {
                    label: "HP lišta",
                    cls: "bg-sky-50 text-sky-700 border-sky-200",
                  };
                } else if (rank <= 30) {
                  zoneBadge = {
                    label: "TOP 30",
                    cls: "bg-amber-50 text-amber-700 border-amber-200",
                  };
                }

                return (
                  <Fragment key={item.id}>
                    <tr
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.id)}
                      onDragOver={(e) => handleDragOver(e, item.id)}
                      onDrop={(e) => handleDrop(e, item.id)}
                      onDragEnd={handleDragEnd}
                      className={`group transition-colors ${
                        isDragging
                          ? "opacity-40 bg-slate-100"
                          : delta !== 0
                            ? "bg-emerald-50/40 hover:bg-emerald-50/70"
                            : "hover:bg-slate-50/80"
                      } ${
                        isDropBefore
                          ? "shadow-[inset_0_3px_0_0_#16a34a]"
                          : isDropAfter
                            ? "shadow-[inset_0_-3px_0_0_#16a34a]"
                            : ""
                      }`}
                    >
                      {/* Drag handle */}
                      <td
                        className="px-3 py-2.5 text-center text-slate-400 group-hover:text-navy cursor-grab active:cursor-grabbing select-none"
                        title="Chyťte a přetáhněte na jinou pozici"
                      >
                        <span className="inline-block text-base leading-none font-bold">
                          ⋮⋮
                        </span>
                      </td>

                      {/* Position input + zone badge */}
                      <td
                        className="px-3 py-2.5"
                        onMouseDown={() => {
                          blockDragRef.current = true;
                        }}
                        onMouseUp={() => {
                          blockDragRef.current = false;
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <RankInput
                            rank={rank}
                            max={items.length}
                            brandName={item.name}
                            onCommit={(target) => handleMoveToRank(item.id, target)}
                          />
                          {zoneBadge && (
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${zoneBadge.cls}`}
                            >
                              {zoneBadge.label}
                            </span>
                          )}
                          {delta !== 0 && (
                            <span
                              title="Změna oproti uloženému pořadí"
                              className={`text-[11px] font-bold tabular-nums ${
                                delta > 0 ? "text-emerald-600" : "text-rose-500"
                              }`}
                            >
                              {delta > 0 ? `↑${delta}` : `↓${Math.abs(delta)}`}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Brand */}
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <OfferLogo
                            logo={item.logo}
                            name={item.name}
                            size="search"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/admin/nabidky/${item.id}`}
                                className="font-semibold text-navy hover:text-green-dark transition-colors truncate"
                                onMouseDown={() => {
                                  blockDragRef.current = true;
                                }}
                                onMouseUp={() => {
                                  blockDragRef.current = false;
                                }}
                              >
                                {item.name}
                              </Link>
                              <Link
                                href={`/nabidky/${item.slug}`}
                                target="_blank"
                                className="text-[11px] text-slate-400 hover:text-navy"
                                title="Otevřít stránku nabídky na webu"
                              >
                                ↗
                              </Link>
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              /{item.slug} · {item.clicksCount} kliků
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category & Network */}
                      <td className="px-4 py-2.5">
                        <div className="text-xs font-medium text-slate-700">
                          {item.categoryName}
                        </div>
                        <span className="mt-0.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          {item.partnerNetwork}
                        </span>
                      </td>

                      {/* Cashback / Promos */}
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.cashbackAllowed && item.userCashbackLabel ? (
                            <span className="inline-flex items-center rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                              {item.userCashbackLabel}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                              Bez cashbacku
                            </span>
                          )}
                          {item.promoCode && (
                            <span className="inline-flex items-center rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                              {item.promoCode}
                            </span>
                          )}
                          {item.promosCount > 0 && (
                            <span className="text-[11px] text-slate-500">
                              {item.promosCount} akc{item.promosCount === 1 ? "e" : "í"}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Quick move controls */}
                      <td
                        className="px-4 py-2.5 text-right"
                        onMouseDown={() => {
                          blockDragRef.current = true;
                        }}
                        onMouseUp={() => {
                          blockDragRef.current = false;
                        }}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={globalIdx === 0}
                            onClick={() => handleMoveToRank(item.id, 1)}
                            title="Přesunout úplně na #1 (Homepage)"
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-green hover:text-navy disabled:opacity-30 cursor-pointer"
                          >
                            ⤒ #1
                          </button>
                          <button
                            type="button"
                            disabled={globalIdx === 0}
                            onClick={() => handleStep(item.id, -1)}
                            aria-label={`Posunout ${item.name} nahoru`}
                            title="Posunout o 1 pozici nahoru"
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-600 hover:border-green hover:text-navy disabled:opacity-30 cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={globalIdx === items.length - 1}
                            onClick={() => handleStep(item.id, 1)}
                            aria-label={`Posunout ${item.name} dolů`}
                            title="Posunout o 1 pozici dolů"
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-600 hover:border-green hover:text-navy disabled:opacity-30 cursor-pointer"
                          >
                            ↓
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Visual homepage cutoff dividers when viewing unfiltered list */}
                    {!isFiltered && rank === 9 && (
                      <tr className="bg-emerald-50/70">
                        <td
                          colSpan={6}
                          className="px-4 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-emerald-800 border-y border-emerald-200"
                        >
                          ▲ Konec hlavních TOP 9 karet na homepage (značky výše jsou vidět hned na hlavní stránce) ▲
                        </td>
                      </tr>
                    )}
                    {!isFiltered && rank === 12 && (
                      <tr className="bg-sky-50/70">
                        <td
                          colSpan={6}
                          className="px-4 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-sky-800 border-y border-sky-200"
                        >
                          ▲ Konec horní lišty TOP 12 značek na homepage ▲
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}

              {visibleItems.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Žádná značka neodpovídá zadanému filtru.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!isFiltered && limitMode !== "all" && items.length > visibleItems.length && (
          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => setLimitMode("all")}
              className="text-xs font-semibold text-green-dark hover:text-navy transition-colors cursor-pointer"
            >
              Zobrazit všech {items.length} značek (aktuálně zobrazeno prvních{" "}
              {visibleItems.length}) →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
