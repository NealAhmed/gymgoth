import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

const isDev = process.env.NODE_ENV !== "production";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseIsLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(supabaseUrl);

// Other devices that may open the dev server: this PC's Wi-Fi/LAN addresses and Tailscale (*.ts.net) names.
const lanIps = Object.values(networkInterfaces()).flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal).map((n) => n!.address);
const devOrigins = [...lanIps, "*.ts.net", "**.ts.net"];

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Dev only: let your phone (same Wi-Fi or Tailscale) load the dev server's assets
  allowedDevOrigins: isDev ? devOrigins : [],
  partialPrefetching: true,
  // Coach character sheets (coaches/*.md) are read from disk at runtime; ship them with the server bundle
  outputFileTracingIncludes: { "/**": ["./coaches/**/*.md"] },
  experimental: {
    // Keeps Server Actions (e.g. logging a set at a gym with bad signal) pending and retries them when back online.
    useOffline: true,
    // Tailscale Serve forwards requests, so allow Server Actions from those hosts while developing
    ...(isDev ? { serverActions: { allowedOrigins: devOrigins } } : {}),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Local Supabase only listens on this PC; browsers reach it through the app (see lib/supabase/env.ts)
  async rewrites() {
    return supabaseIsLocal ? [{ source: "/supabase/:path*", destination: `${supabaseUrl.replace(/\/$/, "")}/:path*` }] : [];
  },
  // "/" just opens Today (a page that only redirects trips Cache Components' instant-navigation check)
  async redirects() {
    return [{ source: "/", destination: "/today", permanent: false }];
  },
  async headers() {
    return [{
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      ],
    }];
  },
};

export default nextConfig;
