import { getDefaultCashbackSharePct } from "@/lib/cashback";
import { areCouponsAllowedForOffer, getOfferCashbackLabel, isEshopCategory } from "@/lib/offer-seo";

export interface CashbackTier {
  label: string;
  rate: string;
  note?: string;
}

export interface PriceAfterCashbackExample {
  samplePriceCzk: number;
  ratePct: number;
  cashbackCzk: number;
  netPriceCzk: number;
}

export interface ResolvedOfferTerms {
  tiers: CashbackTier[];
  exclusions: string[];
  cookieDuration: string | null;
  priceAfterCashbackExample: PriceAfterCashbackExample | null;
  hasCustomTiers: boolean;
  hasCustomExclusions: boolean;
}

export interface OfferTermsInput {
  slug: string;
  name: string;
  category: { slug: string; name: string };
  cashbackAllowed: boolean;
  partnerNetwork?: string | null;
  partnerCommissionRate?: string | null;
  cashbackSharePct?: number | null;
  userCashbackLabel?: string | null;
  cashbackTiers?: unknown;
  exclusions?: string[] | null;
  cons?: string[] | null;
  rewardAmount?: number | null;
  promoCode?: string | null;
}

function formatCzechPercent(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return `${rounded.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })} %`;
}

export function extractCookieDuration(partnerCommissionRate?: string | null): string | null {
  if (!partnerCommissionRate) return null;
  const match = partnerCommissionRate.match(
    /(\d+)\s*(?:d(?:n[iíů]?|ny|en)?|d\b)(?:\s*cookie)?/i
  );
  if (!match) return null;
  const days = Number(match[1]);
  if (!Number.isFinite(days) || days <= 0 || days > 365) return null;
  if (days === 1) return "1 den";
  if (days >= 2 && days <= 4) return `${days} dny`;
  return `${days} dní`;
}

function parseCustomTiers(raw: unknown): CashbackTier[] {
  if (!Array.isArray(raw)) return [];
  const tiers: CashbackTier[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const label = typeof obj.label === "string" ? obj.label.trim() : "";
    const rate = typeof obj.rate === "string" ? obj.rate.trim() : "";
    const note = typeof obj.note === "string" && obj.note.trim() ? obj.note.trim() : undefined;
    if (label && rate) {
      tiers.push({ label, rate, note });
    }
  }
  return tiers;
}

function parsePercentRangeFromGross(
  partnerCommissionRate?: string | null,
  sharePct: number = getDefaultCashbackSharePct()
): { minPct: number; maxPct: number } | null {
  if (!partnerCommissionRate) return null;
  // Záměrně přeskočíme popisky typu "42 % z provize tržiště", kde nejde o % z ceny košíku
  if (/z\s+provize/i.test(partnerCommissionRate)) return null;

  const rangeMatch = partnerCommissionRate.match(
    /(\d+(?:[.,]\d+)?)\s*%?\s*[–\-]\s*(\d+(?:[.,]\d+)?)\s*%/
  );
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1].replace(",", ".")) * (sharePct / 100);
    const b = parseFloat(rangeMatch[2].replace(",", ".")) * (sharePct / 100);
    const minPct = Math.min(a, b);
    const maxPct = Math.max(a, b);
    if (maxPct > 0) return { minPct, maxPct };
  }

  return null;
}

function parseTopUserPercent(label?: string | null, tiers: CashbackTier[] = []): number | null {
  const sources = [label || "", ...tiers.map((t) => t.rate)];
  let best = 0;
  for (const s of sources) {
    const matches = [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)];
    for (const m of matches) {
      const n = parseFloat(m[1].replace(",", "."));
      if (Number.isFinite(n) && n > best && n <= 40) {
        best = n;
      }
    }
  }
  return best > 0 ? best : null;
}

function getSampleCartAmount(categorySlug: string, offerSlug: string): number {
  if (["cedok", "fischer", "eximtours", "blue-style", "nev-dama", "kiwi", "esky"].includes(offerSlug)) {
    return 15000;
  }
  if (categorySlug === "elektro") return 10000;
  if (categorySlug === "dum-a-zahrada") return 4000;
  return 2500;
}

function getCategoryRangeLabels(categorySlug: string, name: string): { lowerLabel: string; upperLabel: string } {
  if (categorySlug === "elektro") {
    return {
      lowerLabel: "Telefony, notebooky a vlajková elektronika",
      upperLabel: "Příslušenství, kabely, kryty a vybraný sortiment",
    };
  }
  if (categorySlug === "moda-a-doplnky") {
    return {
      lowerLabel: "Výprodejové zboží, limitky a stálí zákazníci",
      upperLabel: "Běžné kolekce a objednávky nových zákazníků",
    };
  }
  if (categorySlug === "dum-a-zahrada") {
    return {
      lowerLabel: "Velké spotřebiče, nářadí a sezónní akce",
      upperLabel: "Bytové doplňky, dekorace a zahradní sortiment",
    };
  }
  return {
    lowerLabel: `Základní kategorie na ${name}`,
    upperLabel: "Prémiové kategorie a vybrané nezlevněné položky",
  };
}

export function resolveOfferTerms(offer: OfferTermsInput): ResolvedOfferTerms {
  const customTiers = parseCustomTiers(offer.cashbackTiers);
  const customExclusions = Array.isArray(offer.exclusions)
    ? offer.exclusions.map((e) => e.trim()).filter(Boolean)
    : [];

  const sharePct =
    typeof offer.cashbackSharePct === "number" &&
    Number.isFinite(offer.cashbackSharePct) &&
    offer.cashbackSharePct > 0 &&
    offer.cashbackSharePct <= 95
      ? offer.cashbackSharePct
      : getDefaultCashbackSharePct();

  const cashbackLabel = getOfferCashbackLabel({
    cashbackAllowed: offer.cashbackAllowed,
    userCashbackLabel: offer.userCashbackLabel,
    rewardAmount: offer.rewardAmount,
  });

  const cookieDuration = extractCookieDuration(offer.partnerCommissionRate);
  const couponsAllowed = areCouponsAllowedForOffer(offer.slug);
  const isEshop = isEshopCategory(offer.category.slug);

  let tiers: CashbackTier[] = customTiers;
  if (tiers.length === 0 && (offer.cashbackAllowed || Boolean(cashbackLabel))) {
    const derivedTiers: CashbackTier[] = [];
    const range = parsePercentRangeFromGross(offer.partnerCommissionRate, sharePct);

    if (range && range.maxPct > range.minPct) {
      const { lowerLabel, upperLabel } = getCategoryRangeLabels(offer.category.slug, offer.name);
      derivedTiers.push({
        label: upperLabel,
        rate: formatCzechPercent(range.maxPct),
        note: "Z ceny objednávky bez DPH a dopravy",
      });
      derivedTiers.push({
        label: lowerLabel,
        rate: formatCzechPercent(range.minPct),
        note: "Dle zařazení položky u partnera",
      });
    } else if (cashbackLabel) {
      derivedTiers.push({
        label: isEshop ? "Schválená online objednávka" : "Schválená žádost / registrace přes ZISKLY",
        rate: cashbackLabel.replace(/^Cashback\s+/i, "").trim() || cashbackLabel,
        note: isEshop ? "Z ceny zboží bez DPH a dopravy" : "Po splnění podmínek partnera",
      });
    }

    if (isEshop) {
      derivedTiers.push({
        label: "Dárkové poukazy, doprava a dobírka",
        rate: "0 % (vyloučeno)",
        note: "Na tyto položky se cashback standardně nevztahuje",
      });
    }

    tiers = derivedTiers;
  }

  let exclusions: string[] = [...customExclusions];
  if (exclusions.length === 0) {
    if (offer.cashbackAllowed || Boolean(cashbackLabel)) {
      if (isEshop) {
        exclusions = [
          "Nákup nebo dobití dárkových poukazů (voucherů) a platba dárkovou kartou.",
          couponsAllowed
            ? "Použití neschváleného slevového kódu mimo ZISKLY.cz (může zrušit připsání cashbacku)."
            : "Partner nepovoluje kombinaci cashbacku s veřejnými kupónovými kódy.",
          "Cena dopravy, dobírky, balného a DPH (cashback se počítá z čisté hodnoty zboží).",
          "Objednávky dokončené v mobilní aplikaci e-shopu, po telefonu nebo se zapnutým AdBlockem.",
          "Stornované, vrácené a velkoobchodní (B2B) objednávky.",
        ];
      } else {
        exclusions = [
          "Odměna platí pouze pro nové zákazníky nebo první sjednání smlouvy přes ZISKLY odkaz.",
          "Objednávku je nutné dokončit online ve stejném okně prohlížeče bez blokátoru reklam.",
          "Neúplné, zrušené nebo po telefonu doprojednané žádosti se nezapočítávají.",
        ];
      }
    }
  }

  let priceAfterCashbackExample: PriceAfterCashbackExample | null = null;
  if (isEshop && (offer.cashbackAllowed || Boolean(cashbackLabel))) {
    const ratePct = parseTopUserPercent(cashbackLabel, tiers);
    if (ratePct !== null) {
      const samplePriceCzk = getSampleCartAmount(offer.category.slug, offer.slug);
      const cashbackCzk = Math.round((samplePriceCzk * ratePct) / 100);
      if (cashbackCzk >= 1) {
        priceAfterCashbackExample = {
          samplePriceCzk,
          ratePct,
          cashbackCzk,
          netPriceCzk: samplePriceCzk - cashbackCzk,
        };
      }
    }
  }

  return {
    tiers,
    exclusions,
    cookieDuration,
    priceAfterCashbackExample,
    hasCustomTiers: customTiers.length > 0,
    hasCustomExclusions: customExclusions.length > 0,
  };
}
