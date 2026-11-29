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
};

export default nextConfig;
