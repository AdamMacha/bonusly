/**
 * Deterministické formátování českých dat bez React Hydration Error (#418).
 * Server na Vercelu běží v UTC, prohlížeče v ČR v Europe/Prague — proto vždy
 * předáváme explicitní timeZone.
 */

export function formatCzDate(
  value: Date | string,
  options?: Omit<Intl.DateTimeFormatOptions, "timeZone">
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleDateString("cs-CZ", {
    ...options,
    timeZone: "Europe/Prague",
  });
}

export interface PromoValidityDisplay {
  label: string;
  isLongTerm: boolean;
  iso: string;
  /** Štítek urgence pro akce končící do 7 dnů (např. "🔥 Končí dnes", "⏰ Zbývají 3 dny") */
  urgencyLabel: string | null;
  isUrgent: boolean;
}

function getPragueCalendarDayMs(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = parts.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Formátuje datum platnosti promo akce uložené jako `YYYY-MM-DDT23:59:59Z`.
 * Používá UTC kalendářní den (shodný na serveru i v klientu, bez posunu o +1 den)
 * a pro dlouhodobé feedové akce (rok >= 2029) zobrazí „Dlouhodobá akce“.
 */
export function formatPromoValidUntil(
  value?: Date | string | null
): PromoValidityDisplay | null {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;

  const iso = date.toISOString();
  if (date.getUTCFullYear() >= 2029) {
    return {
      label: "Dlouhodobá akce",
      isLongTerm: true,
      iso,
      urgencyLabel: null,
      isUrgent: false,
    };
  }

  const targetDayMs = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const todayDayMs = getPragueCalendarDayMs(new Date());
  const daysLeft = Math.round((targetDayMs - todayDayMs) / 86_400_000);

  let urgencyLabel: string | null = null;
  if (daysLeft === 0) {
    urgencyLabel = "🔥 Pouze dnes";
  } else if (daysLeft === 1) {
    urgencyLabel = "⏰ Končí zítra";
  } else if (daysLeft >= 2 && daysLeft <= 4) {
    urgencyLabel = `⏰ Zbývají ${daysLeft} dny`;
  } else if (daysLeft >= 5 && daysLeft <= 7) {
    urgencyLabel = `⏰ Zbývá ${daysLeft} dní`;
  }

  return {
    label: date.toLocaleDateString("cs-CZ", { timeZone: "UTC" }),
    isLongTerm: false,
    iso,
    urgencyLabel,
    isUrgent: urgencyLabel !== null,
  };
}
