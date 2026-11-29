import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ClaimForm } from "@/components/claim-form";
import { Faq } from "@/components/faq";
import { buildCanonical } from "@/lib/seo";

const canonical = buildCanonical("/reklamace");

export const metadata: Metadata = {
  title: "Reklamace chybějícího cashbacku",
  description:
    "Nepřipsala se vám odměna z nákupu do 24 hodin? Nahlaste chybějící objednávku přes formulář reklamace cashbacku na BONUSLY a my ji prověříme u partnerské sítě.",
  alternates: { canonical },
};

const claimFaqs = [
  {
    question: "Kdy mohu podat reklamaci chybějícího cashbacku?",
    answer:
      "Většina transakcí se v peněžence objeví do 30–60 minut, u některých e-shopů až do 24 hodin. Pokud objednávku nevidíte ani po 24 hodinách od nákupu, podejte reklamaci (nejpozději do 60 dnů od nákupu).",
  },
  {
    question: "Jak dlouho trvá vyřízení reklamace?",
    answer:
      "Vaši reklamaci předáme partnerské affiliate síti (eHUB / CJ) k dohledání u e-shopu. Standardní doba vyjádření e-shopu bývá 2 až 6 týdnů. Stav průběžně uvidíte přímo na této stránce.",
  },
  {
    question: "Co nejčastěji způsobí, že se cashback nepřipíše automaticky?",
    answer:
      "Nejčastěji jde o zapnutý AdBlock / blokátor sledování, odmítnuté marketingové cookies na webu e-shopu, dokončení nákupu v mobilní aplikaci obchodu nebo použití cizího slevového kódu mimo BONUSLY.",
  },
];

export default async function ReklamacePage() {
  const session = await auth();

  const [offers, userClaims] = await Promise.all([
    session?.user?.id
      ? prisma.offer.findMany({
          where: { active: true, cashbackAllowed: true },
          select: { id: true, name: true, userCashbackLabel: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    session?.user?.id
      ? prisma.cashbackClaim.findMany({
          where: { userId: session.user.id },
          orderBy: { createdAt: "desc" },
          take: 25,
          include: { offer: { select: { name: true, slug: true } } },
        })
      : Promise.resolve([]),
  ]);

  const serializedClaims = userClaims.map((c) => ({
    id: c.id,
    orderNumber: c.orderNumber,
    orderDate: c.orderDate.toISOString(),
    orderAmount: c.orderAmount,
    status: c.status,
    adminNote: c.adminNote,
    createdAt: c.createdAt.toISOString(),
    offer: c.offer,
  }));

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <Breadcrumbs
        items={[
          { label: "Moje peněženka", href: "/dashboard" },
          { label: "Reklamace cashbacku" },
        ]}
      />

      <header className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-bold text-amber-300 mb-3">
          <span aria-hidden="true">🛡️</span> Podpora & dohledání odměny
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
          Reklamace chybějícího cashbacku
        </h1>
        <p className="mt-2.5 text-base text-slate-600 leading-relaxed">
          Nakoupili jste přihlášeni přes BONUSLY a odměna se ani po 24 hodinách neobjevila mezi
          čekajícími transakcemi? Napište nám údaje o objednávce a prověříme ji přímo s partnerem.
        </p>
      </header>

      {!session?.user?.id ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
          <span className="text-4xl block" aria-hidden="true">🔐</span>
          <h2 className="text-xl font-extrabold text-navy">
            Pro podání reklamace se prosím přihlaste
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Reklamaci musíme spárovat s vaší BONUSLY peněženkou, abychom vám dohledanou odměnu mohli
            připsat na správný účet.
          </p>
          <div className="pt-2">
            <Link
              href="/prihlaseni?callbackUrl=/reklamace"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-green px-6 py-3 text-sm font-bold text-navy hover:bg-green-light transition-colors shadow-md shadow-green/20"
            >
              Přihlásit se do peněženky →
            </Link>
          </div>
        </div>
      ) : (
        <ClaimForm offers={offers} initialClaims={serializedClaims} />
      )}

      <div className="mt-14">
        <Faq items={claimFaqs} title="Časté dotazy k reklamaci cashbacku" />
      </div>
    </div>
  );
}
