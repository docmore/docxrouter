/**
 * 子路径部署常量。
 *
 * Next.js 会自动给 <Link>、路由、/_next 静态资源加 basePath 前缀，
 * 但原生 <img src>、手动 fetch("/api/...") 不会。这里的 BASE_PATH
 * 在构建时内联（NEXT_PUBLIC_*），前端可直接拼接使用。
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** 文档解析 API 入口（带 basePath 前缀） */
export const PARSE_API = `${BASE_PATH}/api/parse`;