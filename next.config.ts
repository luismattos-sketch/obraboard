import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["@react-pdf/renderer"],
  // Foto da parada (≤ 2 MB, já reduzida no aparelho) vai por server action.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // O logo do RDO é lido do disco em runtime; sem isto o trace da Vercel não o inclui.
  outputFileTracingIncludes: { "/api/rdo/*": ["./public/frentia-logo-pdf.png"] },
  async headers() {
    return [
      {
        // Todas as rotas: sem iframe (clickjacking) e Referer só com a origem para outros sites.
        // A página /t/ (link secreto) mantém o <meta name="referrer" content="no-referrer">.
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Item 10.3: service worker dos lembretes sempre atualizado.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      {
        // Reforço do meta da página do encarregado: o token na URL nunca vai no Referer.
        source: "/t/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default nextConfig;
