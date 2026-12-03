/**
 * Zajišťuje, že štítek promo akce (promo.badge) nikdy neprozradí samotný slevový kód
 * před kliknutím na 3D Click-to-Reveal tlačítko (např. "Kód OUTLET30" -> "Ověřený kód").
 */
export function getSafePromoBadge(
  badge?: string | null,
  code?: string | null
): string | null {
  if (!badge) return null;
  const trimmed = badge.trim();
  if (!trimmed) return null;

  if (!code || !code.trim()) return trimmed;

  const normalizedCode = code.trim().toUpperCase();
  if (trimmed.toUpperCase().includes(normalizedCode)) {
    // Pokud badge obsahuje i procenta/částku (např. "Sleva 20 % · kód ABC"), necháme slevu
    const pctMatch = trimmed.match(/(až\s*)?(\d{1,2})\s*%/i);
    if (pctMatch) {
      return pctMatch[1] ? `Až -${pctMatch[2]} %` : `Sleva ${pctMatch[2]} %`;
    }
    const czkMatch = trimmed.match(/(\d{1,3}(?:[\s\u00a0.]?\d{3})*)\s*(?:Kč|CZK)/i);
    if (czkMatch) {
      return `Sleva ${czkMatch[1].trim()} Kč`;
    }
    return "Ověřený kód";
  }

  return trimmed;
}
