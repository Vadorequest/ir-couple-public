import type { NextConfig } from "next";

const enDeveloppement = process.env.NODE_ENV === "development";

/**
 * Les documents se lisent dans le navigateur et n'en sortent pas. Cette politique le fait
 * respecter : la page ne peut se connecter qu'à son propre site. Le mode développement de Next a besoin
 * d'eval et d'une connexion ws.
 */
const politique = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${enDeveloppement ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self'",
  `connect-src 'self'${enDeveloppement ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/(.*)", headers: [{ key: "Content-Security-Policy", value: politique }] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
