import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { buildAffialTrackingUrl } from "../lib/affial-api";
import { computeOfferPriority } from "../lib/offer-priority";

const prisma = new PrismaClient();
const LOGOS_DIR = path.join(process.cwd(), "public", "logos");

interface AffialCampaignSeed {
  id: string;
  name: string;
  slug: string;
  aBid: string;
  storeUrl: string;
  categorySlug: string;
  commissionPct: number;
  commissionMinPct?: number;
  cookieDays: number;
  cashbackAllowed: boolean;
  couponsAllowed: boolean;
  logoUrl?: string | null;
  promoCode?: string | null;
  promoCodeNote?: string | null;
  promoBadge?: string | null;
  customPriority?: number;
  featured?: boolean;
  useDestUrl?: boolean;
  intro: string;
  extra?: string;
}

/**
 * 53 nových schválených českých a EU partnerů z Affial.com (Post Affiliate Pro).
 * Vynechány SK duplicity (Powerlogy.com, Arno-obuv.sk, Kosmetikomat.sk, Vimax.sk, Collalloc SK,
 * Fotoobrazyzplatna.sk), DB duplicity (Kloubus.cz, Vaporism.cz) a kampaně bez funkčního odkazu (Nicelis.cz, Orbi.cz).
 * Provize odpovídají přesně přiřazené provizní skupině účtu marketing@ziskly.cz.
 */
export const AFFIAL_CAMPAIGNS: AffialCampaignSeed[] = [
  {
    id: "29006051",
    name: "Powerlogy.cz",
    slug: "powerlogy",
    aBid: "98b6eb54",
    storeUrl: "https://powerlogy.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 7.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    logoUrl: "https://emarkest.postaffiliatepro.com/accounts/default1/files/uq04eo2kxp.webp",
    customPriority: 575,
    featured: true,
    intro:
      "Powerlogy.cz je prémiová značka funkčních potravin, výběrové bio kávy, kolagenů, ořechových krémů, MCT olejů a čokolády bez zbytečného cukru a chemie.",
    extra:
      "Všechny produkty Powerlogy jsou laboratorně testované na čistotu a navržené pro maximální energii, soustředění a dlouhodobé zdraví.",
  },
  {
    id: "1cc0ca9c",
    name: "Remoska.eu",
    slug: "remoska",
    aBid: "dd2f7738",
    storeUrl: "https://shop.remoska.eu/",
    categorySlug: "elektro",
    commissionPct: 15,
    cookieDays: 30,
    cashbackAllowed: false,
    couponsAllowed: false,
    customPriority: 585,
    featured: true,
    intro:
      "Oficiální e-shop legendární české značky Remoska.eu nabízí originální elektrické pečicí mísy Remoska Prima, Tria a Dua, nepřilnavé nádobí i náhradní díly přímo od výrobce.",
    extra:
      "Tradiční česká výroba ve Frenštátě pod Radhoštěm spojuje nízkou spotřebu energie, dlouhou životnost a jednoduchou přípravu domácích jídel.",
  },
  {
    id: "8a88af73",
    name: "Blendea.cz",
    slug: "blendea",
    aBid: "43619a9d",
    storeUrl: "https://www.blendea.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "SLEVA10",
    promoCodeNote: "Sleva 10 % na nezlevněné produkty Blendea",
    promoBadge: "Sleva 10 %",
    customPriority: 565,
    featured: true,
    intro:
      "Česká značka Blendea.cz se specializuje na 100% přírodní superpotraviny, směsi zelených potravin (Supergreens), funkční houby, vitamíny a doplňky stravy pro imunitu i trávení.",
  },
  {
    id: "0b9a619d",
    name: "IRISIMO.cz",
    slug: "irisimo",
    aBid: "057d884e",
    storeUrl: "https://www.irisimo.cz/",
    categorySlug: "nakupy-a-volny-cas",
    commissionPct: 4.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    customPriority: 555,
    featured: true,
    intro:
      "IRISIMO.cz je autorizovaný e-shop s více než 100 světovými značkami hodinek, šperků a slunečních brýlí (Tissot, Casio, Seiko, Garmin, Festina, Swarovski, Tommy Hilfiger).",
  },
  {
    id: "f8eba9f2",
    name: "Wish.com",
    slug: "wish",
    aBid: "eb5a95bc",
    storeUrl: "https://www.wish.com/",
    categorySlug: "nakupy-a-volny-cas",
    commissionPct: 6.8,
    cookieDays: 14,
    cashbackAllowed: true,
    couponsAllowed: true,
    customPriority: 545,
    featured: true,
    intro:
      "Globální nákupní platforma Wish.com přináší miliony cenově dostupných produktů z módy, elektroniky, bytových doplňků i gadgetů s doručením do ČR.",
  },
  {
    id: "f4aed17d",
    name: "Arno.cz",
    slug: "arno",
    aBid: "b78f7fed",
    storeUrl: "https://www.arno.cz/",
    categorySlug: "moda-a-doplnky",
    commissionPct: 11.2,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    customPriority: 530,
    featured: true,
    intro:
      "Tradiční český e-shop Arno.cz nabízí kvalitní dámskou, pánskou i dětskou obuv a kabelky ověřených značek (Rieker, Tamaris, Skechers, Bugatti, Mustang) s rychlým doručením.",
  },
  {
    id: "f15d85a0",
    name: "Ajala.cz",
    slug: "ajala",
    aBid: "6ff3c951",
    storeUrl: "https://www.ajala.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 14,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    customPriority: 525,
    featured: true,
    intro:
      "Brněnská řemeslná čokoládovna Ajala.cz vyrábí výběrovou bean-to-bar čokoládu z kakaových bobů té nejvyšší kvality, horkou čokoládu i originální dárková balení.",
  },
  {
    id: "ca46b92f",
    name: "Primulus.cz",
    slug: "primulus",
    aBid: "07eafc2d",
    storeUrl: "https://www.primulus.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 25,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    customPriority: 520,
    featured: true,
    intro:
      "Český přírodní doplněk stravy Primulus.cz je určený pro podporu mužské vitality, energie, imunity a optimální hladiny testosteronu s ověřeným složením z 11 přírodních látek.",
  },
  {
    id: "9bbc3ec1",
    name: "Feminus.cz",
    slug: "feminus",
    aBid: "a812cc02",
    storeUrl: "https://www.feminus.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    logoUrl: "https://emarkest.postaffiliatepro.com/accounts/default1/files/at527prwi1.webp",
    customPriority: 515,
    featured: true,
    intro:
      "Feminus.cz je český přírodní doplněk stravy vyvinutý speciálně pro ženy — podporuje hormonální rovnováhu, energii, vitalitu a pohodu v období menopauzy i každodenní zátěže.",
  },
  {
    id: "907b0569",
    name: "Namaximum.cz",
    slug: "namaximum",
    aBid: "dc596ca8",
    storeUrl: "https://www.namaximum.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 2,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    customPriority: 510,
    featured: true,
    intro:
      "Namaximum.cz nabízí široký výběr sportovní výživy, syrovátkových proteinů, aminokyselin, vitamínů a zdravých potravin za velmi výhodné ceny přímo od výrobce.",
  },
  {
    id: "36069562",
    name: "Navlasil.cz",
    slug: "navlasil",
    aBid: "dc6f0ac2",
    storeUrl: "https://www.navlasil.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    logoUrl: "https://emarkest.postaffiliatepro.com/accounts/default1/files/8rphteqgki.webp",
    intro:
      "Český doplněk stravy Navlasil.cz kombinuje přírodní extrakty, vitamíny a minerály pro podporu růstu, hustoty a kvality vlasů i nehtů.",
  },
  {
    id: "aedf72e8",
    name: "Veganus.cz",
    slug: "veganus",
    aBid: "e721789d",
    storeUrl: "https://www.veganus.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Veganus.cz nabízí 100% rostlinný multivitamín vyvinutý speciálně pro vegany a vegetariány s obsahem vitamínu B12, D3, železa, jódu, zinku a omega-3.",
  },
  {
    id: "d224b087",
    name: "Kardilus.cz",
    slug: "kardilus",
    aBid: "da4f0851",
    storeUrl: "https://www.kardilus.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Kardilus.cz je český přírodní doplněk stravy zaměřený na podporu zdraví srdce, cév a správné hladiny cholesterolu s obsahem koenzymu Q10 a rostlinných extraktů.",
  },
  {
    id: "df985837",
    name: "Noxilus.cz",
    slug: "noxilus",
    aBid: "98db2924",
    storeUrl: "https://www.noxilus.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    useDestUrl: true,
    intro:
      "Český přírodní přípravek Noxilus.cz podporuje klidné usínání, hluboký spánek a kvalitní regeneraci organismu díky kombinaci bylinných extraktů a hořčíku.",
  },
  {
    id: "f9402ecd",
    name: "Kralux.cz",
    slug: "kralux",
    aBid: "c9ed2be3",
    storeUrl: "https://www.kralux.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Kralux.cz je český doplněk stravy s obsahem přírodních látek a vitamínů pro krásu pleti, vlasů a nehtů.",
  },
  {
    id: "28da5c73",
    name: "Li-Go.cz",
    slug: "li-go",
    aBid: "d344a869",
    storeUrl: "https://www.li-go.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    logoUrl: "https://emarkest.postaffiliatepro.com/accounts/default1/files/p0aw3te7ze.webp",
    intro:
      "Li-Go.cz přináší moderní českou funkční výživu a přírodní doplňky stravy zaměřené na každodenní energii a zdravý životní styl.",
  },
  {
    id: "353f8ab7",
    name: "Klimaguru.cz",
    slug: "klimaguru",
    aBid: "197a53c9",
    storeUrl: "https://www.klimaguru.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 10.5,
    commissionMinPct: 2.1,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    logoUrl: "https://emarkest.postaffiliatepro.com/accounts/default1/files/j3ikw849n6.webp",
    intro:
      "Klimaguru.cz je specializovaný český e-shop s čističkami vzduchu, zvlhčovači, odvlhčovači, aromadifuzéry a klimatizacemi značek Airbi a dalších pro zdravé domácí prostředí.",
  },
  {
    id: "30d6be2a",
    name: "Bionutrian.com",
    slug: "bionutrian",
    aBid: "e153a56e",
    storeUrl: "https://www.bionutrian.com/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 19,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    logoUrl: "https://emarkest.postaffiliatepro.com/accounts/default1/files/heude4po3m.webp",
    intro:
      "Bionutrian.com nabízí kvalitní doplňky stravy, bioaktivní kolageny a přírodní výživu pro podporu imunity, kloubů a vitality.",
  },
  {
    id: "019c8950",
    name: "LanýžShop.cz",
    slug: "lanyzshop",
    aBid: "f07370bd",
    storeUrl: "https://www.lanyzshop.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 5.6,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "LanýžShop.cz je specializovaný gurmánský e-shop s čerstvými lanýži, lanýžovými oleji, omáčkami, paštikami a delikatesami z Itálie a Francie.",
  },
  {
    id: "f39a9048",
    name: "Bentech.eu",
    slug: "bentech",
    aBid: "5024b22f",
    storeUrl: "https://www.bentech.eu/cs/",
    categorySlug: "zvirata-a-darky",
    commissionPct: 10.5,
    cookieDays: 30,
    cashbackAllowed: false,
    couponsAllowed: false,
    intro:
      "Bentech.eu je přední specialista na elektronické výcvikové obojky, protištěkací obojky, GPS lokátory a neviditelné ohradníky pro psy s odborným poradenstvím.",
  },
  {
    id: "edfaceca",
    name: "Sedet.cz",
    slug: "sedet",
    aBid: "62675a2f",
    storeUrl: "https://www.sedet.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 5.6,
    commissionMinPct: 0.7,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Sedet.cz se specializuje na ergonomické kancelářské židle, zdravotní křesla a polohovací stoly pro zdravé sezení v kanceláři i na home office.",
  },
  {
    id: "30ce645e",
    name: "BreastExtra.cz",
    slug: "breastextra",
    aBid: "56011ae6",
    storeUrl: "https://www.breastextra.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 7,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "sleva55",
    promoCodeNote: "Sleva 55 Kč na objednávku na BreastExtra.cz",
    promoBadge: "Sleva 55 Kč",
    intro:
      "BreastExtra.cz nabízí přírodní doplňky stravy s bylinnými extrakty a fytoestrogeny pro ženy zaměřené na pevnost a krásu dekoltu.",
  },
  {
    id: "cbb5dec7",
    name: "Jshop.cz",
    slug: "jshop",
    aBid: "c33b8323",
    storeUrl: "https://www.jshop.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 11.3,
    commissionMinPct: 7,
    cookieDays: 30,
    cashbackAllowed: false,
    couponsAllowed: false,
    intro:
      "Jshop.cz nabízí pestrý sortiment pro dům, zahradu, elektroniku, chovatelské potřeby i praktické doplňky do domácnosti s rychlou expedicí.",
  },
  {
    id: "d53b0bc8",
    name: "Neurinu.cz",
    slug: "neurinu",
    aBid: "1b6da38c",
    storeUrl: "https://www.neurinu.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 7,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "sle5pro",
    promoCodeNote: "Sleva 5 % při nákupu nad 700 Kč na Neurinu.cz",
    promoBadge: "Sleva 5 %",
    intro:
      "Neurinu.cz nabízí nootropika a přírodní doplňky stravy pro podporu psychické pohody, soustředění, spánku a zvládání stresu.",
  },
  {
    id: "f872796e",
    name: "Erexan.eu",
    slug: "erexan",
    aBid: "63ce734a",
    storeUrl: "https://www.erexan.eu/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 10,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "sleva55",
    promoCodeNote: "Sleva 55 Kč na objednávku na Erexan.eu",
    promoBadge: "Sleva 55 Kč",
    intro:
      "Erexan.eu nabízí přírodní doplňky stravy pro muže zaměřené na vitalitu, energii a intimní výkonnost s diskrétním doručením po celé ČR.",
  },
  {
    id: "265c6937",
    name: "Mixslim.cz",
    slug: "mixslim",
    aBid: "ca44a1ba",
    storeUrl: "https://mixslim.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Mixslim.cz přináší chutná keto a proteinová jídla, koktejly, kaše a dietní balíčky pro pohodlnou redukci hmotnosti bez hladovění.",
  },
  {
    id: "a94abaf6",
    name: "Chiashake.cz",
    slug: "chiashake",
    aBid: "3421a713",
    storeUrl: "https://chiashake.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 20,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Chiashake.cz nabízí oblíbené dietní koktejly s chia semínky, keto jídla, proteinové palačinky a zdravé svačiny pro hubnutí i aktivní životní styl.",
  },
  {
    id: "8a4a8af8",
    name: "Kojenecké oblečení",
    slug: "kojenecke-obleceni",
    aBid: "8aa4d31b",
    storeUrl: "https://www.kojenecke-obleceni.eu/",
    categorySlug: "nakupy-a-volny-cas",
    commissionPct: 5.3,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "E-shop Kojenecké oblečení nabízí široký výběr bavlněného oblečení pro miminka a batolata, výbavičky do porodnice, fusaky, zavinovačky a doplňky do postýlky.",
  },
  {
    id: "a01693c6",
    name: "Happylu.cz",
    slug: "happylu",
    aBid: "78943379",
    storeUrl: "https://www.happylu.cz/",
    categorySlug: "nakupy-a-volny-cas",
    commissionPct: 5.6,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Happylu.cz je český e-shop s originálními doplňky pro děti a maminky, hračkami, textilem a výbavou do dětského pokoje.",
  },
  {
    id: "79f9a8ba",
    name: "Shox.cz",
    slug: "shox",
    aBid: "796cb0f7",
    storeUrl: "https://www.shox.cz/",
    categorySlug: "moda-a-doplnky",
    commissionPct: 5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Shox.cz přináší stylové tenisky, streetwear oblečení a módní doplňky od známých světových značek za výhodné ceny.",
  },
  {
    id: "c5c65e2a",
    name: "Borůvkový kopeček",
    slug: "boruvkovykopecek",
    aBid: "59e5111a",
    storeUrl: "https://www.boruvkovykopecek.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 10,
    cookieDays: 30,
    cashbackAllowed: false,
    couponsAllowed: false,
    intro:
      "Borůvkový kopeček (dříve Blueberry Hill) nabízí pečlivě vybranou přírodní kosmetiku, ekodrogerii, zdravé potraviny a produkty pro udržitelnou domácnost.",
  },
  {
    id: "88e2181c",
    name: "Lovemosh.eu",
    slug: "lovemosh",
    aBid: "193c7fa4",
    storeUrl: "https://www.lovemosh.eu/cz/",
    categorySlug: "elektro",
    commissionPct: 10.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Lovemosh.eu nabízí stylové kryty, obaly, nabíječky a prémiové příslušenství pro mobilní telefony iPhone, Samsung a další značky.",
  },
  {
    id: "dde33084",
    name: "OchrannéSkla.eu",
    slug: "ochranneskla",
    aBid: "f7e71eb2",
    storeUrl: "https://www.ochranneskla.eu/cz/",
    categorySlug: "elektro",
    commissionPct: 10.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "OchrannéSkla.eu je specializovaný e-shop s tvrzenými ochrannými skly, fóliemi a pouzdry pro telefony, tablety a chytré hodinky všech populárních značek.",
  },
  {
    id: "c055d160",
    name: "Artofhome.cz",
    slug: "artofhome",
    aBid: "9612d676",
    storeUrl: "https://www.artofhome.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 10.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "AFF7",
    promoCodeNote: "Sleva 7 % na designový nábytek a dekorace na Artofhome.cz",
    promoBadge: "Sleva 7 %",
    intro:
      "Artofhome.cz nabízí designový nábytek, svítidla, bytové doplňky a stylové dekorace pro moderní interiéry.",
  },
  {
    id: "578eee59",
    name: "Koolman.cz",
    slug: "koolman",
    aBid: "ea137475",
    storeUrl: "https://koolman.cz/",
    categorySlug: "moda-a-doplnky",
    commissionPct: 10.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Koolman.cz je specializovaný e-shop s pánskými doplňky, koženými opasky, peněženkami, taškami a dárky pro muže.",
  },
  {
    id: "e611e759",
    name: "NehtovýRáj.cz",
    slug: "nehtovyraj",
    aBid: "68269742",
    storeUrl: "https://nehtovyraj.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 6,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "NehtovýRáj.cz nabízí kompletní vybavení pro gelové nehty, gel laky, UV/LED lampy, brusky i profesionální nehtovou kosmetiku.",
  },
  {
    id: "e67af159",
    name: "Kosmetikomat.cz",
    slug: "kosmetikomat",
    aBid: "f4ac4231",
    storeUrl: "https://kosmetikomat.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 11.3,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Kosmetikomat.cz přináší moderní kosmetické přístroje pro domácí péči o pleť, vlasy i tělo, čistící kartáčky a světelnou terapii.",
  },
  {
    id: "058e12e4",
    name: "Proerecta.cz",
    slug: "proerecta",
    aBid: "fd5e6b0c",
    storeUrl: "https://www.proerecta.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 10,
    cookieDays: 90,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "sleva11",
    promoCodeNote: "Sleva 11 % na objednávku na Proerecta.cz",
    promoBadge: "Sleva 11 %",
    intro:
      "Proerecta.cz je zavedená česká značka bylinných doplňků stravy pro muže i ženy zaměřená na vitalitu, prokrvení a sexuální zdraví s diskrétním odesláním.",
  },
  {
    id: "4a520d6d",
    name: "Vimax.cz",
    slug: "vimax",
    aBid: "4ee0f9e1",
    storeUrl: "https://www.vimax.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 13,
    cookieDays: 90,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "VIMAX10P",
    promoCodeNote: "Sleva 10 % na nákup na Vimax.cz",
    promoBadge: "Sleva 10 %",
    intro:
      "Vimax.cz nabízí přírodní doplňky stravy pro muže s dlouhodobým účinkem a garancí spokojenosti i diskrétního doručení.",
  },
  {
    id: "28a27f2f",
    name: "Mebik.cz",
    slug: "mebik",
    aBid: "2557866b",
    storeUrl: "https://www.mebik.cz/",
    categorySlug: "nakupy-a-volny-cas",
    commissionPct: 3,
    cookieDays: 14,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "EM5GBU2U",
    promoCodeNote: "Ověřený slevový kód pro nákup na Mebik.cz",
    promoBadge: "Slevový kód",
    intro:
      "Mebik.cz je specializovaný český e-shop s běžeckou, cyklistickou a outdoorovou obuví, oblečením a sportovním vybavením předních značek.",
  },
  {
    id: "8983fffe",
    name: "Tokrahome.cz",
    slug: "tokrahome",
    aBid: "8564df74",
    storeUrl: "https://www.tokrahome.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 5.6,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Tokrahome.cz nabízí stylový nábytek, bytový textil, osvětlení a praktické doplňky pro útulný domov za příznivé ceny.",
  },
  {
    id: "51a6cbf0",
    name: "OrganicMarket.cz",
    slug: "organicmarket",
    aBid: "78cfe8a7",
    storeUrl: "https://www.organicmarket.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 3.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "OrganicMarket.cz je český e-shop s přírodní a bio kosmetikou (Natura Siberica, Organic Shop a další), péčí o pleť, vlasy i domácnost.",
  },
  {
    id: "ddfd4720",
    name: "ZdravíBezChemie.cz",
    slug: "zdravibezchemie",
    aBid: "1b796488",
    storeUrl: "https://www.zdravibezchemie.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 4,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "ZdravíBezChemie.cz přináší ověřenou přírodní kosmetiku, doplňky stravy, ekodrogerii a netoxické produkty pro celou rodinu.",
  },
  {
    id: "728e5e79",
    name: "Togga.cz",
    slug: "togga",
    aBid: "6c0959fa",
    storeUrl: "https://www.togga.cz/",
    categorySlug: "moda-a-doplnky",
    commissionPct: 21,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Togga.cz je český e-shop s moderním volnočasovým oblečením, doplňky a dárkovým sortimentem s rychlým doručením po ČR.",
  },
  {
    id: "85f2d76e",
    name: "Decohouse.cz",
    slug: "decohouse",
    aBid: "2b091a17",
    storeUrl: "https://www.decohouse.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 13.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Decohouse.cz nabízí moderní obrazy, nástěnné dekorace, bytové doplňky a vybavení interiéru pro zútulnění domova i kanceláře.",
  },
  {
    id: "ac169609",
    name: "Raciolka.cz",
    slug: "raciolka",
    aBid: "3843b610",
    storeUrl: "https://www.raciolka.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 2.8,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "AFFIAL15",
    promoCodeNote: "Sleva 15 % na vybraný sortiment Raciolka.cz",
    promoBadge: "Sleva 15 %",
    intro:
      "Raciolka.cz je český e-shop se zdravou výživou, ořechy, sušeným ovocem, bezlepkovými potravinami a pochoutkami pro každý den.",
  },
  {
    id: "9bed3d8b",
    name: "Skinny.cz",
    slug: "skinny",
    aBid: "2ec242ec",
    storeUrl: "https://www.skinny.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 11.3,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Skinny.cz nabízí nízkokalorické sirupy, omáčky, proteinové snacky a fitness potraviny bez přidaného cukru pro zdravé mlsání.",
  },
  {
    id: "3d5e861a",
    name: "Wetyzo.cz",
    slug: "wetyzo",
    aBid: "5b671208",
    storeUrl: "https://www.wetyzo.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 10,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Wetyzo.cz přináší kvalitní sportovní výživu, doplňky stravy, proteiny a produkty pro regeneraci i výkon sportovců.",
  },
  {
    id: "72a3715c",
    name: "Drinkcentrum.cz",
    slug: "drinkcentrum",
    aBid: "85cce787",
    storeUrl: "https://drinkcentrum.cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 3,
    cookieDays: 30,
    cashbackAllowed: false,
    couponsAllowed: false,
    intro:
      "Drinkcentrum.cz je specializovaný český e-shop s výběrovými rumy, whisky, giny, víny, sekty a dárkovým alkoholem za výhodné ceny.",
  },
  {
    id: "d43c17b7",
    name: "Florbal4u.com",
    slug: "florbal4u",
    aBid: "1762267a",
    storeUrl: "https://www.florbal4u.com/cz/",
    categorySlug: "nakupy-a-volny-cas",
    commissionPct: 5.6,
    commissionMinPct: 1.4,
    cookieDays: 15,
    cashbackAllowed: false,
    couponsAllowed: true,
    intro:
      "Florbal4u.com je jeden z největších specializovaných florbalových e-shopů s hokejkami, sálovou obuví, brankářskou výstrojí a doplňky předních značek (Unihoc, Salming, Zone, Oxdog).",
  },
  {
    id: "0c22cc44",
    name: "Designpropaganda.cz",
    slug: "designpropaganda",
    aBid: "20a6b859",
    storeUrl: "https://www.designpropaganda.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 6,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: false,
    intro:
      "Designpropaganda.cz nabízí originální designový nábytek, ikonická svítidla a interiérové doplňky předních evropských značek (Kartell, Fatboy, Magis, Artemide).",
  },
  {
    id: "8e488376",
    name: "Hairburst.cz",
    slug: "hairburst",
    aBid: "a8187580",
    storeUrl: "https://www.hairburst.com/cs-cz/",
    categorySlug: "krasa-a-zdravi",
    commissionPct: 3.8,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    promoCode: "AFFIAL10",
    promoCodeNote: "Sleva 10 % na vlasové vitamíny a kosmetiku Hairburst",
    promoBadge: "Sleva 10 %",
    intro:
      "Oficiální e-shop Hairburst.cz nabízí populární žvýkací vitamíny pro růst a hustotu vlasů, šampony, kondicionéry i séra bez parabenů a SLS.",
  },
  {
    id: "21442562",
    name: "Kancelář24.cz",
    slug: "kancelar24",
    aBid: "6859ec28",
    storeUrl: "https://www.kancelar24.cz/",
    categorySlug: "dum-a-zahrada",
    commissionPct: 3.5,
    cookieDays: 30,
    cashbackAllowed: true,
    couponsAllowed: true,
    intro:
      "Kancelář24.cz je spolehlivý dodavatel kancelářského nábytku, ergonomických židlí, stolů, regálů a vybavení pro firmy i domácí pracovny.",
  },
];

function formatNumberCz(num: number): string {
  const rounded = Math.round(num * 100) / 100;
  return String(rounded).replace(".", ",");
}

function getCategoryCzechLabel(categorySlug: string): string {
  const map: Record<string, string> = {
    "krasa-a-zdravi": "zdraví, krásu, kosmetiku a výživu",
    "moda-a-doplnky": "módu, obuv a doplňky",
    elektro: "elektroniku a domácí spotřebiče",
    "dum-a-zahrada": "dům, byt, nábytek a zahradu",
    "nakupy-a-volny-cas": "sport, hodinky, šperky a volný čas",
    "zvirata-a-darky": "chovatelství, dárky a hobby",
  };
  return map[categorySlug] || "online nakupování";
}

async function fetchImageToLocal(url: string, slug: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ZisklyBot/1.0)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (!ct.startsWith("image/") && !url.match(/\.(png|jpg|jpeg|webp|svg|ico)(\?|$)/i)) {
      return null;
    }

    let ext = ".png";
    if (ct.includes("svg")) ext = ".svg";
    else if (ct.includes("webp")) ext = ".webp";
    else if (ct.includes("jpeg") || ct.includes("jpg")) ext = ".jpg";
    else if (ct.includes("gif")) ext = ".gif";
    else if (ct.includes("icon") || ct.includes("x-icon")) ext = ".png";

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 150) return null;

    fs.mkdirSync(LOGOS_DIR, { recursive: true });
    const filename = `${slug}${ext}`;
    fs.writeFileSync(path.join(LOGOS_DIR, filename), buf);
    return `/logos/${filename}`;
  } catch {
    return null;
  }
}

async function resolveAndDownloadLogo(c: AffialCampaignSeed): Promise<string | null> {
  // 1. Přímé logo z Affial PAP
  if (c.logoUrl) {
    const saved = await fetchImageToLocal(c.logoUrl, c.slug);
    if (saved) return saved;
  }

  // 2. Zkusíme získat logo / apple-touch-icon z domovské stránky e-shopu
  try {
    const res = await fetch(c.storeUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const html = (await res.text()).slice(0, 80000);
      const base = new URL(c.storeUrl);
      const candidates: string[] = [];

      // Hledáme <img ... logo ...>
      for (const m of html.matchAll(/<img[^>]+(?:class|id|alt)=["'][^"']*logo[^"']*["'][^>]*>/gi)) {
        const srcM = m[0].match(/src=["']([^"']+)["']/i);
        if (srcM?.[1] && !srcM[1].startsWith("data:")) {
          candidates.push(srcM[1]);
        }
      }
      // Hledáme apple-touch-icon / icon
      for (const m of html.matchAll(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]*>/gi)) {
        const hrefM = m[0].match(/href=["']([^"']+)["']/i);
        if (hrefM?.[1]) candidates.push(hrefM[1]);
      }

      for (const raw of candidates.slice(0, 4)) {
        try {
          const abs = new URL(raw, base).toString();
          const saved = await fetchImageToLocal(abs, c.slug);
          if (saved) return saved;
        } catch {
          // ignore invalid url
        }
      }
    }
  } catch {
    // fallback below
  }

  // 3. Fallback: Google high-res favicon (sz=256)
  try {
    const host = new URL(c.storeUrl).hostname;
    const gUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=256`;
    return await fetchImageToLocal(gUrl, c.slug);
  } catch {
    return null;
  }
}

async function run() {
  console.log(`🚀 Spouštím import ${AFFIAL_CAMPAIGNS.length} schválených českých kampaní z Affial.com...`);

  const [existingOffers, categories] = await Promise.all([
    prisma.offer.findMany({ select: { slug: true, trackingSlug: true } }),
    prisma.category.findMany({ select: { id: true, slug: true } }),
  ]);

  const existingSlugs = new Set(existingOffers.map((o) => o.slug.toLowerCase()));
  const existingTracking = new Set(existingOffers.map((o) => o.trackingSlug.toLowerCase()));
  const categoryIdBySlug = new Map(categories.map((c) => [c.slug, c.id]));

  const toImport = AFFIAL_CAMPAIGNS.filter(
    (c) => !existingSlugs.has(c.slug) && !existingTracking.has(c.slug)
  );
  console.log(`🆕 Nových značek k importu: ${toImport.length} (již existující přeskočeny: ${AFFIAL_CAMPAIGNS.length - toImport.length})`);

  // Stažení log paralelně v dávkách po 10
  console.log("🖼️  Stahuji loga partnerů...");
  const logoMap = new Map<string, string | null>();
  for (let i = 0; i < toImport.length; i += 10) {
    const batch = toImport.slice(i, i + 10);
    await Promise.all(
      batch.map(async (c) => {
        const localLogo = await resolveAndDownloadLogo(c);
        logoMap.set(c.slug, localLogo);
      })
    );
  }
  const downloadedLogos = [...logoMap.values()].filter(Boolean).length;
  console.log(`✅ Staženo log: ${downloadedLogos} / ${toImport.length}`);

  let importedOffers = 0;
  let importedPromos = 0;
  let importedFaqs = 0;
  const noCouponSlugs: string[] = [];

  for (const c of toImport) {
    if (!c.couponsAllowed) noCouponSlugs.push(c.slug);

    const categoryId = categoryIdBySlug.get(c.categorySlug);
    if (!categoryId) {
      console.warn(`⚠️ Nenalezena kategorie ${c.categorySlug} pro ${c.name}`);
      continue;
    }

    const affiliateUrl = buildAffialTrackingUrl(
      c.aBid,
      undefined,
      c.useDestUrl ? c.storeUrl : undefined
    );

    const isRange = c.commissionMinPct !== undefined && c.commissionMinPct !== c.commissionPct;
    const partnerRateBase = isRange
      ? `${formatNumberCz(c.commissionMinPct!)}–${formatNumberCz(c.commissionPct)} %`
      : `${formatNumberCz(c.commissionPct)} %`;
    const partnerCommissionRate = `${partnerRateBase} (${c.cookieDays} dní cookie)`;

    const halfPct = Math.round((c.commissionPct / 2) * 100) / 100;
    const userCashbackLabel = c.cashbackAllowed
      ? isRange
        ? `Cashback až ${formatNumberCz(halfPct)} %`
        : `Cashback ${formatNumberCz(halfPct)} %`
      : null;

    const promoCode = c.couponsAllowed && c.promoCode ? c.promoCode : null;
    const promoCodeNote = c.couponsAllowed && c.promoCodeNote ? c.promoCodeNote : null;

    const catLabel = getCategoryCzechLabel(c.categorySlug);
    const shortDescription =
      c.cashbackAllowed && userCashbackLabel
        ? `${c.intro.replace(/\.$/, "")}. Nakupujte přes ZISKLY a získejte ${userCashbackLabel.toLowerCase()}.`.slice(0, 260)
        : c.couponsAllowed
          ? `${c.intro.replace(/\.$/, "")}. Ověřené akce a slevy na ZISKLY.cz.`.slice(0, 260)
          : `${c.intro.replace(/\.$/, "")}. Přehled nabídky a aktuálních akcí na ZISKLY.cz.`.slice(0, 260);

    const extraParagraph = c.extra ? `\n\n${c.extra}` : "";
    const howToSection = c.cashbackAllowed
      ? `\n\n### Jak získat ${userCashbackLabel} na ${c.name}\n1. Přihlaste se ke svému účtu na **ZISKLY.cz** (registrace je zdarma se vstupním bonusem +50 Kč).\n2. Proklikněte se na ${c.name} přes tlačítko na této stránce a dokončete nákup v jednom okně prohlížeče.\n3. Po schválení objednávky vám připíšeme **${userCashbackLabel}** přímo do vaší ZISKLY peněženky (výplata od 250 Kč na český bankovní účet).`
      : c.couponsAllowed
        ? `\n\n### Jak ušetřit při nákupu na ${c.name}\n1. Přejděte na ${c.name} přes ověřené tlačítko na této stránce.\n2. Využijte aktuální sezónní akce, slevy nebo ověřené promo nabídky.`
        : `\n\n### Jak nakoupit na ${c.name}\n1. Přejděte přímo do oficiálního e-shopu ${c.name} přes tlačítko na této stránce.\n2. Prohlédněte si aktuální sortiment, parametry produktů a aktuální akce přímo u výrobce.`;

    const description = `**${c.name}** — ${c.intro}${extraParagraph}${howToSection}`;

    const bonus =
      c.cashbackAllowed && userCashbackLabel
        ? promoCode
          ? `${userCashbackLabel} + kód ${promoCode}`
          : `${userCashbackLabel} z nákupu`
        : promoCode
          ? `Slevový kód ${promoCode}`
          : c.couponsAllowed
            ? "Ověřené akce a slevy"
            : "Oficiální nabídky a recenze";

    const bonusDescription = c.cashbackAllowed
      ? `Nakupujte na ${c.name} přes ZISKLY.cz a získejte ${userCashbackLabel?.toLowerCase()} zpět do peněženky.`
      : `Objevte oficiální nabídku a aktuální akce partnera ${c.name}.`;

    const requirements = c.cashbackAllowed
      ? [
          `Přihlásit se do účtu ZISKLY.cz před proklikem na ${c.name}.`,
          `Povolit cookies (měřicí okno ${c.cookieDays} dní) a vypnout AdBlock.`,
          "Dokončit objednávku v témže okně prohlížeče bez použití neověřených externích kódů.",
        ]
      : [
          `Prokliknout se na ${c.name} přes ověřený odkaz na ZISKLY.cz.`,
          "Zkontrolovat aktuální dostupnost a podmínky akce přímo v e-shopu.",
        ];

    const pros = [
      c.cashbackAllowed
        ? `${userCashbackLabel} zpět do ZISKLY peněženky.`
        : `Ověřený partner v kategorii ${catLabel}.`,
      `Délka měřicího cookie okna ${c.cookieDays} dní.`,
    ];
    if (promoCode) {
      pros.push(`Ověřený slevový kód ${promoCode} přímo od partnera.`);
    }

    const cons = !c.cashbackAllowed
      ? ["Inzerent neumožňuje cashback — stránka slouží pro přehled oficiální nabídky a akcí."]
      : ["Cashback se standardně schvaluje až po uplynutí lhůty pro vrácení zboží."];

    const basePriority = computeOfferPriority({
      slug: c.slug,
      partnerCommissionRate: partnerRateBase,
      cashbackAllowed: c.cashbackAllowed,
      promoCode,
      hasPromos: Boolean(promoCode),
      rating: c.featured ? 4.8 : 4.6,
    });
    const priority = c.customPriority ?? basePriority;
    const featured = Boolean(c.featured);

    const seoTitle =
      c.cashbackAllowed && userCashbackLabel
        ? c.couponsAllowed
          ? `${c.name} – ${userCashbackLabel} a slevové kódy 2026`
          : `${c.name} – ${userCashbackLabel} a ověřené akce 2026`
        : c.couponsAllowed
          ? `${c.name} – Slevové kódy a ověřené akce 2026`
          : `${c.name} – Recenze, přehled nabídky a akce 2026`;

    const seoDescription =
      c.cashbackAllowed && userCashbackLabel
        ? c.couponsAllowed
          ? `Získejte ${userCashbackLabel.toLowerCase()} a ověřené slevy na ${c.name} přes ZISKLY.cz. Registrace zdarma se vstupním bonusem +50 Kč.`
          : `Nakupujte na ${c.name} přes ZISKLY.cz a získejte ${userCashbackLabel.toLowerCase()} zpět na účet. Registrace zdarma se vstupním bonusem +50 Kč.`
        : c.couponsAllowed
          ? `Aktuální slevové kódy, výprodeje a ověřené akce pro ${c.name} na ZISKLY.cz.`
          : `Přehled nabídky, zkušeností a oficiálních akcí e-shopu ${c.name} na ZISKLY.cz.`;

    const faqs = [
      {
        question: c.cashbackAllowed
          ? `Jak vysoký je cashback na ${c.name}?`
          : `Nabízí ${c.name} cashback na ZISKLY.cz?`,
        answer: c.cashbackAllowed
          ? `Při nákupu přes ZISKLY.cz získáte ${userCashbackLabel?.toLowerCase()} z hodnoty schválené objednávky přímo do své ZISKLY peněženky.`
          : `E-shop ${c.name} aktuálně cashback neumožňuje. Přes ZISKLY.cz ale můžete sledovat jeho oficiální nabídky a aktuální akce.`,
        order: 1,
      },
      {
        question: `Jak dlouho platí měřicí cookie u ${c.name}?`,
        answer: `Měřicí cookie okno u ${c.name} je ${c.cookieDays} dní od prokliku ze ZISKLY.cz. Pro jistotu správného připsání doporučujeme dokončit objednávku ihned po prokliku.`,
        order: 2,
      },
      c.couponsAllowed
        ? {
            question: `Jak uplatnit slevu na ${c.name}?`,
            answer: promoCode
              ? `Zkopírujte ověřený slevový kód ${promoCode} z této stránky, proklikněte se na ${c.name} a vložte kód v nákupním košíku před dokončením objednávky.`
              : `Proklikněte se na ${c.name} přes ZISKLY.cz a využijte aktuální sezónní slevy a ověřené akční nabídky.`,
            order: 3,
          }
        : {
            question: `Jak funguje nákup na ${c.name} přes ZISKLY.cz?`,
            answer: c.cashbackAllowed
              ? `Přihlaste se zdarma na ZISKLY.cz, klikněte na tlačítko „Přejít na ${c.name}“ a běžně nakupte. Po potvrzení objednávky se vám cashback připíše do peněženky.`
              : `Proklikem přes tlačítko na této stránce přejdete přímo na oficiální web ${c.name}, kde si můžete prohlédnout aktuální nabídku a podmínky doručení.`,
            order: 3,
          },
    ];

    const created = await prisma.offer.create({
      data: {
        slug: c.slug,
        name: c.name,
        shortDescription,
        description,
        categoryId,
        logo: logoMap.get(c.slug) ?? null,
        bonus,
        bonusDescription,
        promoCode,
        promoCodeNote,
        ctaLabel: `Přejít na ${c.name}`,
        requirements,
        pros,
        cons,
        referralUrl: c.storeUrl,
        affiliateUrl,
        trackingSlug: c.slug,
        partnerNetwork: "affial",
        cashbackAllowed: c.cashbackAllowed,
        partnerCommissionRate,
        cashbackSharePct: c.cashbackAllowed ? 50 : null,
        userCashbackLabel,
        rating: featured ? 4.8 : 4.6,
        priority,
        featured,
        active: true,
        verified: true,
        lastVerifiedAt: new Date(),
        seoTitle,
        seoDescription,
        faq: { create: faqs },
      },
      select: { id: true },
    });

    importedOffers++;
    importedFaqs += faqs.length;

    if (promoCode) {
      const promoSlug = `affial-${c.slug}-${promoCode.toLowerCase()}`;
      await prisma.offerPromo.upsert({
        where: { trackingSlug: promoSlug },
        update: {
          title: promoCodeNote || `Slevový kód ${promoCode} na ${c.name}`,
          badge: c.promoBadge || "Slevový kód",
          code: promoCode,
          affiliateUrl,
          active: true,
        },
        create: {
          offerId: created.id,
          trackingSlug: promoSlug,
          title: promoCodeNote || `Slevový kód ${promoCode} na ${c.name}`,
          badge: c.promoBadge || "Slevový kód",
          code: promoCode,
          affiliateUrl,
          active: true,
          order: 10,
        },
      });
      importedPromos++;
    }
  }

  console.log(`\n🎉 HOTOVO!`);
  console.log(`   Nových Affial nabídek v DB: ${importedOffers}`);
  console.log(`   Staženo log: ${downloadedLogos}`);
  console.log(`   Vytvořeno FAQ: ${importedFaqs}`);
  console.log(`   Importováno slevových kódů: ${importedPromos}`);
  console.log(`   Slugs bez kupónů (NO_COUPON_OFFER_SLUGS): ${JSON.stringify(noCouponSlugs)}`);

  fs.writeFileSync(
    "/Users/adammacha/.gemini/antigravity/brain/5df4c740-7c1d-4a2c-bf77-02344aa3df06/scratch/affial_imported.json",
    JSON.stringify({
      importedOffers,
      importedPromos,
      importedFaqs,
      noCouponSlugs,
      logos: Object.fromEntries(logoMap),
    }, null, 2)
  );
}

run()
  .catch((err) => {
    console.error("❌ Chyba při importu Affial:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
