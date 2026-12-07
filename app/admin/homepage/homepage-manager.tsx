"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  deleteHomepageSection,
  reorderHomepageSections,
  resetHomepageSectionsToDefault,
  saveHomepageSection,
  toggleHomepageSection,
  type SaveHomepageSectionPayload,
} from "@/lib/actions/homepage";

export interface EditableSection {
  id: string;
  key: string;
  title: string;
  subtitle: string;
  badge: string;
  ctaLabel: string;
  ctaHref: string;
  sectionType:
    | "promo_cards"
    | "store_grid"
    | "store_pills"
    | "store_directory"
    | "spotlight_cards";
  dataSource:
    | "priority"
    | "newest"
    | "cashback"
    | "category"
    | "manual"
    | "promos_top"
    | "promos_expiring"
    | "promos_newest";
  categorySlug: string;
  manualSlugs: string[];
  itemLimit: number;
  columns: number;
  deduplicate: boolean;
  active: boolean;
  order: number;
  bgStyle: "white" | "slate" | "sky";
}

interface CategoryOption {
  slug: string;
  name: string;
}

interface OfferOption {
  slug: string;
  name: string;
  categoryName: string;
}

const SECTION_TYPE_LABELS: Record<EditableSection["sectionType"], string> = {
  promo_cards: "Karty kupónů & kódů",
  store_grid: "Mřížka značek s logem",
  store_pills: "Štítky (pilulky) značek",
  store_directory: "5sloupcový katalog značek",
  spotlight_cards: "Zvýrazněné karty s popisem",
};

const DATA_SOURCE_LABELS: Record<EditableSection["dataSource"], string> = {
  priority: "TOP pořadí (/admin/poradi)",
  newest: "Nově přidané obchody",
  cashback: "Obchody s cashbackem",
  category: "Vybraná kategorie",
  manual: "Ručně vybrané značky",
  promos_top: "TOP kupóny & kódy",
  promos_expiring: "Končí brzy (expirující)",
  promos_newest: "Nejnovější kupóny",
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function slugifyKey(title: string): string {
  const base = normalizeText(title)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || `sekce-${Date.now().toString().slice(-4)}`;
}

function createEmptySection(existingCount: number): EditableSection {
  return {
    id: "",
    key: `vlastni-sekce-${existingCount + 1}`,
    title: "Nová sekce značek",
    subtitle: "",
    badge: "✨ Výběr",
    ctaLabel: "Všechny nabídky →",
    ctaHref: "/nabidky",
    sectionType: "store_grid",
    dataSource: "priority",
    categorySlug: "",
    manualSlugs: [],
    itemLimit: 18,
    columns: 6,
    deduplicate: true,
    active: true,
    order: existingCount,
    bgStyle: "white",
  };
}

function SectionEditorForm({
  initial,
  categories,
  offers,
  isPending,
  onCancel,
  onSave,
}: {
  initial: EditableSection;
  categories: CategoryOption[];
  offers: OfferOption[];
  isPending: boolean;
  onCancel: () => void;
  onSave: (draft: EditableSection) => void;
}) {
  const [draft, setDraft] = useState<EditableSection>(initial);
  const [brandQuery, setBrandQuery] = useState("");
  const isNew = !initial.id;

  const offerNameBySlug = useMemo(
    () => new Map(offers.map((o) => [o.slug, o.name])),
    [offers]
  );

  const matchingOffers = useMemo(() => {
    const q = normalizeText(brandQuery.trim());
    if (!q) return offers.slice(0, 8);
    return offers
      .filter((o) => {
        if (draft.manualSlugs.includes(o.slug)) return false;
        return normalizeText(`${o.name} ${o.slug} ${o.categoryName}`).includes(q);
      })
      .slice(0, 10);
  }, [brandQuery, offers, draft.manualSlugs]);

  const handleTypeChange = (nextType: EditableSection["sectionType"]) => {
    setDraft((prev) => {
      const next = { ...prev, sectionType: nextType };
      if (nextType === "promo_cards") {
        if (
          prev.dataSource !== "promos_top" &&
          prev.dataSource !== "promos_expiring" &&
          prev.dataSource !== "promos_newest" &&
          prev.dataSource !== "category" &&
          prev.dataSource !== "manual"
        ) {
          next.dataSource = "promos_top";
        }
        next.columns = 4;
      } else if (nextType === "store_grid") {
        if (prev.dataSource.startsWith("promos_")) next.dataSource = "priority";
        next.columns = 6;
      } else if (nextType === "store_directory") {
        if (prev.dataSource.startsWith("promos_")) next.dataSource = "priority";
        next.columns = 5;
      } else if (nextType === "spotlight_cards") {
        if (prev.dataSource.startsWith("promos_")) next.dataSource = "manual";
        next.columns = 4;
      } else if (nextType === "store_pills") {
        if (prev.dataSource.startsWith("promos_")) next.dataSource = "priority";
      }
      return next;
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
      className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Nadpis sekce *
          </label>
          <input
            type="text"
            required
            value={draft.title}
            onChange={(e) => {
              const title = e.target.value;
              setDraft((prev) => ({
                ...prev,
                title,
                key: isNew ? slugifyKey(title) : prev.key,
              }));
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Štítek nad nadpisem (nepovinné)
          </label>
          <input
            type="text"
            value={draft.badge}
            placeholder="např. 🔥 TOP kupóny"
            onChange={(e) => setDraft((prev) => ({ ...prev, badge: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-navy mb-1">
            Podnadpis / krátký popis (nepovinné)
          </label>
          <input
            type="text"
            value={draft.subtitle}
            onChange={(e) => setDraft((prev) => ({ ...prev, subtitle: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Typ zobrazení
          </label>
          <select
            value={draft.sectionType}
            onChange={(e) =>
              handleTypeChange(e.target.value as EditableSection["sectionType"])
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
          >
            {Object.entries(SECTION_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Zdroj dat
          </label>
          <select
            value={draft.dataSource}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                dataSource: e.target.value as EditableSection["dataSource"],
              }))
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
          >
            {draft.sectionType === "promo_cards" ? (
              <>
                <option value="promos_top">{DATA_SOURCE_LABELS.promos_top}</option>
                <option value="promos_expiring">{DATA_SOURCE_LABELS.promos_expiring}</option>
                <option value="promos_newest">{DATA_SOURCE_LABELS.promos_newest}</option>
                <option value="category">{DATA_SOURCE_LABELS.category}</option>
                <option value="manual">{DATA_SOURCE_LABELS.manual}</option>
              </>
            ) : (
              <>
                <option value="priority">{DATA_SOURCE_LABELS.priority}</option>
                <option value="newest">{DATA_SOURCE_LABELS.newest}</option>
                <option value="cashback">{DATA_SOURCE_LABELS.cashback}</option>
                <option value="category">{DATA_SOURCE_LABELS.category}</option>
                <option value="manual">{DATA_SOURCE_LABELS.manual}</option>
              </>
            )}
          </select>
        </div>

        {draft.dataSource === "category" && (
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-navy mb-1">
              Kategorie značek
            </label>
            <select
              value={draft.categorySlug}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, categorySlug: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
            >
              <option value="">— Vyberte kategorii —</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name} ({c.slug})
                </option>
              ))}
            </select>
          </div>
        )}

        {draft.dataSource === "manual" && (
          <div className="md:col-span-2 space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5">
            <label className="block text-xs font-semibold text-navy">
              Ručně vybrané značky ({draft.manualSlugs.length})
            </label>

            {draft.manualSlugs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {draft.manualSlugs.map((slug, idx) => (
                  <span
                    key={slug}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-900"
                  >
                    <span className="text-[10px] text-emerald-600">{idx + 1}.</span>
                    {offerNameBySlug.get(slug) || slug}
                    {idx > 0 && (
                      <button
                        type="button"
                        title="Posunout doleva"
                        onClick={() =>
                          setDraft((prev) => {
                            const next = prev.manualSlugs.slice();
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            return { ...prev, manualSlugs: next };
                          })
                        }
                        className="text-emerald-700 hover:text-navy cursor-pointer"
                      >
                        ←
                      </button>
                    )}
                    <button
                      type="button"
                      title="Odebrat značku"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          manualSlugs: prev.manualSlugs.filter((s) => s !== slug),
                        }))
                      }
                      className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <input
              type="search"
              value={brandQuery}
              onChange={(e) => setBrandQuery(e.target.value)}
              placeholder="Vyhledat a přidat značku (např. Answear, Čedok, Dormeo)…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-navy focus:border-green focus:bg-white focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {matchingOffers.map((o) => (
                <button
                  key={o.slug}
                  type="button"
                  onClick={() =>
                    setDraft((prev) =>
                      prev.manualSlugs.includes(o.slug)
                        ? prev
                        : { ...prev, manualSlugs: [...prev.manualSlugs, o.slug] }
                    )
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 hover:border-green hover:bg-emerald-50 hover:text-navy transition-colors cursor-pointer"
                >
                  + {o.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 md:col-span-2">
          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Počet položek
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={draft.itemLimit}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  itemLimit: Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                }))
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Sloupců (desktop)
            </label>
            <select
              value={draft.columns}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, columns: Number(e.target.value) }))
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
            >
              <option value={3}>3 sloupce</option>
              <option value={4}>4 sloupce</option>
              <option value={5}>5 sloupců</option>
              <option value={6}>6 sloupců</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Pozadí sekce
            </label>
            <select
              value={draft.bgStyle}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  bgStyle: e.target.value as EditableSection["bgStyle"],
                }))
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
            >
              <option value="white">Bílé</option>
              <option value="slate">Jemně šedé</option>
              <option value="sky">Světle modrý akcent</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Text odkazu vpravo (nepovinné)
          </label>
          <input
            type="text"
            value={draft.ctaLabel}
            placeholder="např. Všechny obchody →"
            onChange={(e) => setDraft((prev) => ({ ...prev, ctaLabel: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            URL odkazu vpravo (nepovinné)
          </label>
          <input
            type="text"
            value={draft.ctaHref}
            placeholder="např. /nabidky"
            onChange={(e) => setDraft((prev) => ({ ...prev, ctaHref: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy focus:border-green focus:outline-none"
          />
        </div>

        {isNew && (
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-navy mb-1">
              Systémový klíč (slug sekce)
            </label>
            <input
              type="text"
              required
              value={draft.key}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, key: slugifyKey(e.target.value) }))
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-600 focus:border-green focus:outline-none"
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-6 pt-1">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-navy cursor-pointer">
          <input
            type="checkbox"
            checked={draft.deduplicate}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, deduplicate: e.target.checked }))
            }
            className="h-4 w-4 rounded border-slate-300 accent-green"
          />
          Neopakovat značky z předchozích sekcí (doporučeno)
        </label>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-navy cursor-pointer">
          <input
            type="checkbox"
            checked={draft.active}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, active: e.target.checked }))
            }
            className="h-4 w-4 rounded border-slate-300 accent-green"
          />
          Sekce je aktivní (viditelná na homepage)
        </label>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          Zrušit
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-green px-4 py-2 text-xs font-bold text-navy hover:bg-green-light disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isPending ? "Ukládám…" : isNew ? "Vytvořit sekci" : "Uložit změny sekce"}
        </button>
      </div>
    </form>
  );
}

export function HomepageManager({
  initialSections,
  categories,
  offers,
}: {
  initialSections: EditableSection[];
  categories: CategoryOption[];
  offers: OfferOption[];
}) {
  const [sections, setSections] = useState<EditableSection[]>(initialSections);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c.name])),
    [categories]
  );

  const activeTotalSlots = useMemo(
    () =>
      sections
        .filter((s) => s.active)
        .reduce((sum, s) => sum + s.itemLimit, 0),
    [sections]
  );

  const commitOrder = (nextList: EditableSection[]) => {
    setSections(nextList);
    setStatus(null);
    startTransition(async () => {
      try {
        await reorderHomepageSections(nextList.map((s) => s.id));
        setStatus({
          type: "success",
          text: "Pořadí sekcí na homepage uloženo a ihned aktualizováno.",
        });
      } catch (err) {
        setStatus({
          type: "error",
          text: err instanceof Error ? err.message : "Chyba při ukládání pořadí.",
        });
      }
    });
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const next = sections.slice();
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    commitOrder(next);
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const fromIdx = sections.findIndex((s) => s.id === draggedId);
    const toIdx = sections.findIndex((s) => s.id === targetId);
    setDraggedId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = sections.slice();
    const [removed] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, removed);
    commitOrder(next);
  };

  const handleToggle = (section: EditableSection) => {
    const nextActive = !section.active;
    setSections((prev) =>
      prev.map((s) => (s.id === section.id ? { ...s, active: nextActive } : s))
    );
    setStatus(null);
    startTransition(async () => {
      try {
        await toggleHomepageSection(section.id, nextActive);
        setStatus({
          type: "success",
          text: `Sekce „${section.title}“ byla ${nextActive ? "zobrazena" : "skryta"} na homepage.`,
        });
      } catch (err) {
        setStatus({
          type: "error",
          text: err instanceof Error ? err.message : "Chyba při přepnutí sekce.",
        });
      }
    });
  };

  const handleSaveSection = (draft: EditableSection) => {
    setStatus(null);
    const payload: SaveHomepageSectionPayload = {
      id: draft.id || undefined,
      key: draft.key,
      title: draft.title,
      subtitle: draft.subtitle || null,
      badge: draft.badge || null,
      ctaLabel: draft.ctaLabel || null,
      ctaHref: draft.ctaHref || null,
      sectionType: draft.sectionType,
      dataSource: draft.dataSource,
      categorySlug: draft.categorySlug || null,
      manualSlugs: draft.manualSlugs,
      itemLimit: draft.itemLimit,
      columns: draft.columns,
      deduplicate: draft.deduplicate,
      active: draft.active,
      bgStyle: draft.bgStyle,
    };

    startTransition(async () => {
      try {
        const res = await saveHomepageSection(payload);
        const saved: EditableSection = {
          id: res.section.id,
          key: res.section.key,
          title: res.section.title,
          subtitle: res.section.subtitle ?? "",
          badge: res.section.badge ?? "",
          ctaLabel: res.section.ctaLabel ?? "",
          ctaHref: res.section.ctaHref ?? "",
          sectionType: res.section.sectionType as EditableSection["sectionType"],
          dataSource: res.section.dataSource as EditableSection["dataSource"],
          categorySlug: res.section.categorySlug ?? "",
          manualSlugs: res.section.manualSlugs,
          itemLimit: res.section.itemLimit,
          columns: res.section.columns,
          deduplicate: res.section.deduplicate,
          active: res.section.active,
          order: res.section.order,
          bgStyle: res.section.bgStyle as EditableSection["bgStyle"],
        };
        setSections((prev) => {
          const exists = prev.some((s) => s.id === saved.id);
          return exists
            ? prev.map((s) => (s.id === saved.id ? saved : s))
            : [...prev, saved];
        });
        setEditingId(null);
        setAddingNew(false);
        setStatus({
          type: "success",
          text: `Sekce „${saved.title}“ uložena a homepage byla okamžitě aktualizována.`,
        });
      } catch (err) {
        setStatus({
          type: "error",
          text: err instanceof Error ? err.message : "Chyba při ukládání sekce.",
        });
      }
    });
  };

  const handleDelete = (section: EditableSection) => {
    if (!window.confirm(`Opravdu chcete smazat sekci „${section.title}“ z homepage?`)) {
      return;
    }
    setStatus(null);
    startTransition(async () => {
      try {
        await deleteHomepageSection(section.id);
        setSections((prev) => prev.filter((s) => s.id !== section.id));
        if (editingId === section.id) setEditingId(null);
        setStatus({
          type: "success",
          text: `Sekce „${section.title}“ byla odstraněna.`,
        });
      } catch (err) {
        setStatus({
          type: "error",
          text: err instanceof Error ? err.message : "Chyba při mazání sekce.",
        });
      }
    });
  };

  const handleResetDefaults = () => {
    if (
      !window.confirm(
        "Obnovit výchozí rozvržení sekcí homepage (ve stylu KupónMat bez opakování značek)?"
      )
    ) {
      return;
    }
    setStatus(null);
    startTransition(async () => {
      try {
        await resetHomepageSectionsToDefault();
        window.location.reload();
      } catch (err) {
        setStatus({
          type: "error",
          text: err instanceof Error ? err.message : "Chyba při obnově sekcí.",
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy">
            Správa sekcí homepage{" "}
            <span className="text-sm font-normal text-slate-400">
              ({sections.filter((s) => s.active).length} aktivních · až {activeTotalSlots}{" "}
              zobrazených položek)
            </span>
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">
            Upravujte nadpisy, počty značek, typy zobrazení (mřížka log, karty kupónů,
            pilulky, 5sloupcový přehled) i pořadí jednotlivých sekcí na hlavní stránce.
            Zapnutá volba <strong>Bez opakování</strong> zajistí, že každá další sekce ukáže
            úplně nové firmy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/poradi"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:border-green transition-colors"
          >
            🔀 Pořadí značek
          </Link>
          <Link
            href="/"
            target="_blank"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-navy transition-colors"
          >
            Náhled homepage ↗
          </Link>
          <button
            type="button"
            disabled={isPending}
            onClick={handleResetDefaults}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-500 hover:text-navy transition-colors cursor-pointer"
          >
            Obnovit výchozí
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setAddingNew(true);
              setEditingId(null);
            }}
            className="rounded-lg bg-green px-4 py-2 text-xs font-bold text-navy hover:bg-green-light transition-colors cursor-pointer"
          >
            + Přidat sekci
          </button>
        </div>
      </div>

      {status && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            status.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {status.text}
        </div>
      )}

      {addingNew && (
        <div className="rounded-2xl border-2 border-green/40 bg-white p-5 shadow-xs">
          <h3 className="text-base font-bold text-navy">Nová sekce na homepage</h3>
          <SectionEditorForm
            initial={createEmptySection(sections.length)}
            categories={categories}
            offers={offers}
            isPending={isPending}
            onCancel={() => setAddingNew(false)}
            onSave={handleSaveSection}
          />
        </div>
      )}

      <div className="space-y-3">
        {sections.map((section, idx) => {
          const isEditing = editingId === section.id;
          return (
            <div
              key={section.id}
              draggable={!isEditing}
              onDragStart={() => setDraggedId(section.id)}
              onDragOver={(e) => {
                if (!isEditing) e.preventDefault();
              }}
              onDrop={() => handleDropOn(section.id)}
              onDragEnd={() => setDraggedId(null)}
              className={`rounded-2xl border bg-white p-4 sm:p-5 transition-all ${
                draggedId === section.id
                  ? "opacity-40 border-green"
                  : section.active
                    ? "border-slate-200 shadow-2xs"
                    : "border-slate-200/70 bg-slate-50/60 opacity-75"
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="mt-0.5 flex flex-col items-center gap-0.5 text-slate-400 cursor-grab select-none"
                    title="Přetáhněte pro změnu pořadí sekce"
                  >
                    <span className="text-sm font-bold leading-none">⋮⋮</span>
                    <span className="text-[10px] font-bold text-slate-400">
                      #{idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {section.badge && (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {section.badge}
                        </span>
                      )}
                      <h3 className="text-base font-bold text-navy truncate">
                        {section.title}
                      </h3>
                      {!section.active && (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                          Skrytá
                        </span>
                      )}
                    </div>

                    {section.subtitle && (
                      <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                        {section.subtitle}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-md bg-navy/5 px-2 py-0.5 font-semibold text-navy">
                        {SECTION_TYPE_LABELS[section.sectionType]}
                      </span>
                      <span className="rounded-md bg-sky-50 border border-sky-200/80 px-2 py-0.5 font-medium text-sky-800">
                        {DATA_SOURCE_LABELS[section.dataSource]}
                        {section.dataSource === "category" && section.categorySlug
                          ? `: ${categoryNameBySlug.get(section.categorySlug) || section.categorySlug}`
                          : ""}
                        {section.dataSource === "manual"
                          ? ` (${section.manualSlugs.length})`
                          : ""}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                        {section.itemLimit} položek · {section.columns} sl.
                      </span>
                      {section.deduplicate ? (
                        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
                          ✓ Bez opakování značek
                        </span>
                      ) : (
                        <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 font-medium text-amber-800">
                          Může opakovat TOP značky
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || isPending}
                    onClick={() => handleMove(idx, -1)}
                    title="Posunout sekci nahoru"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:border-green hover:text-navy disabled:opacity-30 cursor-pointer"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1 || isPending}
                    onClick={() => handleMove(idx, 1)}
                    title="Posunout sekci dolů"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:border-green hover:text-navy disabled:opacity-30 cursor-pointer"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggle(section)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      section.active
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {section.active ? "Aktivní" : "Zapnout"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingNew(false);
                      setEditingId(isEditing ? null : section.id);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:border-green transition-colors cursor-pointer"
                  >
                    {isEditing ? "Zavřít" : "Upravit"}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(section)}
                    title="Smazat sekci"
                    className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Smazat
                  </button>
                </div>
              </div>

              {isEditing && (
                <SectionEditorForm
                  initial={section}
                  categories={categories}
                  offers={offers}
                  isPending={isPending}
                  onCancel={() => setEditingId(null)}
                  onSave={handleSaveSection}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
