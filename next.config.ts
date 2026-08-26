import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Allow access from this machine's current LAN address during development.
  // This only affects Next.js development assets and HMR.
  allowedDevOrigins: ["192.168.29.64"],
};

export default nextConfig;
