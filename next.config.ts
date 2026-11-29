import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @ts-ignore
  allowedDevOrigins: ['cs-academy.duckdns.org'],
  // stray package-lock.json files in parent folders otherwise make Turbopack pick the wrong root
  turbopack: { root: __dirname },
};

export default nextConfig;
