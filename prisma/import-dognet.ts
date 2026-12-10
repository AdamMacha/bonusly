import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  fetchDognetAdChannels,
  fetchApprovedDognetCampaigns,
  fetchActiveDognetCoupons,
  buildDognetAffiliateUrl,
  type DognetCampaign,
  type DognetCoupon,
} from "../lib/dognet-api";
import { computeOfferPriority } from "../lib/offer-priority";

const prisma = new PrismaClient();
const LOGOS_DIR = path.join(process.cwd(), "public", "logos");

// Známé značky z Dognetu pro vyšší prioritu a featured označení
const TOP_BRAND_PRIORITIES: Record<string, number> = {
  dyson: 615,
  wolt: 610,
  electrolux: 595,
  delonghi: 590,
  bonprix: 585,
  "mango-outlet": 575,
  tamaris: 570,
  humanic: 565,
  "4fstore": 560,
  sonnentor: 550,
  kiehls: 545,
  enervit: 535,
  fera24: 530,
  canatura: 525,
  colorland: 520,
  restorio: 515,
  misura: 510,
};

function getMeta(c: DognetCampaign, name: string): string | null {
  const val = c.metas?.find((m) => m.name === name)?.value;
  return val && val.trim() !== "" ? val.trim() : null;
}

function cleanDisplayName(rawName: string): string {
  let name = rawName
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\/(cs-cz|cs-CZ|cz\/cs|cs\/cze|cz|cs)\/?$/i, "")
    .replace(/\/+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  // Pěknější názvy pro vybrané mezinárodní domény
  const lower = name.toLowerCase();
  if (lower === "mangooutlet.com") return "Mango Outlet";
  if (lower === "wolt.com") return "Wolt";
  if (lower === "tamaris.com") return "Tamaris.cz";
  if (lower === "delonghi.com") return "DeLonghi.cz";
  if (lower === "sonnentor.com") return "Sonnentor.cz";
  if (lower === "humanic.net") return "Humanic.cz";
  if (lower === "colorland.com") return "Colorland.cz";
  if (lower === "canatura.com") return "Canatura.cz";
  if (lower === "hemnia.com") return "Hemnia.cz";
  if (lower === "craftiry.com") return "Craftiry.cz";
  if (lower === "budsforbuddies.com") return "BudsForBuddies.cz";

  // Velké první písmeno pokud začíná malým
  if (name.length > 0 && name[0] === name[0].toLowerCase() && !name.startsWith("i-") && !name.startsWith("iZ")) {
    name = name[0].toUpperCase() + name.slice(1);
  }
  return name;
}

function makeSlug(displayName: string): string {
  return displayName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\.(cz|sk|com|eu|net|org|shop|store|ai|io|top)$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cleanBaseForDupe(s: string): string {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\/.*$/g, "")
    .replace(/\.(cz|sk|com|eu|net|org|shop|store|ai|io|top)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function normHost(u?: string | null): string {
  if (!u) return "";
  try {
    return new URL(u.startsWith("http") ? u : `https://${u}`).hostname
      .toLowerCase()
      .replace(/^www\./, "");
  } catch {
    return "";
  }
}

function mapCategorySlug(c: DognetCampaign): string {
  const cats = (c.campaign_categories || []).map((x) => x.name.toLowerCase());
  const joined = cats.join(" | ");

  if (joined.includes("finance and services")) return "finance";
  if (
    joined.includes("health and beauty") ||
    joined.includes("výživové doplnky") ||
    joined.includes("kozmetika") ||
    joined.includes("lieky") ||
    joined.includes("prírodné výrobky") ||
    joined.includes("podpora potencie") ||
    joined.includes("food and drinks") ||
    joined.includes("zdravé stravovanie") ||
    joined.includes("jedlo a pochutiny") ||
    joined.includes("káva, čaj")
  ) {
    return "krasa-a-zdravi";
  }
  if (
    joined.includes("fashion and accessories") ||
    joined.includes("oblečenie") ||
    joined.includes("topánky") ||
    joined.includes("spodné prádlo")
  ) {
    return "moda-a-doplnky";
  }
  if (
    joined.includes("electronics and lights") ||
    joined.includes("počítače") ||
    joined.includes("domáca elektronika") ||
    joined.includes("hobby elektronika") ||
    joined.includes("svetlá a žiarovky")
  ) {
    return "elektro";
  }
  if (
    joined.includes("household and garden") ||
    joined.includes("nábytok") ||
    joined.includes("bytové doplnky") ||
    joined.includes("kuchyňa") ||
    joined.includes("záhrada") ||
    joined.includes("auto-moto")
  ) {
    return "dum-a-zahrada";
  }
  if (
    joined.includes("childrens goods") ||
    joined.includes("hračky") ||
    joined.includes("detská izba") ||
    joined.includes("šperky") ||
    joined.includes("sports") ||
    joined.includes("army a outdoor") ||
    joined.includes("erotica") ||
    joined.includes("erotické")
  ) {
    return "nakupy-a-volny-cas";
  }
  return "zvirata-a-darky";
}

function getCategoryCzechLabel(categorySlug: string): string {
  const map: Record<string, string> = {
    finance: "finance a služby",
    "krasa-a-zdravi": "zdraví, krásu a potraviny",
    "moda-a-doplnky": "módu, obuv a doplňky",
    elektro: "elektroniku a domácí spotřebiče",
    "dum-a-zahrada": "dům, byt, zahradu a auto",
    "nakupy-a-volny-cas": "volný čas, sport, šperky a dárky",
    "zvirata-a-darky": "dárky, chovatelství a hobby",
  };
  return map[categorySlug] || "online nakupování";
}

function formatNumberCz(num: number): string {
  const rounded = Math.round(num * 100) / 100;
  return String(rounded).replace(".", ",");
}

interface ParsedCommission {
  partnerCommissionRate: string | null;
  userCashbackLabel: string | null;
  cashbackBonusText: string | null;
}

function parseCommission(
  rawComm: string | null,
  rawDesc: string | null,
  cashbackAllowed: boolean
): ParsedCommission {
  let commStr = rawComm?.trim() || "";

  // Zkus vytáhnout provizi z popisu, pokud meta chybí
  if (!commStr && rawDesc) {
    const m = rawDesc.match(/##Commission:?##:?\s*<\/[^>]+>\s*([^<\n]+)/i);
    if (m?.[1]) {
      commStr = m[1].replace(/&nbsp;/g, " ").trim();
    }
  }

  if (!commStr) {
    return {
      partnerCommissionRate: null,
      userCashbackLabel: cashbackAllowed ? "Cashback z nákupu" : null,
      cashbackBonusText: cashbackAllowed ? "Cashback z každé objednávky" : null,
    };
  }

  const normalized = commStr.replace(/\s+/g, " ").trim();
  const isUpTo = /up to|až|do|–|-/i.test(normalized);

  // Hledáme procenta
  const pctMatches = [...normalized.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map((m) =>
    parseFloat(m[1].replace(",", "."))
  );
  if (pctMatches.length > 0) {
    const maxPct = Math.max(...pctMatches);
    const halfPct = maxPct / 2;
    const partnerRate = isUpTo
      ? `až ${formatNumberCz(maxPct)} %`
      : `${formatNumberCz(maxPct)} %`;
    if (!cashbackAllowed) {
      return {
        partnerCommissionRate: partnerRate,
        userCashbackLabel: null,
        cashbackBonusText: null,
      };
    }
    const label = isUpTo
      ? `Cashback až ${formatNumberCz(halfPct)} %`
      : `Cashback ${formatNumberCz(halfPct)} %`;
    return {
      partnerCommissionRate: partnerRate,
      userCashbackLabel: label,
      cashbackBonusText: `${label} z nákupu`,
    };
  }

  // Hledáme EUR / Kč
  const eurMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:€|eur)/i);
  if (eurMatch) {
    const val = parseFloat(eurMatch[1].replace(",", "."));
    const halfVal = val / 2;
    const partnerRate = `${formatNumberCz(val)} €`;
    if (!cashbackAllowed) {
      return {
        partnerCommissionRate: partnerRate,
        userCashbackLabel: null,
        cashbackBonusText: null,
      };
    }
    const label = `Cashback ${formatNumberCz(halfVal)} €`;
    return {
      partnerCommissionRate: partnerRate,
      userCashbackLabel: label,
      cashbackBonusText: `${label} za objednávku`,
    };
  }

  const czkMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:kč|czk)/i);
  if (czkMatch) {
    const val = parseFloat(czkMatch[1].replace(",", "."));
    const halfVal = Math.round(val / 2);
    const partnerRate = `${formatNumberCz(val)} Kč`;
    if (!cashbackAllowed) {
      return {
        partnerCommissionRate: partnerRate,
        userCashbackLabel: null,
        cashbackBonusText: null,
      };
    }
    const label = `Cashback ${halfVal} Kč`;
    return {
      partnerCommissionRate: partnerRate,
      userCashbackLabel: label,
      cashbackBonusText: `${label} za objednávku`,
    };
  }

  return {
    partnerCommissionRate: normalized.slice(0, 80),
    userCashbackLabel: cashbackAllowed ? "Cashback z nákupu" : null,
    cashbackBonusText: cashbackAllowed ? "Cashback z nákupu" : null,
  };
}

function stripHtmlToCleanParagraphs(html: string | null): string[] {
  if (!html) return [];
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(p|div|li|h[1-6]|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/##[^#]+##:?/g, "")
    .replace(/[ \t]+/g, " ");

  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => {
      if (l.length < 30) return false;
      // Odfiltrujeme interní affiliate pokyny (PPC, publisher, provize, bannery, XML feed)
      if (
        /\b(ppc|publisher|publishery|cashback|kupónov|voucher|xml feed|bannery|proviz[eí]|commission|cookie|tracking|brand bidding|adwords|sklik|sem|css|mailing|affil|dognet)\b/i.test(
          l
        )
      ) {
        return false;
      }
      return true;
    });

  return lines.slice(0, 3);
}

function mapCouponBadge(type: number, code: string | null): string {
  if (code) return "Slevový kód";
  switch (type) {
    case 1:
      return "Sleva";
    case 2:
      return "Dárek";
    case 3:
      return "Výprodej";
    case 5:
      return "Doprava zdarma";
    default:
      return "Akce";
  }
}

async function downloadLogo(logoUrl: string | null, slug: string): Promise<string | null> {
  if (!logoUrl) return null;
  try {
    const res = await fetch(logoUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (ZISKLY Bot)" },
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/")) return null;

    let ext = ".png";
    if (contentType.includes("svg")) ext = ".svg";
    else if (contentType.includes("jpeg") || contentType.includes("jpg")) ext = ".jpg";
    else if (contentType.includes("webp")) ext = ".webp";
    else if (contentType.includes("gif")) ext = ".gif";

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) return null;

    fs.mkdirSync(LOGOS_DIR, { recursive: true });
    const filename = `${slug}${ext}`;
    fs.writeFileSync(path.join(LOGOS_DIR, filename), buf);
    return `/logos/${filename}`;
  } catch {
    return null;
  }
}

async function run() {
  console.log("🚀 Přihlašuji se k Dognet Publisher API...");
  const channels = await fetchDognetAdChannels();
  const channel = channels.find((c) => c.status === 1) || channels[0];
  if (!channel) {
    throw new Error("Nenalezen žádný aktivní ad channel v Dognetu.");
  }
  console.log(`✅ Ad channel: ${channel.name} (ID ${channel.id}, code ${channel.code})`);

  console.log("📥 Stahuji schválené kampaně a aktivní kupóny z Dognet API...");
  const [campaigns, coupons] = await Promise.all([
    fetchApprovedDognetCampaigns(channel.id),
    fetchActiveDognetCoupons(channel.id),
  ]);
  console.log(`📊 Staženo ${campaigns.length} schválených kampaní a ${coupons.length} platných kupónů.`);

  // Načteme existující nabídky a kategorie z DB
  const [existingOffers, categories] = await Promise.all([
    prisma.offer.findMany({
      select: { id: true, name: true, slug: true, trackingSlug: true, referralUrl: true },
    }),
    prisma.category.findMany({ select: { id: true, slug: true } }),
  ]);

  const categoryIdBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const existingSlugs = new Set(existingOffers.map((o) => o.slug.toLowerCase()));
  const existingTrackingSlugs = new Set(existingOffers.map((o) => o.trackingSlug.toLowerCase()));
  const existingBaseNames = new Set(existingOffers.map((o) => cleanBaseForDupe(o.name)));
  const existingBaseSlugs = new Set(existingOffers.map((o) => cleanBaseForDupe(o.slug)));
  const existingHosts = new Set(
    existingOffers
      .map((o) => normHost(o.referralUrl))
      .filter(
        (h) =>
          h &&
          !h.includes("ehub") &&
          !h.includes("cj.com") &&
          !h.includes("go2cloud") &&
          !h.includes("tkqlhce") &&
          !h.includes("anrdoezrs") &&
          !h.includes("dpbolvw") &&
          !h.includes("jdoqocy") &&
          !h.includes("kqzyfj") &&
          !h.includes("dognet")
      )
  );

  // Seskupíme kupóny podle campaign_id
  const couponsByCampaign = new Map<number, DognetCoupon[]>();
  for (const cp of coupons) {
    if (!couponsByCampaign.has(cp.campaign_id)) {
      couponsByCampaign.set(cp.campaign_id, []);
    }
    couponsByCampaign.get(cp.campaign_id)!.push(cp);
  }

  // Filtrujeme duplicity
  const toImport: DognetCampaign[] = [];
  const skipped: string[] = [];

  for (const c of campaigns) {
    const cBase = cleanBaseForDupe(c.name);
    const cHost = normHost(c.url);
    const cHostBase = cleanBaseForDupe(cHost);

    const isDupe =
      (cHost && existingHosts.has(cHost)) ||
      (cBase && (existingBaseNames.has(cBase) || existingBaseSlugs.has(cBase))) ||
      (cHostBase && (existingBaseNames.has(cHostBase) || existingBaseSlugs.has(cHostBase)));

    if (isDupe) {
      skipped.push(c.name);
      continue;
    }
    toImport.push(c);
  }

  console.log(`⏭️  Přeskočeno duplicit: ${skipped.length} (${skipped.join(", ")})`);
  console.log(`🆕 Nových kampaní k importu: ${toImport.length}`);

  // Stáhneme loga paralelně v dávkách po 15
  const prepared = toImport.map((c) => {
    const displayName = cleanDisplayName(c.name);
    let slug = makeSlug(displayName);
    if (!slug) slug = `dognet-${c.id}`;
    while (existingSlugs.has(slug) || existingTrackingSlugs.has(slug)) {
      slug = `${slug}-dognet`;
    }
    existingSlugs.add(slug);
    existingTrackingSlugs.add(slug);
    return { campaign: c, displayName, slug };
  });

  console.log("🖼️  Stahuji oficiální loga z Dognetu...");
  const logoPaths = new Map<number, string | null>();
  for (let i = 0; i < prepared.length; i += 15) {
    const batch = prepared.slice(i, i + 15);
    await Promise.all(
      batch.map(async ({ campaign, slug }) => {
        const localLogo = await downloadLogo(campaign.logo_url, slug);
        logoPaths.set(campaign.id, localLogo);
      })
    );
  }
  const downloadedLogosCount = [...logoPaths.values()].filter(Boolean).length;
  console.log(`✅ Staženo log: ${downloadedLogosCount} / ${prepared.length}`);

  // Import do PostgreSQL
  let importedOffers = 0;
  let importedPromos = 0;
  let importedFaqs = 0;

  for (const { campaign: c, displayName, slug } of prepared) {
    const categorySlug = mapCategorySlug(c);
    const categoryId = categoryIdBySlug.get(categorySlug);
    if (!categoryId) {
      console.warn(`⚠️ Nenalezena kategorie ${categorySlug} pro ${displayName}`);
      continue;
    }

    const cashbackAllowed = (c.ad_channel_types || []).some((t) => t.id === 14);
    const cookieDaysRaw = getMeta(c, "cookie_lifetime");
    const cookieDays = cookieDaysRaw ? Math.round(parseFloat(cookieDaysRaw)) : 30;
    const rawComm = getMeta(c, "commission");
    const comm = parseCommission(rawComm, c.description, cashbackAllowed);

    const storeUrl = c.url?.trim() || `https://${displayName.toLowerCase()}`;
    const affiliateUrl = buildDognetAffiliateUrl(channel.code, storeUrl);

    const campCoupons = couponsByCampaign.get(c.id) || [];
    const primaryCodeCoupon = campCoupons.find((cp) => cp.code && cp.code.trim() !== "");
    const promoCode = primaryCodeCoupon?.code?.trim() || null;
    const promoCodeNote = primaryCodeCoupon?.description?.trim() || null;

    const cleanParagraphs = stripHtmlToCleanParagraphs(c.description);
    const catLabel = getCategoryCzechLabel(categorySlug);

    const introText =
      cleanParagraphs.length > 0
        ? cleanParagraphs[0].slice(0, 320)
        : `Ověřený e-shop ${displayName} se zaměřením na ${catLabel}.`;

    const shortDescription = cashbackAllowed && comm.userCashbackLabel
      ? `${introText.replace(/\.$/, "")} Nakupujte přes ZISKLY a získejte ${comm.userCashbackLabel.toLowerCase()}.`.slice(0, 260)
      : `${introText.replace(/\.$/, "")} Aktuální nabídky a ověřené akce přes ZISKLY.`.slice(0, 260);

    const extraParagraph = cleanParagraphs.length > 1 ? `\n\n${cleanParagraphs[1]}` : "";
    const cashbackSection = cashbackAllowed
      ? `\n\n### Jak získat ${comm.userCashbackLabel || "Cashback"} na ${displayName}\n1. Přihlaste se ke svému účtu na **ZISKLY.cz** (registrace je zdarma se vstupním bonusem +50 Kč).\n2. Proklikněte se na ${displayName} přes tlačítko na této stránce a dokončete nákup v jednom okně prohlížeče.\n3. Po schválení objednávky vám připíšeme **${comm.userCashbackLabel || "cashback"}** (férový podíl 50/50 z provize) do vaší ZISKLY peněženky (výplata od 250 Kč).`
      : `\n\n### Jak nakoupit výhodně na ${displayName}\n1. Proklikněte se na ${displayName} přes ověřené tlačítko na této stránce.\n2. Využijte aktuální akce, slevy nebo ověřené slevové kódy uvedené níže.`;

    const description = `**${displayName}** — ${introText}${extraParagraph}${cashbackSection}`;

    const bonus =
      cashbackAllowed && comm.cashbackBonusText
        ? promoCode
          ? `${comm.userCashbackLabel} + kód ${promoCode}`
          : comm.cashbackBonusText
        : promoCode
          ? `Slevový kód ${promoCode}`
          : "Ověřené akce a slevy";

    const bonusDescription = cashbackAllowed
      ? `Nakupujte na ${displayName} přes ZISKLY a získejte ${comm.userCashbackLabel?.toLowerCase() || "cashback"} zpět do peněženky.`
      : `Využijte ověřené slevy a akční nabídky e-shopu ${displayName}.`;

    const requirements = cashbackAllowed
      ? [
          `Přihlásit se do účtu ZISKLY.cz před proklikem na ${displayName}.`,
          `Povolit cookies (měřicí okno ${cookieDays} dní) a vypnout AdBlock.`,
          "Dokončit objednávku v témže okně prohlížeče bez použití neověřených cizích kódů.",
        ]
      : [
          `Prokliknout se na ${displayName} přes ověřený odkaz na ZISKLY.cz.`,
          "Zkontrolovat podmínky a platnost vybrané akce přímo v košíku e-shopu.",
        ];

    const pros = [
      cashbackAllowed
        ? `${comm.userCashbackLabel || "Cashback z nákupu"} (férové dělení provize 50/50 na ZISKLY.cz).`
        : `Ověřený partner s aktuálními akcemi a nabídkami.`,
      `Délka měřicího cookie okna ${cookieDays} dní.`,
    ];
    if (campCoupons.length > 0) {
      pros.push(`Aktuálně ${campCoupons.length} ověřených akcí a kupónů.`);
    }

    const cons: string[] = [];
    if (c.name.toLowerCase().includes("shutting down")) {
      cons.push("Kampaň má oznámené ukončení k 31. 12. 2026.");
    } else if (!cashbackAllowed) {
      cons.push("Inzerent neumožňuje cashback — lze využít pouze slevové akce a kupóny.");
    } else {
      cons.push("Cashback se standardně schvaluje až po uplynutí lhůty pro vrácení zboží.");
    }

    const basePriority = computeOfferPriority({
      slug,
      partnerCommissionRate: comm.partnerCommissionRate,
      cashbackAllowed,
      promoCode,
      hasPromos: campCoupons.length > 0,
      rating: 4.6,
    });
    const priority = TOP_BRAND_PRIORITIES[slug] ?? basePriority;
    const featured = Boolean(TOP_BRAND_PRIORITIES[slug]);

    const seoTitle = cashbackAllowed && comm.userCashbackLabel
      ? `${displayName} – ${comm.userCashbackLabel} a slevové kódy 2026`
      : `${displayName} – Slevové kódy a ověřené akce 2026`;

    const seoDescription = cashbackAllowed && comm.userCashbackLabel
      ? `Získejte ${comm.userCashbackLabel.toLowerCase()} a ověřené slevové kupóny na ${displayName} přes ZISKLY.cz. Registrace zdarma se vstupním bonusem +50 Kč.`
      : `Aktuální slevové kódy, výprodeje a ověřené akce pro ${displayName} na ZISKLY.cz.`;

    const faqs = [
      {
        question: cashbackAllowed
          ? `Jak vysoký je cashback na ${displayName}?`
          : `Nabízí ${displayName} cashback na ZISKLY.cz?`,
        answer: cashbackAllowed
          ? `Při nákupu přes ZISKLY.cz získáte ${comm.userCashbackLabel?.toLowerCase() || "cashback"} z hodnoty vaší objednávky (50 % z naší partnerské provize ${comm.partnerCommissionRate || ""}).`.replace(/\s+\)/, ")")
          : `E-shop ${displayName} aktuálně cashback neumožňuje, ale přes ZISKLY.cz můžete využívat jeho ověřené akce a slevové kupóny.`,
        order: 1,
      },
      {
        question: `Jak dlouho platí měřicí cookie u ${displayName}?`,
        answer: `Měřicí cookie okno u ${displayName} je ${cookieDays} dní od prokliku ze ZISKLY.cz. Pro jistotu připsání doporučujeme dokončit nákup ihned po prokliku.`,
        order: 2,
      },
      {
        question: `Jak uplatnit slevový kód na ${displayName}?`,
        answer: `Vyberte si platný kupón na této stránce, zkopírujte kód a vložte jej do příslušného pole v nákupním košíku na ${displayName} před odesláním objednávky.`,
        order: 3,
      },
    ];

    const createdOffer = await prisma.offer.create({
      data: {
        slug,
        name: displayName,
        shortDescription,
        description,
        categoryId,
        logo: logoPaths.get(c.id) ?? null,
        bonus,
        bonusDescription,
        promoCode,
        promoCodeNote,
        ctaLabel: `Přejít na ${displayName}`,
        requirements,
        pros,
        cons,
        referralUrl: storeUrl,
        affiliateUrl,
        trackingSlug: slug,
        partnerNetwork: "dognet",
        cashbackAllowed,
        partnerCommissionRate: comm.partnerCommissionRate
          ? `${comm.partnerCommissionRate} (${cookieDays} dní cookie)`
          : `${cookieDays} dní cookie`,
        cashbackSharePct: cashbackAllowed ? 50 : null,
        userCashbackLabel: comm.userCashbackLabel,
        rating: featured ? 4.8 : 4.6,
        priority,
        featured,
        active: true,
        verified: true,
        lastVerifiedAt: new Date(),
        seoTitle,
        seoDescription,
        faq: {
          create: faqs,
        },
      },
      select: { id: true, slug: true },
    });

    importedOffers++;
    importedFaqs += faqs.length;

    // Import aktivních kupónů pro kampaň
    for (let idx = 0; idx < campCoupons.length; idx++) {
      const cp = campCoupons[idx];
      const promoSlug = `dognet-${slug}-${cp.id}`;
      const rawTitle = (cp.description || "").trim();
      const title =
        rawTitle.length > 0
          ? rawTitle.slice(0, 140)
          : cp.code
            ? `Slevový kód ${cp.code} na ${displayName}`
            : `Akční nabídka ${displayName}`;
      const validUntil = cp.valid_to ? new Date(`${cp.valid_to}T23:59:59Z`) : null;
      const validDate =
        validUntil && !Number.isNaN(validUntil.getTime()) ? validUntil : null;

      await prisma.offerPromo.upsert({
        where: { trackingSlug: promoSlug },
        update: {
          title,
          description: cp.detailed_description?.trim() || (rawTitle.length > 140 ? rawTitle : null),
          badge: mapCouponBadge(cp.type, cp.code),
          code: cp.code?.trim() || null,
          validUntil: validDate,
          affiliateUrl: cp.url?.trim() || affiliateUrl,
          active: true,
          order: idx + 1,
        },
        create: {
          offerId: createdOffer.id,
          trackingSlug: promoSlug,
          title,
          description: cp.detailed_description?.trim() || (rawTitle.length > 140 ? rawTitle : null),
          badge: mapCouponBadge(cp.type, cp.code),
          code: cp.code?.trim() || null,
          validUntil: validDate,
          affiliateUrl: cp.url?.trim() || affiliateUrl,
          active: true,
          order: idx + 1,
        },
      });
      importedPromos++;
    }
  }

  console.log(`\n🎉 HOTOVO!`);
  console.log(`   Nových nabídek v DB: ${importedOffers}`);
  console.log(`   Přeskočeno duplicit: ${skipped.length}`);
  console.log(`   Staženo log: ${downloadedLogosCount}`);
  console.log(`   Vytvořeno FAQ: ${importedFaqs}`);
  console.log(`   Importováno platných kupónů: ${importedPromos}`);
}

run()
  .catch((err) => {
    console.error("❌ Chyba při importu Dognet:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
