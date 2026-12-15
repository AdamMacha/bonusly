import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  fetchApprovedAffiliatePortOffers,
  fetchAffiliatePortOfferDetail,
  buildAffiliatePortTrackingUrl,
  parseAffiliatePortTrafficTypes,
  type AffiliatePortGoal,
  type AffiliatePortOfferDetail,
} from "../lib/affiliateport-api";
import { computeOfferPriority } from "../lib/offer-priority";

const prisma = new PrismaClient();
const LOGOS_DIR = path.join(process.cwd(), "public", "logos");

/**
 * Nabídky k přeskočení:
 * - přímí konkurenti (PlnaPenezenka.cz)
 * - cizojazyčné SK/PL/DE klony českých e-shopů nebo čistě zahraniční regionální mutace
 * - interní duplicity v rámci AffiliatePortu s nižší provizí / horšími podmínkami
 */
const SKIP_OFFER_IDS = new Set<number>([
  305, // PlnaPenezenka.cz — přímý konkurent (0 Kč provize)
  1926, // Merkury Market SK (SK)
  1849, // Eschuhe.de (DE klon eObuv.cz)
  1832, // Converse PL (PL)
  1828, // Wearmedicine PL (PL)
  1825, // Wearmedicine SK (SK)
  1510, // Colorway-shop.sk (SK)
  1378, // Roseskingdom.sk (duplicita k 1379 Roseskingdom.cz)
  1132, // Nanoagtive.sk (SK)
  278, // Pneu.sk (SK klon k 226 NejlevnejsiPneu.cz)
  1775, // Adidas.cz (1,4 %) — nahrazeno 1908 Adidas.cz - cashback (4,2 %)
  1847, // Sinsay CZ - coupons (4 %, bez CB) — nahrazeno 1347 Sinsay CZ (8 %, s CB)
]);

/**
 * Kurátorované priority pro velké a vysoce hledané značky z AffiliatePort.eu
 * (stejná škála 500–650 jako Tier 4 TOP značky v lib/offer-priority.ts).
 */
export const AFFILIATEPORT_TOP_BRAND_PRIORITIES: Record<string, number> = {
  samsung: 648,
  adidas: 645,
  lego: 642,
  pandora: 638,
  "teta-drogerie": 632,
  sinsay: 628,
  modivo: 624,
  ccc: 622,
  lacoste: 618,
  "new-balance": 616,
  huawei: 614,
  kiwi: 612,
  hpmarket: 608,
  sportano: 604,
  getyourguide: 602,
  roborock: 598,
  "klenoty-aurum": 596,
  skyshowtime: 594,
  aeg: 592,
  autodoc: 589,
  "victorias-secret": 586,
  stradivarius: 584,
  intimissimi: 582,
  calzedonia: 580,
  tezenis: 578,
  fotoskoda: 576,
  albatrosmedia: 574,
  kanzelsberger: 572,
  palmknihy: 570,
  hodinky: 568,
  sperky: 566,
  parfemy: 564,
  krasa: 562,
  suri: 560,
  "angry-beards": 558,
  trip: 556,
  "qatar-airways": 554,
  eurowings: 552,
  "radisson-hotels": 550,
  "idea-nabytek": 548,
  carvertical: 546,
  comfor: 544,
  kinguin: 542,
  diesel: 540,
  kenwood: 538,
  oneplus: 536,
  nejlevnejsipneu: 534,
  boardstar: 532,
  rouvy: 530,
  gamivo: 528,
  superdry: 526,
  suunto: 524,
  ooni: 522,
  ultrahuman: 520,
  skibi: 518,
  "kola-radotin": 516,
  "lyze-radotin": 514,
  florea: 512,
  fleurop: 510,
};

/**
 * Čisté zobrazované názvy a slugy pro vybrané mezinárodní či jinak pojmenované nabídky.
 */
const DISPLAY_NAME_OVERRIDES: Record<number, { name: string; slug: string; category?: string }> = {
  1726: { name: "Samsung.cz", slug: "samsung", category: "elektro" },
  1908: { name: "Adidas.cz", slug: "adidas", category: "moda-a-doplnky" },
  1736: { name: "LEGO.com", slug: "lego", category: "nakupy-a-volny-cas" },
  1982: { name: "Pandora.cz", slug: "pandora", category: "nakupy-a-volny-cas" },
  704: { name: "Teta drogerie", slug: "teta-drogerie", category: "krasa-a-zdravi" },
  1347: { name: "Sinsay.cz", slug: "sinsay", category: "moda-a-doplnky" },
  890: { name: "Modivo.cz", slug: "modivo", category: "moda-a-doplnky" },
  1887: { name: "CCC.eu", slug: "ccc", category: "moda-a-doplnky" },
  2004: { name: "Lacoste.cz", slug: "lacoste", category: "moda-a-doplnky" },
  1122: { name: "New Balance", slug: "new-balance", category: "moda-a-doplnky" },
  956: { name: "Huawei.cz", slug: "huawei", category: "elektro" },
  1305: { name: "Kiwi.com", slug: "kiwi", category: "nakupy-a-volny-cas" },
  1992: { name: "HPmarket.cz", slug: "hpmarket", category: "elektro" },
  1504: { name: "Sportano.cz", slug: "sportano", category: "nakupy-a-volny-cas" },
  1777: { name: "GetYourGuide", slug: "getyourguide", category: "nakupy-a-volny-cas" },
  1922: { name: "Roborock.cz", slug: "roborock", category: "elektro" },
  451: { name: "Klenoty Aurum", slug: "klenoty-aurum", category: "nakupy-a-volny-cas" },
  1756: { name: "SkyShowtime", slug: "skyshowtime", category: "pojisteni-a-sluzby" },
  1667: { name: "AEG.cz", slug: "aeg", category: "elektro" },
  1613: { name: "AUTODOC.cz", slug: "autodoc", category: "dum-a-zahrada" },
  1621: { name: "Automobilovedily24.cz", slug: "automobilovedily24", category: "dum-a-zahrada" },
  1718: { name: "Victoria's Secret", slug: "victorias-secret", category: "moda-a-doplnky" },
  1872: { name: "Stradivarius.cz", slug: "stradivarius", category: "moda-a-doplnky" },
  1279: { name: "Intimissimi.cz", slug: "intimissimi", category: "moda-a-doplnky" },
  1274: { name: "Calzedonia.cz", slug: "calzedonia", category: "moda-a-doplnky" },
  1278: { name: "Tezenis.cz", slug: "tezenis", category: "moda-a-doplnky" },
  234: { name: "FotoŠkoda.cz", slug: "fotoskoda", category: "elektro" },
  1763: { name: "Albatrosmedia.cz", slug: "albatrosmedia", category: "zvirata-a-darky" },
  767: { name: "Kanzelsberger.cz", slug: "kanzelsberger", category: "zvirata-a-darky" },
  1745: { name: "Palmknihy.cz", slug: "palmknihy", category: "zvirata-a-darky" },
  782: { name: "Hodinky.cz", slug: "hodinky", category: "nakupy-a-volny-cas" },
  780: { name: "Šperky.cz", slug: "sperky", category: "nakupy-a-volny-cas" },
  779: { name: "Parfémy.cz", slug: "parfemy", category: "krasa-a-zdravi" },
  778: { name: "Krása.cz", slug: "krasa", category: "krasa-a-zdravi" },
  1793: { name: "Suri.cz", slug: "suri", category: "pojisteni-a-sluzby" },
  2011: { name: "Angry Beards", slug: "angry-beards", category: "krasa-a-zdravi" },
  1734: { name: "Trip.com", slug: "trip", category: "nakupy-a-volny-cas" },
  1813: { name: "Qatar Airways", slug: "qatar-airways", category: "nakupy-a-volny-cas" },
  1838: { name: "Eurowings", slug: "eurowings", category: "nakupy-a-volny-cas" },
  1984: { name: "Radisson Hotels", slug: "radisson-hotels", category: "nakupy-a-volny-cas" },
  346: { name: "IDEA-nábytek.cz", slug: "idea-nabytek", category: "dum-a-zahrada" },
  1827: { name: "carVertical", slug: "carvertical", category: "dum-a-zahrada" },
  1767: { name: "Comfor.cz", slug: "comfor", category: "elektro" },
  1464: { name: "Kinguin", slug: "kinguin", category: "elektro" },
  1973: { name: "GAMIVO", slug: "gamivo", category: "elektro" },
  1740: { name: "Diesel", slug: "diesel", category: "moda-a-doplnky" },
  1747: { name: "Superdry", slug: "superdry", category: "moda-a-doplnky" },
  1152: { name: "Kenwood.cz", slug: "kenwood", category: "elektro" },
  1948: { name: "OnePlus", slug: "oneplus", category: "elektro" },
  226: { name: "NejlevnějšíPneu.cz", slug: "nejlevnejsipneu", category: "dum-a-zahrada" },
  465: { name: "NejvýhodnějšíPneu.cz", slug: "nejvyhodnejsipneu", category: "dum-a-zahrada" },
  324: { name: "BoardStar.cz", slug: "boardstar", category: "nakupy-a-volny-cas" },
  1998: { name: "ROUVY", slug: "rouvy", category: "nakupy-a-volny-cas" },
  1490: { name: "Suunto", slug: "suunto", category: "nakupy-a-volny-cas" },
  2019: { name: "Ooni", slug: "ooni", category: "dum-a-zahrada" },
  1978: { name: "Ultrahuman", slug: "ultrahuman", category: "krasa-a-zdravi" },
  2021: { name: "VONROC.cz", slug: "vonroc", category: "dum-a-zahrada" },
  1972: { name: "Puccini.cz", slug: "puccini", category: "moda-a-doplnky" },
  1693: { name: "Expondo.cz", slug: "expondo", category: "dum-a-zahrada" },
  1798: { name: "Parfumdreams.cz", slug: "parfumdreams", category: "krasa-a-zdravi" },
  1427: { name: "FC-Moto", slug: "fc-moto", category: "dum-a-zahrada" },
  399: { name: "Poptávej.cz", slug: "poptavej", category: "pojisteni-a-sluzby" },
  1990: { name: "Hauzi.cz", slug: "hauzi", category: "nakupy-a-volny-cas" },
  1917: { name: "Trotec", slug: "trotec", category: "dum-a-zahrada" },
  1940: { name: "Pelago", slug: "pelago", category: "nakupy-a-volny-cas" },
  1941: { name: "Ticombo", slug: "ticombo", category: "nakupy-a-volny-cas" },
  1995: { name: "Ekster", slug: "ekster", category: "moda-a-doplnky" },
  1997: { name: "SikSilk", slug: "siksilk", category: "moda-a-doplnky" },
  1916: { name: "Noble Panacea", slug: "noble-panacea", category: "krasa-a-zdravi" },
  1949: { name: "Lapert.cz", slug: "lapert", category: "moda-a-doplnky" },
  1048: { name: "NanoShop.cz", slug: "nanoshop", category: "moda-a-doplnky" },
  1937: { name: "Stylevana", slug: "stylevana", category: "krasa-a-zdravi" },
  1983: { name: "F-Secure", slug: "f-secure", category: "elektro" },
  1951: { name: "AppSumo", slug: "appsumo", category: "elektro" },
  1927: { name: "MyHeritage DNA", slug: "myheritage", category: "zvirata-a-darky" },
  1930: { name: "Saily eSIM", slug: "saily", category: "pojisteni-a-sluzby" },
  2018: { name: "Nomad eSIM", slug: "nomad-esim", category: "pojisteni-a-sluzby" },
  1961: { name: "ByteSIM", slug: "bytesim", category: "pojisteni-a-sluzby" },
  1875: { name: "eSIMania", slug: "esimania", category: "pojisteni-a-sluzby" },
  1969: { name: "TravelSIM Asia", slug: "travelsim-asia", category: "pojisteni-a-sluzby" },
  1084: { name: "DOMO-ELEKTRO.cz", slug: "domo-elektro", category: "elektro" },
  1149: { name: "Battery-Import.cz", slug: "battery-import", category: "elektro" },
  953: { name: "Senetic.cz", slug: "senetic", category: "elektro" },
  1220: { name: "Geekbuying", slug: "geekbuying", category: "elektro" },
  1364: { name: "Nubia", slug: "nubia", category: "elektro" },
  1912: { name: "Govee", slug: "govee", category: "elektro" },
  1971: { name: "HOVERAir", slug: "hoverair", category: "elektro" },
  1934: { name: "Ottocast", slug: "ottocast", category: "elektro" },
  1716: { name: "Bezkarbonu.cz", slug: "bezkarbonu", category: "dum-a-zahrada" },
  1030: { name: "FILSONstore.cz", slug: "filsonstore", category: "dum-a-zahrada" },
  1439: { name: "TotalBrokers.cz", slug: "totalbrokers", category: "finance" },
  1831: { name: "ZlatoProRadost.cz", slug: "zlatoproradost", category: "nakupy-a-volny-cas" },
  988: { name: "Svojtka.cz", slug: "svojtka", category: "zvirata-a-darky" },
  986: { name: "Lonelyplanet.cz", slug: "lonelyplanet", category: "zvirata-a-darky" },
  701: { name: "SmartPress.cz", slug: "smartpress", category: "zvirata-a-darky" },
  1408: { name: "Nobé.cz", slug: "nobe", category: "zvirata-a-darky" },
  805: { name: "PIXIE CREW", slug: "pixie-crew", category: "nakupy-a-volny-cas" },
  1923: { name: "British Council", slug: "british-council", category: "zvirata-a-darky" },
};

/**
 * Kurátorované české SEO popisy pro klíčové a mezinárodní značky (aby na webu
 * nikdy nebyl strojový nebo anglický popis a SEO mělo maximální relevanci pro ČR).
 */
const BRAND_CZ_INTRO: Record<string, { intro: string; extra?: string }> = {
  samsung: {
    intro:
      "Oficiální český e-shop Samsung.cz nabízí smartphony Galaxy, tablety, chytré hodinky, QLED a OLED televizory, monitory i špičkové domácí spotřebiče s plnou zárukou a oficiální podporou.",
    extra:
      "Při nákupu přímo na Samsung.cz můžete využívat oficiální výkupní bonusy, dopravu zdarma i časově omezené akce na nejnovější modely Galaxy S, Z Fold/Flip a spotřebiče Bespoke.",
  },
  adidas: {
    intro:
      "Oficiální e-shop Adidas.cz přináší kompletní kolekce sportovní a volnočasové obuvi, funkčního oblečení i kultovních tenisek Originals pro muže, ženy i děti.",
    extra:
      "Najdete zde limitované edice, běžeckou a fotbalovou výbavu i sezónní výprodeje přímo od výrobce s rychlým doručením po celé ČR.",
  },
  lego: {
    intro:
      "Oficiální obchod LEGO.com nabízí kompletní katalog stavebnic LEGO pro děti i dospělé sběratele — včetně exkluzivních setů LEGO Technic, Star Wars, Icons, Botanical a Harry Potter, které jinde nekoupíte.",
    extra:
      "Součástí nákupů přímo u LEGO bývají dárky k objednávce (GWP), exkluzivní novinky v předprodeji a doprava zdarma nad stanovenou částku.",
  },
  pandora: {
    intro:
      "Oficiální e-shop Pandora.cz je symbolem ikonických stříbrných a pozlacených náramků, přívěsků, prstenů, náušnic a náhrdelníků z ručně dokončovaných šperků.",
    extra:
      "Ideální místo pro výběr osobního dárku s certifikátem pravosti, dárkovým balením a pravidelnými sezónními kolekcemi.",
  },
  "teta-drogerie": {
    intro:
      "Teta drogerie e-shop přináší tisíce produktů z kategorie drogerie, kosmetiky, péče o domácnost, dětské výživy i zdravých potravin za výhodné ceny s doručením domů nebo na stovky prodejen Teta po celé ČR.",
    extra:
      "Pravidelné letákové akce, výhodná balení a široký výběr známých značek i vlastních privátních řad usnadňují každodenní úsporu.",
  },
  sinsay: {
    intro:
      "Oblíbený módní e-shop Sinsay.cz nabízí dostupné trendy oblečení a obuv pro ženy, muže i děti, doplněné o stylové bytové doplňky, dekorace a kosmetiku.",
    extra:
      "Díky nízkým cenám, častým novinkám a možnosti vyzvednutí na prodejnách po celé ČR patří Sinsay mezi nejvyhledávanější módní obchody.",
  },
  modivo: {
    intro:
      "MODIVO.cz je prémiový multibrandový e-shop s více než 500 světovými módními značkami (Tommy Hilfiger, Calvin Klein, Guess, Ralph Lauren, Nike, Pinko a další) pro celou rodinu.",
    extra:
      "Nabízí rychlé doručení, prodlouženou lhůtu na vrácení zboží a pravidelné sezónní výprodeje se slevami až desítky procent.",
  },
  ccc: {
    intro:
      "CCC.eu je jeden z největších prodejců obuvi, kabelek a módních doplňků ve střední Evropě se značkami Lasocki, Gino Rossi, Sprandi, Beverly Hills Polo Club, Reebok nebo Puma.",
    extra:
      "Objednávky si můžete nechat doručit domů i zdarma na nejbližší prodejnu CCC po celé České republice.",
  },
  lacoste: {
    intro:
      "Oficiální e-shop Lacoste.cz nabízí ikonická polo trička s krokodýlem, prémiové volnočasové oblečení, tenisky, koženou galanterii i parfémy francouzské značky Lacoste.",
  },
  "new-balance": {
    intro:
      "Oficiální český e-shop New Balance přináší legendární lifestylové tenisky (řady 530, 574, 9060, 990) i špičkovou běžeckou obuv a sportovní oblečení přímo od značky.",
  },
  huawei: {
    intro:
      "Oficiální e-shop Huawei.cz nabízí chytré hodinky Huawei Watch GT/Fit, bezdrátová sluchátka FreeBuds, tablety MatePad, notebooky MateBook i síťové prvky přímo od výrobce.",
  },
  kiwi: {
    intro:
      "Kiwi.com je český vyhledávač levných letenek po celém světě, který dokáže kombinovat lety více než 800 aerolinií včetně nízkonákladových dopravců do jediné rezervace.",
  },
  hpmarket: {
    intro:
      "HPmarket.cz je největší specializovaný český e-shop s notebooky, počítači, monitory, tiskárnami a originálním příslušenstvím značky HP pro domácnosti i firmy.",
  },
  sportano: {
    intro:
      "Sportano.cz je velký multibrandový sportovní e-shop s výběrem přes 700 světových značek pro běh, cyklistiku, fitness, lyžování, turistiku i týmové sporty.",
  },
  getyourguide: {
    intro:
      "GetYourGuide je přední světová platforma pro online rezervaci vstupenek bez front, komentovaných prohlídek, výletů a zážitků ve více než 150 zemích světa.",
  },
  roborock: {
    intro:
      "Oficiální e-shop Roborock.cz nabízí špičkové robotické vysavače s mopováním, samočisticími stanicemi i tyčové vysavače značky Roborock s českou zárukou a servisem.",
  },
  "klenoty-aurum": {
    intro:
      "Klenoty Aurum je největší česká síť klenotnictví s bohatou nabídkou zlatých, diamantových a stříbrných šperků, zásnubních prstenů i značkových hodinek.",
  },
  skyshowtime: {
    intro:
      "Streamovací platforma SkyShowtime přináší filmové novinky ze studií Universal, Paramount, DreamWorks a Showtime i exkluzivní seriály s českým dabingem a titulky.",
  },
  aeg: {
    intro:
      "Oficiální e-shop AEG.cz nabízí prémiové domácí spotřebiče — pračky, sušičky, myčky, vestavné trouby, indukční desky, vysavače i originální příslušenství přímo od výrobce.",
  },
  autodoc: {
    intro:
      "AUTODOC.cz je největší evropský e-shop s náhradními autodíly, motorovými oleji, filtry, brzdami a autodoplňky pro téměř všechny značky osobních i užitkových vozů.",
  },
  "victorias-secret": {
    intro:
      "Oficiální e-shop Victoria's Secret nabízí ikonické spodní prádlo, pyžama, parfémy, tělové mlhy a módní doplňky s doručením do České republiky.",
  },
  stradivarius: {
    intro:
      "Stradivarius.cz (skupina Inditex) přináší moderní dámskou módu, džíny, kabáty, boty a stylové doplňky za dostupné ceny s doručením po celé ČR.",
  },
  intimissimi: {
    intro:
      "Italská značka Intimissimi.cz vyniká kvalitním dámským i pánským spodním prádlem, hedvábnými kousky, domácím oblečením a nadčasovou elegancí.",
  },
  calzedonia: {
    intro:
      "Calzedonia.cz je italský specialista na punčochové zboží, legíny, ponožky a trendy plavky pro ženy, muže i děti.",
  },
  tezenis: {
    intro:
      "Tezenis.cz nabízí mladistvé a pohodlné spodní prádlo, pyžama, domácí oblečení a plavky v dostupných cenách s častými akcemi.",
  },
  fotoskoda: {
    intro:
      "FotoŠkoda.cz je nejznámější český specialista na fotoaparáty, objektivy, drony, studiovou techniku, fotolaboratoř i bazar ověřené fototechniky.",
  },
  albatrosmedia: {
    intro:
      "Albatrosmedia.cz je oficiální e-shop největšího českého nakladatelského domu — nabízí tisíce knih pro děti i dospělé, bestsellery, audioknihy i e-knihy za výhodné ceny.",
  },
  kanzelsberger: {
    intro:
      "Kanzelsberger.cz je tradiční české knihkupectví s bohatou nabídkou beletrie, naučné literatury, dětských knih, učebnic i společenských her a osobním odběrem na prodejnách.",
  },
  palmknihy: {
    intro:
      "Palmknihy.cz je největší český e-shop s e-knihami a audioknihami k okamžitému stažení i klasickými tištěnými knihami všech žánrů.",
  },
  hodinky: {
    intro:
      "Hodinky.cz je jeden z největších českých e-shopů s náramkovými i chytrými hodinkami světových značek (Garmin, Casio, Seiko, Tissot, Festina, Michael Kors a další).",
  },
  sperky: {
    intro:
      "Šperky.cz nabízí široký výběr zlatých, stříbrných, ocelových i diamantových šperků od ověřených světových i českých značek s rychlým doručením.",
  },
  parfemy: {
    intro:
      "Parfémy.cz přináší originální dámské, pánské i niche parfémy, dárkové sady a kosmetiku od stovek světových značek za výhodné internetové ceny.",
  },
  krasa: {
    intro:
      "Krása.cz je specializovaný český e-shop s pleťovou, vlasovou i dekorativní kosmetikou, dermokosmetikou a dárkovými sadami skladem.",
  },
  suri: {
    intro:
      "Suri.cz je přehledný český online srovnávač povinného ručení, havarijního pojištění a cestovního pojištění s možností okamžitého sjednání za nejvýhodnější cenu.",
  },
  "angry-beards": {
    intro:
      "Česká kultovní značka Angry Beards přináší poctivou pánskou kosmetiku na vousy, vlasy i tělo, sportovní péči a originální dárkové sady.",
  },
  trip: {
    intro:
      "Trip.com je globální cestovní portál pro rezervaci letenek, hotelů, vlakových jízdenek a pronájmu aut po celém světě s přehledným srovnáním cen.",
  },
  "qatar-airways": {
    intro:
      "Qatar Airways patří mezi nejlépe hodnocené letecké společnosti světa — nabízí lety z Prahy i Evropy do Asie, Austrálie, Afriky a na Blízký východ.",
  },
  eurowings: {
    intro:
      "Letecká společnost Eurowings (skupina Lufthansa) provozuje přímé nízkonákladové lety z Prahy do desítek evropských měst i dovolenkových destinací.",
  },
  "radisson-hotels": {
    intro:
      "Mezinárodní hotelová síť Radisson Hotels nabízí stylové ubytování (Radisson Blu, Park Inn, Radisson Collection) v Praze, po celé Evropě i ve světě.",
  },
  "idea-nabytek": {
    intro:
      "IDEA-nábytek.cz je oblíbený český e-shop s cenově dostupným nábytkem z masivu i lamina do ložnice, obývacího pokoje, pracovny a předsíně.",
  },
  carvertical: {
    intro:
      "carVertical je nejpoužívanější služba pro online prověření historie ojetého vozidla podle VIN kódu — odhalí stočené kilometry, nehody i záznamy o krádeži.",
  },
  comfor: {
    intro:
      "Comfor.cz je zavedený český e-shop s výpočetní technikou, notebooky, mobilními telefony, televizory a příslušenstvím s výdejními místy po celé ČR.",
  },
  kinguin: {
    intro:
      "Kinguin je celosvětové digitální tržiště s výhodnými herními klíči pro PC (Steam, Epic, EA), konzole i softwarovými licencemi Windows a Office k okamžitému doručení.",
  },
  gamivo: {
    intro:
      "GAMIVO je populární digitální tržiště s levnými herními klíči, předplatnými Xbox/PlayStation, dárkovými kartami a softwarem za zlomek běžné ceny.",
  },
  diesel: {
    intro:
      "Oficiální obchod Diesel přináší ikonický prémiový denim, módní oblečení, tenisky, hodinky a výrazné doplňky italské značky Diesel.",
  },
  superdry: {
    intro:
      "Oficiální e-shop Superdry kombinuje britský streetový styl s japonskou grafikou v kolekcích bund, mikin, triček a sportovního oblečení.",
  },
  kenwood: {
    intro:
      "Oficiální e-shop Kenwood.cz nabízí špičkové kuchyňské roboty (Chef, Titanium, Cooking Chef), mixéry a malé kuchyňské spotřebiče s plnou zárukou výrobce.",
  },
  oneplus: {
    intro:
      "Oficiální obchod OnePlus nabízí výkonné chytré telefony, sluchátka OnePlus Buds, tablety i chytré hodinky s rychlým nabíjením SuperVOOC.",
  },
  nejlevnejsipneu: {
    intro:
      "NejlevnějšíPneu.cz je jeden z největších českých e-shopů s letními, zimními i celoročními pneumatikami a alu koly pro osobní, SUV i dodávkové vozy.",
  },
  boardstar: {
    intro:
      "BoardStar.cz je zavedený český e-shop se streetwear módou, snowboardovým a skate vybavením, teniskami a batohy od předních značek (Vans, Burton, Dakine, Carhartt).",
  },
  rouvy: {
    intro:
      "Česká celosvětově úspěšná indoor cyklistická aplikace ROUVY umožňuje trénovat na tisících reálných tras po celém světě z pohodlí domova na chytrém trenažéru.",
  },
  suunto: {
    intro:
      "Finská značka Suunto vyrábí špičkové sportovní GPS hodinky, potápěčské počítače a outdoorovou elektroniku pro náročné sportovce a dobrodruhy.",
  },
  ooni: {
    intro:
      "Ooni je světový lídr v přenosných venkovních pecích na pravou neapolskou pizzu za 60 sekund — v nabídce najdete plynové, elektrické i peletové pece a příslušenství.",
  },
  ultrahuman: {
    intro:
      "Ultrahuman vyrábí chytrý prsten Ultrahuman Ring AIR pro detailní sledování spánku, regenerace, tepu a pohybu bez povinného měsíčního předplatného.",
  },
  "f-secure": {
    intro:
      "F-Secure je přední evropská bezpečnostní společnost nabízející špičkový antivirus, VPN, správce hesel a ochranu identity pro počítače i mobilní telefony.",
  },
  appsumo: {
    intro:
      "AppSumo je největší světové tržiště s doživotními (lifetime) licencemi na SaaS nástroje, AI aplikace a software pro podnikatele, marketéry a vývojáře.",
  },
  saily: {
    intro:
      "Saily eSIM od tvůrců NordVPN poskytuje okamžitá a cenově dostupná mobilní data ve více než 160 zemích světa bez nutnosti fyzické SIM karty.",
  },
  "nomad-esim": {
    intro:
      "Nomad eSIM nabízí flexibilní datové eSIM balíčky pro cestovatele do více než 170 zemí a regionů s rychlou aktivací v mobilní aplikaci.",
  },
  myheritage: {
    intro:
      "MyHeritage DNA nabízí domácí DNA testy pro odhalení etnického původu, rodokmenu a nalezení příbuzných po celém světě.",
  },
  "british-council": {
    intro:
      "British Council poskytuje mezinárodně uznávané jazykové kurzy angličtiny online pro dospělé i děti a přípravu na certifikáty IELTS.",
  },
};

function cleanDisplayName(id: number, rawName: string): string {
  if (DISPLAY_NAME_OVERRIDES[id]) return DISPLAY_NAME_OVERRIDES[id].name;

  let name = rawName
    .replace(/\s*-\s*(cashback|coupons|content websites|ostatní publisheři)\b/gi, "")
    .replace(/\s*\((EU|CZ|SK|CEE|Global|UK & EMEA|Eastern Europe)\)\s*/gi, " ")
    .replace(/\s+(CZ|EU|CEE|Global|UK & EMEA)\s*$/i, "")
    .replace(/\s*-\s*Eastern Europe$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (name.length > 0 && name[0] === name[0].toLowerCase() && !name.startsWith("eSIM") && !name.startsWith("i-")) {
    name = name[0].toUpperCase() + name.slice(1);
  }
  return name;
}

function makeSlug(id: number, displayName: string): string {
  if (DISPLAY_NAME_OVERRIDES[id]) return DISPLAY_NAME_OVERRIDES[id].slug;

  return displayName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\.(cz|sk|com|eu|net|org|shop|store|ai|io|fit|top)$/i, "")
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
    .replace(/\b(cz|sk|eu|com|net|org|shop|store|global|cee|pl|hu|ro)\b/g, "")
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

function mapCategorySlug(o: AffiliatePortOfferDetail): string {
  if (DISPLAY_NAME_OVERRIDES[o.id]?.category) {
    return DISPLAY_NAME_OVERRIDES[o.id].category!;
  }

  const cats = (o.categories || []).map((c) => c.title.toLowerCase());
  const joined = cats.join(" | ");
  const titleLower = o.title.toLowerCase();

  // Specifické klíčové dotazy dle názvu
  if (/(pneu|auto|moto|car|filson|karbon|stře|nábytek|nabytek|koupeln|interier|krb|vzdusin|povlec|svic|candle|garden|home|living|hospodyn|bezdoteku|massivo|garlo|alapointe)/i.test(titleLower)) {
    return "dum-a-zahrada";
  }
  if (/(elektro|samsung|huawei|hp|comfor|battery|senetic|domo|kenwood|aeg|oneplus|nubia|geekbuying|govee|hover|ottocast|kinguin|gamivo|f-secure|appsumo)/i.test(titleLower)) {
    return "elektro";
  }
  if (/(parfem|krasa|beauty|drogerie|teta|keto|nutra|superpotrav|kafista|apetitos|alfred|zgastro|zdravi|glorystyles)/i.test(titleLower)) {
    return "krasa-a-zdravi";
  }
  if (/(knih|albatros|kanzelsberger|svojtka|lonelyplanet|smartpress|zoo|krmeni|pet|florea|fleurop|flora|razit|copy-color|stamp)/i.test(titleLower)) {
    return "zvirata-a-darky";
  }
  if (/(esim|sim|showtime|poptav|suri)/i.test(titleLower)) {
    return "pojisteni-a-sluzby";
  }

  if (joined.includes("finance")) return "finance";
  if (joined.includes("health & beauty") || joined.includes("food & drink")) {
    return "krasa-a-zdravi";
  }
  if (joined.includes("fashion")) {
    return "moda-a-doplnky";
  }
  if (joined.includes("electronics") || joined.includes("gaming")) {
    return "elektro";
  }
  if (joined.includes("home & garden") || joined.includes("auto-moto")) {
    return "dum-a-zahrada";
  }
  if (
    joined.includes("sport") ||
    joined.includes("kids & toys") ||
    joined.includes("travel") ||
    joined.includes("accommodations") ||
    joined.includes("entertainment")
  ) {
    return "nakupy-a-volny-cas";
  }
  if (joined.includes("pets") || joined.includes("books") || joined.includes("education") || joined.includes("services")) {
    return "zvirata-a-darky";
  }
  return "zvirata-a-darky";
}

function getCategoryCzechLabel(categorySlug: string): string {
  const map: Record<string, string> = {
    finance: "finance a služby",
    "pojisteni-a-sluzby": "pojištění, služby, eSIM a streaming",
    "krasa-a-zdravi": "zdraví, krásu, kosmetiku a potraviny",
    "moda-a-doplnky": "módu, obuv a doplňky",
    elektro: "elektroniku, software a domácí spotřebiče",
    "dum-a-zahrada": "dům, byt, zahradu a auto-moto",
    "nakupy-a-volny-cas": "sport, šperky, cestování a volný čas",
    "zvirata-a-darky": "knihy, dárky, květiny a chovatelství",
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
  hasNonZeroPayout: boolean;
}

/**
 * Z reálných cílů (`goals[].payout_for_affiliate`) vypočítá přesnou provizi partnera
 * a 50% cashback pro uživatele (pouze pokud `cashbackAllowed === true`).
 */
function parseGoalsCommission(
  goals: AffiliatePortGoal[] | undefined,
  currency: string | undefined,
  cashbackAllowed: boolean
): ParsedCommission {
  const list = goals || [];
  const pctValues: number[] = [];
  const czkValues: number[] = [];
  const eurValues: number[] = [];
  const usdValues: number[] = [];
  const gbpValues: number[] = [];

  for (const g of list) {
    const raw = (g.payout_for_affiliate || String(g.payout || "")).trim();
    if (!raw) continue;

    // Procenta (včetně rozsahů typu "0.7% - 4.2%" nebo "8-16%")
    const pcts = [...raw.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map((m) =>
      parseFloat(m[1].replace(",", "."))
    );
    if (pcts.length > 0) {
      for (const v of pcts) {
        if (v > 0) pctValues.push(v);
      }
      continue;
    }
    // Rozsah typu "1.4 - 13.3" u CPS goalu
    if (g.goal_type_name === "CPS" || g.goalType?.type === "percent") {
      const nums = [...raw.matchAll(/(\d+(?:[.,]\d+)?)/g)].map((m) =>
        parseFloat(m[1].replace(",", "."))
      );
      for (const v of nums) {
        if (v > 0 && v <= 100) pctValues.push(v);
      }
      continue;
    }

    // Fixní částky podle měny
    const fixedMatch = raw.match(/(\d+(?:[.,]\d+)?)/);
    if (fixedMatch) {
      const val = parseFloat(fixedMatch[1].replace(",", "."));
      if (val > 0) {
        if (/kč|czk/i.test(raw) || (currency === "CZK" && !/[€$£]/.test(raw))) {
          czkValues.push(val);
        } else if (/€|eur/i.test(raw) || currency === "EUR") {
          eurValues.push(val);
        } else if (/\$|usd/i.test(raw) || currency === "USD") {
          usdValues.push(val);
        } else if (/£|gbp/i.test(raw) || currency === "GBP") {
          gbpValues.push(val);
        } else {
          czkValues.push(val);
        }
      }
    }
  }

  if (pctValues.length > 0) {
    const minPct = Math.min(...pctValues);
    const maxPct = Math.max(...pctValues);
    const isRange = list.length > 1 || minPct !== maxPct || list.some((g) => /-|až|up to/i.test(g.payout_for_affiliate || ""));
    const halfMax = Math.round((maxPct / 2) * 100) / 100;
    const partnerRate =
      minPct !== maxPct
        ? `${formatNumberCz(minPct)}–${formatNumberCz(maxPct)} %`
        : isRange
          ? `až ${formatNumberCz(maxPct)} %`
          : `${formatNumberCz(maxPct)} %`;

    if (!cashbackAllowed) {
      return {
        partnerCommissionRate: partnerRate,
        userCashbackLabel: null,
        cashbackBonusText: null,
        hasNonZeroPayout: true,
      };
    }

    const label = isRange
      ? `Cashback až ${formatNumberCz(halfMax)} %`
      : `Cashback ${formatNumberCz(halfMax)} %`;
    return {
      partnerCommissionRate: partnerRate,
      userCashbackLabel: label,
      cashbackBonusText: `${label} z nákupu`,
      hasNonZeroPayout: true,
    };
  }

  if (czkValues.length > 0) {
    const minV = Math.min(...czkValues);
    const maxV = Math.max(...czkValues);
    const halfMax = Math.round(maxV / 2);
    const isRange = minV !== maxV;
    const partnerRate = isRange
      ? `${Math.round(minV)}–${Math.round(maxV)} Kč`
      : `${Math.round(maxV)} Kč`;
    if (!cashbackAllowed) {
      return {
        partnerCommissionRate: partnerRate,
        userCashbackLabel: null,
        cashbackBonusText: null,
        hasNonZeroPayout: true,
      };
    }
    const label = isRange ? `Cashback až ${halfMax} Kč` : `Cashback ${halfMax} Kč`;
    return {
      partnerCommissionRate: partnerRate,
      userCashbackLabel: label,
      cashbackBonusText: `${label} za objednávku`,
      hasNonZeroPayout: true,
    };
  }

  if (eurValues.length > 0) {
    const minV = Math.min(...eurValues);
    const maxV = Math.max(...eurValues);
    const halfCzk = Math.round(((maxV * 25) / 2) / 5) * 5 || Math.round((maxV * 25) / 2);
    const isRange = minV !== maxV;
    const partnerRate = isRange
      ? `${formatNumberCz(minV)}–${formatNumberCz(maxV)} €`
      : `${formatNumberCz(maxV)} €`;
    if (!cashbackAllowed) {
      return {
        partnerCommissionRate: partnerRate,
        userCashbackLabel: null,
        cashbackBonusText: null,
        hasNonZeroPayout: true,
      };
    }
    const label = isRange ? `Cashback až ${halfCzk} Kč` : `Cashback ${halfCzk} Kč`;
    return {
      partnerCommissionRate: partnerRate,
      userCashbackLabel: label,
      cashbackBonusText: `${label} za objednávku`,
      hasNonZeroPayout: true,
    };
  }

  if (usdValues.length > 0 || gbpValues.length > 0) {
    const vals = usdValues.length > 0 ? usdValues : gbpValues;
    const symbol = usdValues.length > 0 ? "$" : "£";
    const rate = usdValues.length > 0 ? 23.5 : 29.5;
    const maxV = Math.max(...vals);
    const minV = Math.min(...vals);
    const halfCzk = Math.round(((maxV * rate) / 2) / 5) * 5 || Math.round((maxV * rate) / 2);
    const isRange = minV !== maxV;
    const partnerRate = isRange
      ? `${formatNumberCz(minV)}–${formatNumberCz(maxV)} ${symbol}`
      : `${formatNumberCz(maxV)} ${symbol}`;
    if (!cashbackAllowed) {
      return {
        partnerCommissionRate: partnerRate,
        userCashbackLabel: null,
        cashbackBonusText: null,
        hasNonZeroPayout: true,
      };
    }
    const label = isRange ? `Cashback až ${halfCzk} Kč` : `Cashback ${halfCzk} Kč`;
    return {
      partnerCommissionRate: partnerRate,
      userCashbackLabel: label,
      cashbackBonusText: `${label} za objednávku`,
      hasNonZeroPayout: true,
    };
  }

  return {
    partnerCommissionRate: null,
    userCashbackLabel: null,
    cashbackBonusText: null,
    hasNonZeroPayout: false,
  };
}

function extractCookieDays(html?: string | null): number {
  if (!html) return 30;
  const plain = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
  const m = plain.match(/cookie[s]?\s*(?:délka|platnost|lifetime|duration|window|je|:)?\s*(\d{1,3})\s*(?:dn[iíů]|days?|d\b)/i)
    || plain.match(/(\d{1,3})\s*(?:dn[iíů]|days?)\s*(?:platnost\s*)?cookie/i);
  if (m?.[1]) {
    const days = parseInt(m[1], 10);
    if (days >= 1 && days <= 365) return days;
  }
  return 30;
}

function isLikelyCzech(text: string): boolean {
  return /[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/.test(text);
}

function stripHtmlToCleanCzechParagraphs(html?: string | null): string[] {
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
    .replace(/[ \t]+/g, " ");

  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => {
      if (l.length < 35) return false;
      if (!isLikelyCzech(l)) return false;
      // Odfiltrujeme interní affiliate pokyny, provize, deeplinky a podmínky pro publishery
      if (
        /\b(ppc|publisher|publishery|publisherovi|cashback|kupónov|kuponov|voucher|xml feed|bannery|proviz[eí]|commission|cookie|tracking|brand bidding|adwords|sklik|sem\b|css\b|mailing|affil|deep\s?link|sub_id|affiliateport|vydělávat na propagaci|doplňte vaše id|generování|schvalování|konverz)\b/i.test(
          l
        )
      ) {
        return false;
      }
      if (/https?:\/\/tracking\./i.test(l)) return false;
      return true;
    });

  return lines.slice(0, 3);
}

async function downloadLogo(logoUrl: string | null | undefined, slug: string): Promise<string | null> {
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
  console.log("🚀 Připojuji se k AffiliatePort.eu (Scaleo API v2)...");
  const approvedSummaries = await fetchApprovedAffiliatePortOffers();
  console.log(`📊 Staženo ${approvedSummaries.length} schválených nabídek z AffiliatePort.eu.`);

  // Načteme existující nabídky a kategorie z PostgreSQL
  const [existingOffers, categories] = await Promise.all([
    prisma.offer.findMany({
      select: { id: true, name: true, slug: true, trackingSlug: true, referralUrl: true, affiliateUrl: true },
    }),
    prisma.category.findMany({ select: { id: true, slug: true } }),
  ]);

  const categoryIdBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const existingSlugs = new Set(existingOffers.map((o) => o.slug.toLowerCase()));
  const existingTrackingSlugs = new Set(existingOffers.map((o) => o.trackingSlug.toLowerCase()));
  const existingBaseNames = new Set(existingOffers.map((o) => cleanBaseForDupe(o.name)));
  const existingBaseSlugs = new Set(existingOffers.map((o) => cleanBaseForDupe(o.slug)));
  const existingAffiliateUrls = new Set(
    existingOffers.map((o) => o.affiliateUrl || "").filter(Boolean)
  );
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
          !h.includes("dognet") &&
          !h.includes("affiliateport")
      )
  );

  // Předběžné odfiltrování přeskočených a zjevných duplicit před stahováním detailů
  const candidates = approvedSummaries.filter((o) => {
    if (SKIP_OFFER_IDS.has(o.id)) return false;
    const base = cleanBaseForDupe(o.title);
    const trackingUrl = buildAffiliatePortTrackingUrl(o.id);
    if (existingAffiliateUrls.has(trackingUrl)) return false;
    if (base && (existingBaseNames.has(base) || existingBaseSlugs.has(base))) return false;
    return true;
  });

  console.log(`🔎 Stahuji detailní data (links, goals, tracking_link) pro ${candidates.length} kandidátů...`);
  const details: AffiliatePortOfferDetail[] = [];
  for (let i = 0; i < candidates.length; i += 10) {
    const batch = candidates.slice(i, i + 10);
    const batchRes = await Promise.all(
      batch.map(async (c) => {
        try {
          return await fetchAffiliatePortOfferDetail(c.id);
        } catch (err) {
          console.warn(`⚠️ Detail chybný pro ${c.id} (${c.title}):`, err);
          return null;
        }
      })
    );
    for (const d of batchRes) {
      if (d) details.push(d);
    }
  }

  // Finální deduplikace podle reálné cílové domény a nulové provize
  const toImport: Array<{
    offer: AffiliatePortOfferDetail;
    displayName: string;
    slug: string;
    storeUrl: string;
    cashbackAllowed: boolean;
    couponsAllowed: boolean;
    comm: ParsedCommission;
  }> = [];
  const skippedDupes: string[] = [];
  const skippedZero: string[] = [];
  const seenBatchHosts = new Set<string>();

  for (const o of details) {
    const rawLinkUrl = o.links?.[0]?.url?.trim() || "";
    const isTrackingWrapper = /admitad|awin|tradedoubler|cj\.com|linksynergy|impact|pxf\.io|sjv\.io|pntra|prf\.hn|tracking\./i.test(
      rawLinkUrl
    );
    const storeUrl =
      rawLinkUrl && rawLinkUrl.startsWith("http") && !isTrackingWrapper
        ? rawLinkUrl
        : buildAffiliatePortTrackingUrl(o.id);

    const host = isTrackingWrapper ? "" : normHost(storeUrl);
    const hostBase = cleanBaseForDupe(host);
    const displayName = cleanDisplayName(o.id, o.title);
    const nameBase = cleanBaseForDupe(displayName);

    const isDupe =
      (host && (existingHosts.has(host) || seenBatchHosts.has(host))) ||
      (hostBase && (existingBaseNames.has(hostBase) || existingBaseSlugs.has(hostBase))) ||
      (nameBase && (existingBaseNames.has(nameBase) || existingBaseSlugs.has(nameBase)));

    if (isDupe) {
      skippedDupes.push(`${o.id}:${o.title}`);
      continue;
    }

    const trafficTypes = parseAffiliatePortTrafficTypes(o.traffic_types_selected);
    const cashbackAllowed = trafficTypes.some(
      (t) => t.id === "1" || /cashback/i.test(t.title)
    );
    const couponsAllowed = trafficTypes.some(
      (t) => t.id === "9" || t.id === "19" || /coupon|discount/i.test(t.title)
    );

    const comm = parseGoalsCommission(o.goals, o.currency, cashbackAllowed);
    if (!comm.hasNonZeroPayout) {
      skippedZero.push(`${o.id}:${o.title}`);
      continue;
    }

    let slug = makeSlug(o.id, displayName);
    if (!slug) slug = `affiliateport-${o.id}`;
    while (existingSlugs.has(slug) || existingTrackingSlugs.has(slug)) {
      slug = `${slug}-cz`;
    }

    existingSlugs.add(slug);
    existingTrackingSlugs.add(slug);
    if (host) seenBatchHosts.add(host);
    if (nameBase) existingBaseNames.add(nameBase);

    toImport.push({
      offer: o,
      displayName,
      slug,
      storeUrl,
      cashbackAllowed,
      couponsAllowed,
      comm,
    });
  }

  console.log(`⏭️  Přeskočeno duplicit (DB/doména): ${skippedDupes.length}`);
  if (skippedZero.length > 0) {
    console.log(`⏭️  Přeskočeno s nulovou provizí: ${skippedZero.length} (${skippedZero.join(", ")})`);
  }
  console.log(`🆕 Finálně k importu: ${toImport.length} nových značek z AffiliatePort.eu`);

  // Stažení oficiálních log do public/logos/
  console.log("🖼️  Stahuji oficiální loga partnerů...");
  const logoPaths = new Map<number, string | null>();
  for (let i = 0; i < toImport.length; i += 15) {
    const batch = toImport.slice(i, i + 15);
    await Promise.all(
      batch.map(async ({ offer, slug }) => {
        const localLogo = await downloadLogo(offer.image, slug);
        logoPaths.set(offer.id, localLogo);
      })
    );
  }
  const downloadedLogosCount = [...logoPaths.values()].filter(Boolean).length;
  console.log(`✅ Staženo log: ${downloadedLogosCount} / ${toImport.length}`);

  let importedOffers = 0;
  let importedFaqs = 0;
  const noCouponSlugs: string[] = [];
  const importedSummary: Array<{
    id: number;
    slug: string;
    name: string;
    category: string;
    cashbackAllowed: boolean;
    couponsAllowed: boolean;
    partnerCommissionRate: string | null;
    userCashbackLabel: string | null;
    priority: number;
    featured: boolean;
    logo: string | null;
  }> = [];

  for (const item of toImport) {
    const { offer: o, displayName, slug, storeUrl, cashbackAllowed, couponsAllowed, comm } = item;
    if (!couponsAllowed) noCouponSlugs.push(slug);

    const categorySlug = mapCategorySlug(o);
    const categoryId = categoryIdBySlug.get(categorySlug);
    if (!categoryId) {
      console.warn(`⚠️ Nenalezena kategorie ${categorySlug} pro ${displayName}`);
      continue;
    }

    const cookieDays = extractCookieDays(o.description);
    const affiliateUrl = o.tracking_link?.trim() || buildAffiliatePortTrackingUrl(o.id);
    const catLabel = getCategoryCzechLabel(categorySlug);

    const curatedCopy = BRAND_CZ_INTRO[slug];
    const cleanParagraphs = stripHtmlToCleanCzechParagraphs(o.description);

    const introText =
      curatedCopy?.intro ||
      (cleanParagraphs.length > 0
        ? cleanParagraphs[0].slice(0, 320)
        : `Ověřený partner ${displayName} nabízí široký výběr v kategorii ${catLabel} s pohodlným online nákupem pro zákazníky z ČR.`);

    const extraText =
      curatedCopy?.extra ||
      (cleanParagraphs.length > 1 ? cleanParagraphs[1].slice(0, 320) : "");

    const shortDescription =
      cashbackAllowed && comm.userCashbackLabel
        ? `${introText.replace(/\.$/, "")}. Nakupujte přes ZISKLY a získejte ${comm.userCashbackLabel.toLowerCase()}.`.slice(0, 260)
        : couponsAllowed
          ? `${introText.replace(/\.$/, "")}. Aktuální slevy a ověřené akce přes ZISKLY.`.slice(0, 260)
          : `${introText.replace(/\.$/, "")}. Aktuální nabídky a ověřené akce na ZISKLY.cz.`.slice(0, 260);

    const extraParagraph = extraText ? `\n\n${extraText}` : "";
    const howToSection = cashbackAllowed
      ? `\n\n### Jak získat ${comm.userCashbackLabel || "Cashback"} na ${displayName}\n1. Přihlaste se ke svému účtu na **ZISKLY.cz** (registrace je zdarma se vstupním bonusem +50 Kč).\n2. Proklikněte se na ${displayName} přes tlačítko na této stránce a dokončete nákup v jednom okně prohlížeče.\n3. Po potvrzení objednávky partnerem vám připíšeme **${comm.userCashbackLabel || "cashback"}** přímo do vaší ZISKLY peněženky (výplata od 250 Kč na český bankovní účet).`
      : couponsAllowed
        ? `\n\n### Jak ušetřit při nákupu na ${displayName}\n1. Proklikněte se na ${displayName} přes ověřené tlačítko na této stránce.\n2. Sledujte aktuální sezónní slevy, výprodeje a ověřené promo akce přímo v e-shopu.`
        : `\n\n### Jak využít nabídku ${displayName}\n1. Přejděte na oficiální stránky ${displayName} přes tlačítko na této stránce.\n2. Prohlédněte si aktuální kolekce, akční nabídky a podmínky doručení do ČR.`;

    const description = `**${displayName}** — ${introText}${extraParagraph}${howToSection}`;

    const bonus =
      cashbackAllowed && comm.cashbackBonusText
        ? comm.cashbackBonusText
        : couponsAllowed
          ? "Ověřené akce a slevy"
          : "Oficiální nabídky a akce";

    const bonusDescription = cashbackAllowed
      ? `Nakupujte na ${displayName} přes ZISKLY.cz a získejte ${comm.userCashbackLabel?.toLowerCase() || "cashback"} zpět do své peněženky.`
      : `Využijte aktuální akční nabídky a ověřené slevy u partnera ${displayName}.`;

    const requirements = cashbackAllowed
      ? [
          `Přihlásit se do účtu ZISKLY.cz před proklikem na ${displayName}.`,
          `Povolit cookies (měřicí okno ${cookieDays} dní) a mít vypnutý AdBlock.`,
          "Dokončit objednávku v jednom okně prohlížeče bez použití neověřených externích kódů.",
        ]
      : [
          `Prokliknout se na ${displayName} přes ověřený odkaz na ZISKLY.cz.`,
          "Ověřit aktuální platnost vybrané akce přímo v košíku obchodníka.",
        ];

    const pros = [
      cashbackAllowed
        ? `${comm.userCashbackLabel || "Cashback z nákupu"} zpět do ZISKLY peněženky.`
        : `Ověřený partner v kategorii ${catLabel}.`,
      `Délka měřicího cookie okna ${cookieDays} dní.`,
      `Přímé napojení na oficiální partnerský program ${displayName}.`,
    ];

    const cons = !cashbackAllowed
      ? ["Inzerent aktuálně neumožňuje cashback — lze využít oficiální akce a nabídky."]
      : ["Cashback se standardně schvaluje až po uplynutí lhůty pro vrácení zboží."];

    const basePriority = computeOfferPriority({
      slug,
      partnerCommissionRate: comm.partnerCommissionRate,
      cashbackAllowed,
      promoCode: null,
      hasPromos: false,
      rating: 4.6,
    });
    const priority = AFFILIATEPORT_TOP_BRAND_PRIORITIES[slug] ?? basePriority;
    const featured = Boolean(AFFILIATEPORT_TOP_BRAND_PRIORITIES[slug] && AFFILIATEPORT_TOP_BRAND_PRIORITIES[slug] >= 540);

    const seoTitle =
      cashbackAllowed && comm.userCashbackLabel
        ? couponsAllowed
          ? `${displayName} – ${comm.userCashbackLabel} a slevové kódy 2026`
          : `${displayName} – ${comm.userCashbackLabel} a ověřené akce 2026`
        : couponsAllowed
          ? `${displayName} – Slevové kódy a ověřené akce 2026`
          : `${displayName} – Ověřené akce, slevy a recenze 2026`;

    const seoDescription =
      cashbackAllowed && comm.userCashbackLabel
        ? couponsAllowed
          ? `Získejte ${comm.userCashbackLabel.toLowerCase()} a ověřené slevy na ${displayName} přes ZISKLY.cz. Registrace zdarma se vstupním bonusem +50 Kč.`
          : `Nakupujte na ${displayName} přes ZISKLY.cz a získejte ${comm.userCashbackLabel.toLowerCase()} zpět na účet. Registrace zdarma se vstupním bonusem +50 Kč.`
        : couponsAllowed
          ? `Aktuální slevové kódy, výprodeje a ověřené akce pro ${displayName} na ZISKLY.cz.`
          : `Přehled aktuálních akcí, kolekcí a podmínek nákupu na ${displayName} na ZISKLY.cz.`;

    const faqs = [
      {
        question: cashbackAllowed
          ? `Jak vysoký je cashback na ${displayName}?`
          : `Nabízí ${displayName} cashback na ZISKLY.cz?`,
        answer: cashbackAllowed
          ? `Při nákupu přes ZISKLY.cz získáte ${comm.userCashbackLabel?.toLowerCase() || "cashback"} z hodnoty dokončené objednávky přímo do své ZISKLY peněženky.`
          : `Partner ${displayName} aktuálně cashback neumožňuje, přes ZISKLY.cz ale můžete sledovat jeho oficiální akce a nabídky.`,
        order: 1,
      },
      {
        question: `Jak dlouho platí měřicí cookie u ${displayName}?`,
        answer: `Měřicí cookie okno u ${displayName} je ${cookieDays} dní od prokliku ze ZISKLY.cz. Pro jistotu připsání odměny doporučujeme dokončit nákup bezprostředně po prokliku v jednom okně prohlížeče.`,
        order: 2,
      },
      couponsAllowed
        ? {
            question: `Jak ušetřit při nákupu na ${displayName}?`,
            answer: cashbackAllowed
              ? `Nejvýhodnější je přihlásit se na ZISKLY.cz, prokliknout se na ${displayName} pro aktivaci cashbacku a sledovat aktuální sezónní výprodeje i ověřené slevové akce.`
              : `Proklikněte se na ${displayName} přes ZISKLY.cz a využijte aktuální sezónní slevy a ověřené akční nabídky.`,
            order: 3,
          }
        : {
            question: `Jak funguje nákup na ${displayName} přes ZISKLY.cz?`,
            answer: cashbackAllowed
              ? `Stačí se zdarma přihlásit na ZISKLY.cz, kliknout na tlačítko „Přejít na ${displayName}“ a běžně nakoupit. Odměna se po potvrzení objednávky připíše do vaší peněženky.`
              : `Proklikem přes tlačítko na ZISKLY.cz se dostanete přímo na oficiální stránky ${displayName}, kde můžete využít aktuální akční nabídky.`,
            order: 3,
          },
    ];

    const partnerCommissionRateFormatted = comm.partnerCommissionRate
      ? `${comm.partnerCommissionRate} (${cookieDays} dní cookie)`
      : `${cookieDays} dní cookie`;

    await prisma.offer.create({
      data: {
        slug,
        name: displayName,
        shortDescription,
        description,
        categoryId,
        logo: logoPaths.get(o.id) ?? null,
        bonus,
        bonusDescription,
        ctaLabel: `Přejít na ${displayName}`,
        requirements,
        pros,
        cons,
        referralUrl: storeUrl,
        affiliateUrl,
        trackingSlug: slug,
        partnerNetwork: "affiliateport",
        cashbackAllowed,
        partnerCommissionRate: partnerCommissionRateFormatted,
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
    });

    importedOffers++;
    importedFaqs += faqs.length;
    importedSummary.push({
      id: o.id,
      slug,
      name: displayName,
      category: categorySlug,
      cashbackAllowed,
      couponsAllowed,
      partnerCommissionRate: partnerCommissionRateFormatted,
      userCashbackLabel: comm.userCashbackLabel,
      priority,
      featured,
      logo: logoPaths.get(o.id) ?? null,
    });
  }

  console.log(`\n🎉 HOTOVO!`);
  console.log(`   Nových nabídek v DB: ${importedOffers}`);
  console.log(`   Přeskočeno duplicit: ${skippedDupes.length}`);
  console.log(`   Staženo log: ${downloadedLogosCount}`);
  console.log(`   Vytvořeno FAQ: ${importedFaqs}`);
  console.log(`   Slugs bez kupónů (NO_COUPON_OFFER_SLUGS): ${JSON.stringify(noCouponSlugs)}`);

  fs.writeFileSync(
    "/Users/adammacha/.gemini/antigravity/brain/5df4c740-7c1d-4a2c-bf77-02344aa3df06/scratch/affiliateport_imported.json",
    JSON.stringify({ importedOffers, skippedDupes, skippedZero, noCouponSlugs, importedSummary }, null, 2)
  );
}

run()
  .catch((err) => {
    console.error("❌ Chyba při importu AffiliatePort:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
