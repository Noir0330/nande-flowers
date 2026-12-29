import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  output: "standalone",
  images: { unoptimized: true },
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
};
export default nextConfig;
