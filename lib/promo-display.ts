function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Zajišťuje, že štítek promo akce (promo.badge) nikdy neprozradí samotný slevový kód
 * před kliknutím na 3D Click-to-Reveal tlačítko (např. "Kód OUTLET30" -> "Ověřený kód").
 */
export function getSafePromoBadge(
  badge?: string | null,
  code?: string | null,
  fallbackText?: string | null
): string | null {
  if (!badge) return null;
  const trimmed = badge.trim();
  if (!trimmed) return null;

  if (!code || !code.trim()) return trimmed;

  const normalizedCode = code.trim().toUpperCase();
  if (trimmed.toUpperCase().includes(normalizedCode)) {
    const source = `${trimmed} ${fallbackText || ""}`;
    const pctMatch = source.match(/(až\s*)?(\d{1,2})\s*%/i);
    if (pctMatch) {
      return pctMatch[1] ? `Až -${pctMatch[2]} %` : `Sleva ${pctMatch[2]} %`;
    }
    const czkMatch = source.match(/(\d{1,3}(?:[\s\u00a0.]?\d{3})*)\s*(?:Kč|CZK)/i);
    if (czkMatch) {
      return `Sleva ${czkMatch[1].replace(/[\s\u00a0.]+/g, " ").trim()} Kč`;
    }
    if (/doprava\s+zdarma/i.test(source)) {
      return "Doprava zdarma";
    }
    return "Ověřený kód";
  }

  return trimmed;
}

/**
 * Přirozeně v češtině odstraní samotný slevový kód z nadpisu, popisu nebo poznámky nabídky,
 * aby uživatel musel kód odhalit kliknutím na 3D Click-to-Reveal tlačítko.
 */
export function sanitizeCodeFromCopy(
  text?: string | null,
  codes?: string | (string | null | undefined)[] | null
): string {
  if (!text) return "";
  const rawList = Array.isArray(codes) ? codes : [codes];
  const validCodes = [...new Set(
    rawList
      .map((c) => (c || "").trim())
      .filter((c) => c.length >= 3)
  )].sort((a, b) => b.length - a.length);

  if (validCodes.length === 0) return text;

  let out = text;

  for (const code of validCodes) {
    const escaped = escapeRegExp(code);
    if (!new RegExp(escaped, "i").test(out)) continue;

    // 1. Závorky obsahující pouze odkaz na kód, např. "(kód lWcT2P)" nebo "(XMAS20, VIP15)"
    out = out.replace(
      new RegExp(`\\s*\\((?:(?:slevov[ýé]\\s+|promo\\s+)?k[óo]d(?:em|y)?\\s*:?\\s*)?["'„“]?${escaped}["'„“]?\\)`, "gi"),
      ""
    );

    // 2. "s použitím kódu CODE" / "při zadání kódu CODE"
    out = out.replace(
      new RegExp(`s\\s+použitím\\s+(?:slevového\\s+|promo\\s+)?k[óo]du\\s*:?\\s*["'„“]?${escaped}["'„“]?`, "gi"),
      "po zadání slevového kódu"
    );
    out = out.replace(
      new RegExp(`(?:při|po)\\s+(?:zadání|použití|uplatnění)\\s+(?:slevového\\s+|promo\\s+)?k[óo]du\\s*:?\\s*["'„“]?${escaped}["'„“]?`, "gi"),
      "po zadání slevového kódu"
    );

    // 3. "S kupónem: \"CODE\"" / "s kódem: CODE" / "se slevovým kódem CODE"
    out = out.replace(
      new RegExp(`\\b(se\\s+slevovým\\s+k[óo]dem|s\\s+promo\\s+k[óo]dem|s\\s+k[óo]dem|s\\s+kup[óo]nem)\\s*:?\\s*["'„“]?${escaped}["'„“]?`, "gi"),
      (_, prefix: string) =>
        /^S/.test(prefix) ? "Se slevovým kódem" : "se slevovým kódem"
    );

    // 4. "kódem CODE" (např. "s doporučovacím kódem CODE", "slevovým kódem CODE")
    out = out.replace(
      new RegExp(`(k[óo]dem|kup[óo]nem)\\s*:?\\s*["'„“]?${escaped}["'„“]?`, "gi"),
      "$1"
    );

    // 5. "Kód doporučení CODE" / "slevový kód CODE" / "promo kód CODE" / "kód CODE"
    out = out.replace(
      new RegExp(`(k[óo]d\\s+doporučení|povinný\\s+slevový\\s+k[óo]d|oficiální\\s+slevový\\s+k[óo]d|vánoční\\s+k[óo]d|slevový\\s+k[óo]d|promo\\s+k[óo]d|dlouhodobý\\s+k[óo]d)\\s*:?\\s*["'„“]?${escaped}["'„“]?`, "gi"),
      "$1"
    );
    out = out.replace(
      new RegExp(`\\b(K[óo]d)\\s*:?\\s*["'„“]?${escaped}["'„“]?`, "g"),
      "Slevový kód"
    );
    out = out.replace(
      new RegExp(`\\b(k[óo]d)\\s*:?\\s*["'„“]?${escaped}["'„“]?`, "g"),
      "slevový kód"
    );

    // 6. "dlouhodobý CODE (-15 %)" -> "dlouhodobý slevový kód (-15 %)"
    out = out.replace(
      new RegExp(`\\b(dlouhodobý|vánoční|exkluzivní)\\s+["'„“]?${escaped}["'„“]?`, "gi"),
      "$1 slevový kód"
    );

    // 7. Samostatný kód na začátku s pomlčkou: "CODE — 15% sleva" -> "15% sleva"
    out = out.replace(
      new RegExp(`^\\s*["'„“]?${escaped}["'„“]?\\s*[—–:-]?\\s*`, "i"),
      ""
    );

    // 8. Jakýkoli zbylý výskyt přesného kódu (včetně v uvozovkách nebo po čárce)
    out = out.replace(
      new RegExp(`[,;]?\\s*["'„“]?${escaped}["'„“]?`, "gi"),
      ""
    );
  }

  // Finální vyčištění mezer, prázdných závorek a zdvojené interpunkce
  out = out
    .replace(/\(\s*[,;—–-]*\s*\)/g, "")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/([—–-])\s*([—–-])/g, "$1")
    .replace(/^\s*[—–:-]\s*/, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  // Kapitalizace prvního znaku, pokud odstranění kódu na začátku nechalo malé písmeno
  if (out.length > 0 && /^[a-záčďéěíňóřšťúůýž]/.test(out)) {
    out = out.charAt(0).toUpperCase() + out.slice(1);
  }

  return out;
}
