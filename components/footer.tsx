import Link from "next/link";
import Image from "next/image";
import { SocialLinks } from "./social-links";
import { TrustpilotWidget } from "./trustpilot-widget";
import { CHROME_WEB_STORE_URL } from "@/lib/extension-config";

const footerLinks = {
  kategorie: [
    { href: "/kategorie/extra-prijem", label: "Extra příjem" },
    { href: "/kategorie/banky", label: "Banky & Účty" },
    { href: "/kategorie/finance", label: "Investice & Finance" },
    { href: "/kategorie/pojisteni-a-sluzby", label: "Energie, Pojištění & Tarify" },
    { href: "/kategorie/elektro", label: "Elektro & Apple" },
    { href: "/kategorie/dum-a-zahrada", label: "Dům, Zahrada & Auto" },
    { href: "/kategorie/nakupy-a-volny-cas", label: "Šperky, Sport & Děti" },
    { href: "/kategorie/moda-a-doplnky", label: "Móda & Doplňky" },
    { href: "/kategorie/krasa-a-zdravi", label: "Zdraví, Krása & Jídlo" },
    { href: "/kategorie/zvirata-a-darky", label: "Dárky, Zvířata & Ostatní" },
    { href: "/kategorie/bonusy", label: "Bonusy & Slevové kódy" },
  ],
  informace: [
    { href: "/nabidky", label: "Všechny nabídky" },
    { href: "/akce-a-kupony", label: "Akce a slevové kódy" },
    { href: "/doprava-zdarma", label: "Doprava zdarma v e-shopech" },
    { href: "/nastroje", label: "Finanční nástroje & kalkulačky" },
    { href: "/rozsireni", label: "Chrome rozšíření ZISKLY" },
    { href: "/vyzkum/index-bonusu-2026", label: "Index bonusů ČR 2026 (studie)" },
    { href: "/nastroje/hypotecni-kalkulacka", label: "Hypoteční kalkulačka 2026" },
    { href: "/kalkulacka-bonusu", label: "Kalkulačka bonusů 2026" },
    { href: "/jak-funguje-cashback", label: "Jak funguje cashback" },
    { href: "/reklamace", label: "Reklamace cashbacku" },
    { href: "/nejlepsi-bankovni-bonusy-2026", label: "Bankovní bonusy 2026" },
    { href: "/nejlepsi-sporici-ucty-2026", label: "Spořicí účty 2026" },
    { href: "/investicni-bonusy-2026", label: "Investiční bonusy 2026" },
    { href: "/srovnani-rychlych-pujcek-2026", label: "Srovnání rychlých půjček 2026" },
    { href: "/blog/mbank-mkonto-recenze-bonus-1000", label: "mBank mKonto + spoření 4,41 %" },
    { href: "/porovnani", label: "Srovnání nabídek" },
    { href: "/blog", label: "Blog & Magazín" },
  ],
  pravni: [
    { href: "/jak-hodnotime", label: "Jak hodnotíme nabídky" },
    { href: "/o-nas", label: "O ZISKLY & provozovatel" },
    { href: "/kontakt", label: "Kontakt" },
    { href: "/podminky", label: "Podmínky použití" },
    { href: "/ochrana-soukromi", label: "Ochrana soukromí (GDPR)" },
    { href: "/cookies", label: "Cookies" },
  ],
  oblibene: [
    { href: "/nabidky/allegro", label: "Allegro.cz" },
    { href: "/nabidky/samsung", label: "Samsung.cz" },
    { href: "/nabidky/adidas", label: "Adidas.cz" },
    { href: "/nabidky/lego", label: "LEGO.com" },
    { href: "/nabidky/lidl", label: "Lidl-shop.cz" },
    { href: "/nabidky/raiffeisenbank", label: "Raiffeisenbank" },
    { href: "/nabidky/eobuv", label: "eObuv.cz" },
    { href: "/nabidky/douglas", label: "Douglas.cz" },
    { href: "/nabidky/csob-pojistovna", label: "ČSOB Pojišťovna" },
    { href: "/nabidky/revolut", label: "Revolut" },
    { href: "/nabidky/vodafone", label: "Vodafone" },
    { href: "/nabidky/vivantis", label: "Vivantis.cz" },
    { href: "/nabidky/fielmann", label: "Fielmann.cz" },
  ],
};

export function Footer() {
  return (
    <footer className="bg-navy border-t border-white/5">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="inline-block transition-opacity hover:opacity-90"
            >
              <Image
                src="/logo-white.png"
                alt="ZISKLY"
                width={150}
                height={42}
                loading="lazy"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed">
              Porovnáváme ověřené bonusy, slevové kódy, investice, pojištění, energie a možnosti extra příjmu na jednom místě.
            </p>
            <div className="mt-5">
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                Sledujte nás
              </span>
              <SocialLinks />
            </div>
            <div className="mt-5">
              <a
                href={CHROME_WEB_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-green/35 bg-green/10 px-3.5 py-2 text-xs font-bold text-green-light hover:bg-green/20 transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <circle cx="12" cy="12" r="4" />
                  <path d="M21.17 8H12" />
                  <path d="M3.95 6.06 8.54 14" />
                  <path d="M10.88 21.94 15.46 14" />
                </svg>
                <span>ZISKLY Asistent v Chrome Store</span>
              </a>
            </div>
          </div>

          {/* Kategorie */}
          <div>
            <h2 className="text-sm font-semibold text-white mb-4">Kategorie nabídek</h2>
            <ul className="space-y-2">
              {footerLinks.kategorie.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-slate-400 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Informace */}
          <div>
            <h2 className="text-sm font-semibold text-white mb-4">Objevujte</h2>
            <ul className="space-y-2.5">
              {footerLinks.informace.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-slate-400 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Právní */}
          <div>
            <h2 className="text-sm font-semibold text-white mb-4">Právní</h2>
            <ul className="space-y-2.5">
              {footerLinks.pravni.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-slate-400 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Oblíbené nabídky (interní SEO prolinkování na TOP partnery) */}
        <div className="mt-10 pt-8 border-t border-white/5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Oblíbené nabídky & partneři
          </h2>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {footerLinks.oblibene.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-xs text-slate-400 hover:text-white transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Trustpilot Review Collector */}
        <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Ohodnoťte ZISKLY.cz na Trustpilotu
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Ušetřili jste s námi? Vaše recenze pomůže dalším uživatelům.
            </p>
          </div>
          <div className="rounded-xl bg-white px-4 py-2 w-full sm:w-auto sm:min-w-[260px]">
            <TrustpilotWidget />
          </div>
        </div>

        {/* Affiliate disclosure */}
        <div className="mt-8 pt-6 border-t border-white/5">
          <p className="text-xs text-slate-500 leading-relaxed max-w-3xl">
            ZISKLY může získat provizi, pokud nabídku využijete prostřednictvím některých našich partnerských odkazů. Pro uživatele se cena nabídky tímto nemění. Všechny informace na webu jsou pouze informativní a nepředstavují finanční ani investiční poradenství.
          </p>
        </div>

        {/* Copyright */}
        <div className="mt-6 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} ZISKLY. Všechna práva vyhrazena.
          </p>
          <p className="text-xs text-slate-500">
            Vývoj a tvorba webu:{" "}
            <a
              href="https://www.technologio.eu/"
              target="_blank"
              rel="noopener"
              className="font-medium text-slate-300 hover:text-green transition-colors"
            >
              Technologio
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
