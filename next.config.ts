import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Builds a fully static site into ./out, so it can be hosted anywhere
  // (GitHub Pages, Netlify, Vercel, any static host).
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
