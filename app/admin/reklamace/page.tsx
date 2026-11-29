import { prisma } from "@/lib/db";
import { updateClaimStatus } from "@/lib/actions/claims";
import { ClaimStatus } from "@prisma/client";

const STATUS_STYLE: Record<ClaimStatus, string> = {
  PENDING: "bg-amber-50 border-amber-200 text-amber-800",
  REVIEWING: "bg-sky-50 border-sky-200 text-sky-800",
  APPROVED: "bg-emerald-50 border-emerald-200 text-emerald-800",
  REJECTED: "bg-red-50 border-red-200 text-red-800",
};

export default async function AdminReklamacePage() {
  const claims = await prisma.cashbackClaim.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      user: { select: { email: true, name: true } },
      offer: { select: { name: true, slug: true } },
    },
    take: 100,
  });

  async function handleUpdate(formData: FormData) {
    "use server";
    await updateClaimStatus(formData);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-navy">Reklamace chybějícího cashbacku</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Hlášení uživatelů o nepřipsaných objednávkách ({claims.length})
          </p>
        </div>
      </div>

      {claims.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
          Zatím žádné reklamace cashbacku.
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => (
            <div
              key={claim.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-navy">{claim.offer.name}</span>
                    <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                      Objednávka #{claim.orderNumber}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[claim.status]}`}
                    >
                      {claim.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Uživatel: <strong>{claim.user.email}</strong> · Datum objednávky:{" "}
                    <strong>{new Date(claim.orderDate).toLocaleDateString("cs-CZ")}</strong> · Částka:{" "}
                    <strong>{claim.orderAmount.toLocaleString("cs-CZ")} Kč</strong>
                  </p>
                  {claim.note && (
                    <p className="text-xs text-slate-500 mt-1.5">Poznámka uživatele: {claim.note}</p>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  Podáno {new Date(claim.createdAt).toLocaleString("cs-CZ")}
                </span>
              </div>

              <form
                action={handleUpdate}
                className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <input type="hidden" name="claimId" value={claim.id} />
                <select
                  name="status"
                  defaultValue={claim.status}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-navy"
                >
                  <option value="PENDING">PENDING (Přijato)</option>
                  <option value="REVIEWING">REVIEWING (Řešíme)</option>
                  <option value="APPROVED">APPROVED (Schváleno)</option>
                  <option value="REJECTED">REJECTED (Zamítnuto)</option>
                </select>
                <input
                  type="text"
                  name="adminNote"
                  defaultValue={claim.adminNote || ""}
                  placeholder="Vyjádření pro uživatele (zobrazí se mu na /reklamace)..."
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-navy"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-light transition-colors cursor-pointer"
                >
                  Uložit stav
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
