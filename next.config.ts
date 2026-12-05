import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 部署到 Node 托管环境时由 build.sh 置 NEXT_STANDALONE=1，产出自包含的 server.js
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["sharp"],
};

export default nextConfig;
