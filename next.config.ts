import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 子路径部署（如 https://beeocr.com/docxrouter/）：构建时通过 NEXT_PUBLIC_BASE_PATH 注入。
  // 本地开发不设置该变量时为空，行为不变。
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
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
