import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  experimental: {
    staticGenerationRetryCount: 3,
    staticGenerationMaxConcurrency: 4,
    staticGenerationMinPagesPerWorker: 50,
  },
  images: {
    unoptimized: true,
    dangerouslyAllowSVG: true,
    contentDispositionType: "inline",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/logos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/blog/:file(.+\\.(?:jpg|jpeg|png|webp|avif|svg))",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.ziskly.cz" }],
        destination: "https://ziskly.cz/:path*",
        permanent: true,
      },
      {
        source: "/:path((?!api/webhooks).*)",
        has: [{ type: "host", value: "bonusly.cz" }],
        destination: "https://ziskly.cz/:path",
        permanent: true,
      },
      {
        source: "/:path((?!api/webhooks).*)",
        has: [{ type: "host", value: "www.bonusly.cz" }],
        destination: "https://ziskly.cz/:path",
        permanent: true,
      },
      {
        source: "/kategorie/karty",
        destination: "/kategorie/banky",
        permanent: true,
      },
      {
        source: "/kategorie/privydelek",
        destination: "/kategorie/extra-prijem",
        permanent: true,
      },
      {
        source: "/slevove-kody",
        destination: "/akce-a-kupony",
        permanent: true,
      },
      {
        source: "/slevove-kupony",
        destination: "/akce-a-kupony",
        permanent: true,
      },
      {
        source: "/kupony",
        destination: "/akce-a-kupony",
        permanent: true,
      },
      {
        source: "/akce",
        destination: "/akce-a-kupony",
        permanent: true,
      },
      {
        source: "/nabidky/mbank-sporici-ucet",
        destination: "/nabidky/mbank",
        permanent: true,
      },
      {
        source: "/blog/jak-si-vydelat-na-gta-6-diky-bonusly",
        destination: "/blog/jak-si-vydelat-na-gta-6-diky-ziskly",
        permanent: true,
      },
      {
        source: "/blog/jak-si-privydelat-na-dovolenou-v-teple-diky-bonusly",
        destination: "/blog/jak-si-privydelat-na-dovolenou-v-teple-diky-ziskly",
        permanent: true,
      },
      {
        source: "/blog/jak-si-privydelat-na-vanocni-darky-diky-bonusly",
        destination: "/blog/jak-si-privydelat-na-vanocni-darky-diky-ziskly",
        permanent: true,
      },
      {
        source: "/blog/cashback-na-vanocni-darky-2026-bonusly",
        destination: "/blog/cashback-na-vanocni-darky-2026-ziskly",
        permanent: true,
      },
      {
        source: "/blog/srovnani-cashback-portalu-2026-tipli-plna-penezenka-bonusly",
        destination: "/blog/srovnani-cashback-portalu-2026-tipli-plna-penezenka-ziskly",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
