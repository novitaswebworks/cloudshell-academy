import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @ts-ignore
  allowedDevOrigins: ['cs-academy.duckdns.org'],
  // stray package-lock.json files in parent folders otherwise make Turbopack pick the wrong root
  turbopack: { root: __dirname },
  // Lessons, course lists and step checks read src/content from disk at request time; ship it with every function
  outputFileTracingIncludes: {
    '/**': ['./src/content/**/*'],
  },
  // Basic hardening on every page: no framing by other sites (clickjacking), no MIME sniffing, less referrer leakage
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};

export default nextConfig;
