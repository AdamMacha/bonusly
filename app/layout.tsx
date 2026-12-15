import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Navbar } from "@/components/navbar";
import { ChristmasBanner } from "@/components/christmas-banner";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { Footer } from "@/components/footer";
import { GaTracker } from "@/components/ga-tracker";
import { GuestCashbackInterstitial } from "@/components/guest-cashback-interstitial";
import { ReferralTracker } from "@/components/referral-tracker";
import { GA_MEASUREMENT_ID, GTM_CONTAINER_ID } from "@/lib/analytics";
import { getBaseUrl } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const baseUrl = getBaseUrl();

export const viewport: Viewport = {
  themeColor: "#0B1220",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// DŮLEŽITÉ: V root layoutu NENASTAVUJEME alternates.canonical ani openGraph.url,
// aby je nedědily podstránky (/podminky, /hledani, 404 aj.). Každá stránka si je nastavuje sama.
export const metadata: Metadata = {
  title: {
    default: "ZISKLY — Ověřené bonusy, slevové kódy a investice",
    template: "%s | ZISKLY",
  },
  description:
    "Porovnáváme nejvýhodnější bankovní bonusy, investiční platformy, pojištění, energie, ověřené slevové kódy a možnosti extra příjmu v ČR.",
  keywords: [
    "bonusy za registraci",
    "slevové kódy 2026",
    "bankovní účty s bonusem",
    "investiční platformy srovnání",
    "extra příjem",
    "akce a kupóny",
  ],
  metadataBase: new URL(baseUrl),
  icons: {
    icon: [
      { url: "/favicon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "cs_CZ",
    siteName: "ZISKLY",
  },
  twitter: {
    card: "summary_large_image",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "finance",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Script id="google-tag-init" strategy="beforeInteractive">
          {`(function(){
  try {
    if (!navigator.webdriver) {
      var sec = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = 'ziskly_h=1; Path=/; Max-Age=86400; SameSite=Lax' + sec;
    }
  } catch (e) {}
  var isAdmin = window.location.pathname === '/admin' || window.location.pathname.indexOf('/admin/') === 0;
  window['ga-disable-${GA_MEASUREMENT_ID}'] = isAdmin;
  if (isAdmin) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function(){window.dataLayer.push(arguments);};
  window.gtag('js', new Date());
  window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}';
  var f = document.getElementsByTagName('script')[0];
  if (f && f.parentNode) f.parentNode.insertBefore(s, f);
  else document.head.appendChild(s);
})();`}
        </Script>
        <Script
          id="trustpilot-widget-script"
          src="https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js"
          strategy="afterInteractive"
        />
        <GaTracker />
        <GuestCashbackInterstitial />
        <ReferralTracker />
        <Navbar />
        <ChristmasBanner />
        <main className="flex-1 bg-white">{children}</main>
        <div className="pb-20 md:pb-0 bg-navy">
          <Footer />
        </div>
        <MobileBottomNav />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
