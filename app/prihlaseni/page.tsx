import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import Link from "next/link";
import { auth, isGoogleAuthConfigured, signIn } from "@/auth";
import { Breadcrumbs } from "@/components/breadcrumbs";
import {
  getMinCashoutAmount,
  REFERRAL_BONUS_AMOUNT,
  REFERRAL_BONUS_THRESHOLD,
  REFERRAL_COOKIE_NAME,
  WELCOME_BONUS_AMOUNT,
  WELCOME_BONUS_THRESHOLD,
} from "@/lib/rewards";

export const metadata: Metadata = {
  title: "Přihlášení a registrace (+50 Kč vstupní bonus)",
  description:
    "Přihlaste se do BONUSLY, získejte vstupní bonus +50 Kč do peněženky a 50 % z naší provize zpět u více než 330 českých e-shopů.",
  robots: { index: false, follow: false },
};

interface Props {
  searchParams: Promise<{ callbackUrl?: string; error?: string; ref?: string }>;
}

export default async function PrihlaseniPage({ searchParams }: Props) {
  const session = await auth();
  const { callbackUrl = "/dashboard", error, ref } = await searchParams;
  const cookieStore = await cookies();
  const activeRefCode = (ref || cookieStore.get(REFERRAL_COOKIE_NAME)?.value || "").trim().toUpperCase();
  const minCashout = getMinCashoutAmount();
  const showDemoLogin =
    process.env.ENABLE_DEMO_LOGIN === "true" || process.env.NODE_ENV !== "production";

  if (session?.user) {
    redirect(callbackUrl);
  }

  async function handleGoogleLogin(formData: FormData) {
    "use server";
    const targetUrl = (formData.get("callbackUrl") as string) || "/dashboard";
    await signIn("google", { redirectTo: targetUrl });
  }

  async function handleMagicLink(formData: FormData) {
    "use server";
    const email = formData.get("email") as string;
    const targetUrl = (formData.get("callbackUrl") as string) || "/dashboard";
    await signIn("resend", { email, redirectTo: targetUrl });
  }

  async function handleQuickLogin(formData: FormData) {
    "use server";
    if (process.env.ENABLE_DEMO_LOGIN !== "true" && process.env.NODE_ENV === "production") {
      return;
    }
    const email = formData.get("email") as string;
    const targetUrl = (formData.get("callbackUrl") as string) || "/dashboard";
    await signIn("credentials", { email, redirectTo: targetUrl });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <Breadcrumbs items={[{ label: "Přihlášení" }]} />

      <div className="mx-auto max-w-md">
        <div className="text-center mb-7">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3.5 py-1 text-xs font-extrabold text-amber-300 shadow-sm mb-4">
            <span aria-hidden="true">🎁</span> +{WELCOME_BONUS_AMOUNT} Kč VSTUPNÍ BONUS K NOVÉMU ÚČTU
          </div>
          <h1 className="text-3xl font-extrabold text-navy tracking-tight">Vítej v BONUSLY</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Založ si zdarma BONUSLY peněženku během 20 sekund, získej{" "}
            <strong className="text-navy">+{WELCOME_BONUS_AMOUNT} Kč vstupní bonus</strong> a vracej si
            50 % provize z nákupů u více než 330 e-shopů.
          </p>
        </div>

        {activeRefCode && (
          <div className="mb-5 rounded-xl bg-emerald-50 border border-emerald-300/80 p-4 text-xs sm:text-sm text-emerald-950 flex items-start gap-2.5">
            <span aria-hidden="true" className="text-lg shrink-0">🤝</span>
            <p className="leading-relaxed">
              <strong>Pozvánka od kamaráda je aktivní ({activeRefCode}):</strong> jakmile z nákupů
              nasbíráš {REFERRAL_BONUS_THRESHOLD} Kč schváleného cashbacku, připíšeme ti navíc{" "}
              <strong className="text-emerald-800">+{REFERRAL_BONUS_AMOUNT} Kč</strong> (celkem budeš mít
              v peněžence min. 200 Kč) a odemkneš bonus i svému kamarádovi!
            </p>
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-start gap-2">
            <span className="text-red-500 font-bold">⚠️</span>
            <span>Při přihlašování došlo k chybě. Zkontrolujte zadaný e-mail a zkuste to prosím znovu.</span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {/* 1-Click Google OAuth */}
          {isGoogleAuthConfigured && (
            <>
              <form action={handleGoogleLogin}>
                <input type="hidden" name="callbackUrl" value={callbackUrl} />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-bold text-navy hover:bg-slate-50 hover:border-slate-400 transition-all shadow-xs cursor-pointer"
                >
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.3v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.6l4 3.1c.94-2.84 3.58-4.95 6.7-4.95Z"
                    />
                  </svg>
                  <span>Pokračovat přes Google (1 klik)</span>
                </button>
              </form>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-3 text-slate-400 font-medium">nebo e-mailem</span>
                </div>
              </div>
            </>
          )}

          {/* Magic Link Form */}
          <form action={handleMagicLink} className="space-y-4">
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-navy mb-1.5">
                Váš e-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                placeholder="jan.novak@email.cz"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-navy placeholder:text-slate-400 focus:border-green focus:bg-white focus:outline-none focus:ring-2 focus:ring-green/20 transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-green px-5 py-3.5 text-sm font-bold text-navy hover:bg-green-light transition-all shadow-md shadow-green/20 hover:shadow-lg cursor-pointer"
            >
              <span>Poslat přihlašovací odkaz (Magic Link)</span>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </form>

          {showDemoLogin && (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-3 text-slate-400 font-medium">nebo testovací režim</span>
                </div>
              </div>

              <form action={handleQuickLogin}>
                <input type="hidden" name="callbackUrl" value={callbackUrl} />
                <input type="hidden" name="email" value="uzivatel@bonusly.cz" />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-navy transition-colors cursor-pointer"
                >
                  <span>⚡ Vyzkoušet demo účet (uzivatel@bonusly.cz)</span>
                </button>
              </form>
            </>
          )}

          {/* Value Props */}
          <div className="mt-7 pt-6 border-t border-slate-100 space-y-2.5 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <span className="text-green-dark font-bold">✓</span>
              <span>
                <strong className="text-navy">+{WELCOME_BONUS_AMOUNT} Kč vstupní bonus</strong> — uvolní
                se k výplatě hned po získání prvních {WELCOME_BONUS_THRESHOLD} Kč schváleného cashbacku
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-dark font-bold">✓</span>
              <span>
                <strong className="text-navy">Výplata na účet už od {minCashout.toLocaleString("cs-CZ")} Kč</strong>{" "}
                zcela zdarma a bez poplatků
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-dark font-bold">✓</span>
              <span>
                <strong className="text-navy">+{REFERRAL_BONUS_AMOUNT} Kč za každého pozvaného kamaráda</strong>{" "}
                přes tvůj unikátní odkaz v peněžence
              </span>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Přihlášením souhlasíte s našimi{" "}
          <Link href="/podminky" className="text-slate-600 hover:text-navy underline">
            obchodními podmínkami
          </Link>{" "}
          a{" "}
          <Link href="/ochrana-soukromi" className="text-slate-600 hover:text-navy underline">
            ochranou soukromí
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
