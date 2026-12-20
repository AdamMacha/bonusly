export const ADMIN_TX_SEEN_COOKIE = "ziskly_admin_tx_seen";
export const ADMIN_TX_SEEN_DEFAULT_DAYS = 7;

export function parseSeenTimestamp(raw?: string | null): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function getEffectiveSeenSince(raw?: string | null): Date {
  const parsed = parseSeenTimestamp(raw);
  if (parsed) return parsed;
  // Při úplně první návštěvě bez cookie považujeme za "nové" transakce za posledních 7 dní
  return new Date(Date.now() - ADMIN_TX_SEEN_DEFAULT_DAYS * 24 * 60 * 60 * 1000);
}

export interface SourceMeta {
  label: string;
  badgeClass: string;
}

export function getTransactionSourceMeta(source: string): SourceMeta {
  const key = source.trim().toLowerCase();
  if (key === "ehub") {
    return {
      label: "eHUB",
      badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    };
  }
  if (key === "cj") {
    return {
      label: "CJ.com",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (key === "dognet") {
    return {
      label: "Dognet",
      badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
    };
  }
  if (key === "affiliateport") {
    return {
      label: "AffiliatePort",
      badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    };
  }
  if (key === "affial") {
    return {
      label: "Affial",
      badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    };
  }
  if (key === "espoluprace" || key === "espolupráce") {
    return {
      label: "eSpolupráce",
      badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
    };
  }
  if (key === "welcome_bonus") {
    return {
      label: "Vstupní bonus",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  if (key === "referral_bonus") {
    return {
      label: "Doporučení",
      badgeClass: "bg-pink-50 text-pink-700 border-pink-200",
    };
  }
  if (key === "manual") {
    return {
      label: "Manuální",
      badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    };
  }
  return {
    label: source,
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  };
}
