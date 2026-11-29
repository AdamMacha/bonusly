"use client";

import { useMemo, useState } from "react";

interface OfferOption {
  id: string;
  name: string;
  userCashbackLabel: string | null;
}

interface ClaimItem {
  id: string;
  orderNumber: string;
  orderDate: string;
  orderAmount: number;
  status: "PENDING" | "REVIEWING" | "APPROVED" | "REJECTED";
  adminNote: string | null;
  createdAt: string;
  offer: { name: string; slug: string };
}

interface ClaimFormProps {
  offers: OfferOption[];
  initialClaims: ClaimItem[];
}

const STATUS_LABELS: Record<ClaimItem["status"], { label: string; classes: string }> = {
  PENDING: {
    label: "Přijato ke kontrole",
    classes: "bg-amber-50 border-amber-200 text-amber-800",
  },
  REVIEWING: {
    label: "Řešíme s partnerem",
    classes: "bg-sky-50 border-sky-200 text-sky-800",
  },
  APPROVED: {
    label: "Schváleno & připsáno",
    classes: "bg-emerald-50 border-emerald-200 text-emerald-800",
  },
  REJECTED: {
    label: "Zamítnuto",
    classes: "bg-red-50 border-red-200 text-red-800",
  },
};

export function ClaimForm({ offers, initialClaims }: ClaimFormProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [offerId, setOfferId] = useState("");
  const [orderDate, setOrderDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [orderNumber, setOrderNumber] = useState("");
  const [orderAmount, setOrderAmount] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [claims, setClaims] = useState<ClaimItem[]>(initialClaims);

  const filteredOffers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return offers;
    return offers.filter((o) => o.name.toLowerCase().includes(q));
  }, [offers, searchTerm]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offerId,
          orderDate,
          orderNumber,
          orderAmount: Number(orderAmount),
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Nepodařilo se odeslat reklamaci." });
      } else {
        setFeedback({ type: "success", text: data.message });
        if (data.claim) {
          setClaims((prev) => [data.claim, ...prev]);
        }
        setOrderNumber("");
        setOrderAmount("");
        setNote("");
      }
    } catch {
      setFeedback({ type: "error", text: "Chyba spojení se serverem. Zkuste to prosím znovu." });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-10">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div>
          <h2 className="text-lg font-extrabold text-navy">Nahlásit chybějící cashback</h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Vyplňte údaje z potvrzení objednávky v e-mailu. Reklamaci podávejte nejdříve 24 hodin a
            nejpozději 60 dní po nákupu.
          </p>
        </div>

        {feedback && (
          <div
            className={`rounded-xl p-4 text-sm flex items-start gap-2.5 ${
              feedback.type === "success"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
                : "bg-red-50 border border-red-200 text-red-800"
            }`}
          >
            <span className="font-bold">{feedback.type === "success" ? "✓" : "⚠️"}</span>
            <p>{feedback.text}</p>
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="claim-store-search" className="block text-xs font-bold text-navy">
            1. Vyberte partnerský e-shop ({offers.length} obchodů s cashbackem)
          </label>
          <input
            id="claim-store-search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Rychlé filtrování e-shopu (např. Vivantis, Lékárna, Vodafone...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none"
          />
          <select
            id="claim-offer"
            required
            value={offerId}
            onChange={(e) => setOfferId(e.target.value)}
            aria-label="Partnerský e-shop"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-navy focus:border-green focus:outline-none"
          >
            <option value="">— Vyberte e-shop ze seznamu —</option>
            {filteredOffers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} {o.userCashbackLabel ? `(${o.userCashbackLabel})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="claim-date" className="block text-xs font-bold text-navy mb-1">
              2. Datum objednávky
            </label>
            <input
              id="claim-date"
              type="date"
              required
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-navy focus:border-green focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="claim-order-number" className="block text-xs font-bold text-navy mb-1">
              3. Číslo objednávky
            </label>
            <input
              id="claim-order-number"
              type="text"
              required
              placeholder="např. 2026114892"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="claim-amount" className="block text-xs font-bold text-navy mb-1">
              4. Částka objednávky (Kč)
            </label>
            <input
              id="claim-amount"
              type="number"
              min={1}
              step="any"
              required
              placeholder="např. 2490"
              value={orderAmount}
              onChange={(e) => setOrderAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="claim-note" className="block text-xs font-bold text-navy mb-1">
            Poznámka (volitelné — např. použitý slevový kód, přibližný čas nákupu)
          </label>
          <textarea
            id="claim-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Např. nakupoval jsem přes Chrome kolem 18:30, bez AdBlocku..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-green px-6 py-3 text-sm font-bold text-navy hover:bg-green-light transition-all shadow-md shadow-green/20 disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? "Odesílám reklamaci..." : "Odeslat reklamaci ke kontrole →"}
        </button>
      </form>

      {/* Submitted Claims History */}
      {claims.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy">Vaše odeslané reklamace</h3>
            <span className="text-xs text-slate-400">{claims.length}</span>
          </div>
          <div className="divide-y divide-slate-100">
            {claims.map((claim) => {
              const badge = STATUS_LABELS[claim.status];
              return (
                <div
                  key={claim.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-navy">
                      {claim.offer.name}{" "}
                      <span className="font-mono text-xs font-normal text-slate-500">
                        #{claim.orderNumber}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Objednávka z {new Date(claim.orderDate).toLocaleDateString("cs-CZ")} ·{" "}
                      <strong className="text-navy">
                        {claim.orderAmount.toLocaleString("cs-CZ")} Kč
                      </strong>
                    </p>
                    {claim.adminNote && (
                      <p className="mt-1.5 text-xs text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200/70">
                        <strong>Vyjádření BONUSLY:</strong> {claim.adminNote}
                      </p>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center self-start sm:self-center rounded-full border px-3 py-1 text-xs font-bold ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
