import Link from "next/link";
import Image from "next/image";
import { MobileNav } from "./mobile-nav";
import { NavbarCategoriesMenu } from "./navbar-categories-menu";
import { NavbarToolsMenu } from "./navbar-tools-menu";
import { Search } from "./search";
import { UserNav } from "./user-nav";

const navLinksBeforeTools = [
  { href: "/akce-a-kupony", label: "Akce & kupóny" },
  { href: "/kategorie/banky", label: "Banky" },
  { href: "/kategorie/finance", label: "Investice" },
];

const navLinksAfterTools = [
  { href: "/porovnani", label: "Srovnání" },
  { href: "/blog", label: "Blog" },
];

const mobileLinks = [
  { href: "/nabidky", label: "Všechny nabídky" },
  ...navLinksBeforeTools,
  ...navLinksAfterTools,
  { href: "/rozsireni", label: "Rozšíření do Chrome" },
  { href: "/jak-funguje-cashback", label: "Jak funguje cashback" },
];

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 bg-navy/95 backdrop-blur-md border-b border-white/5">
      <nav aria-label="Hlavní navigace" className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3 xl:gap-5">
            <Link
              href="/"
              className="flex shrink-0 items-center transition-opacity hover:opacity-90"
            >
              <Image
                src="/logo-white.png"
                alt="ZISKLY — domovská stránka"
                width={140}
                height={39}
                className="h-7 w-auto object-contain"
                preload
              />
            </Link>
            <div className="hidden lg:flex items-center gap-0.5">
              <NavbarCategoriesMenu />
              {navLinksBeforeTools.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="px-2 py-2 text-[13px] xl:text-sm text-slate-300 hover:text-white transition-colors rounded-lg hover:bg-white/5 whitespace-nowrap"
                >
                  {link.label}
                </Link>
              ))}
              <NavbarToolsMenu />
              {navLinksAfterTools.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="px-2 py-2 text-[13px] xl:text-sm text-slate-300 hover:text-white transition-colors rounded-lg hover:bg-white/5 whitespace-nowrap"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <Search />
            <UserNav />
            <Link
              href="/nabidky"
              className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-green px-3.5 py-2 text-sm font-semibold text-navy hover:bg-green-light transition-colors whitespace-nowrap"
            >
              Prozkoumat nabídky
            </Link>
            <MobileNav links={mobileLinks} />
          </div>
        </div>
      </nav>
    </header>
  );
}
