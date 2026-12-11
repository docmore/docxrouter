# syntax=docker/dockerfile:1

# ---------- 依赖 ----------
FROM node:24-bookworm-slim AS deps
WORKDIR /app
# Node 24 自带的 corepack 在部分环境下签名校验会失败（corepack prepare 报
# "Cannot find matching keyid"）。这里先走 corepack，失败则回退到 npm 全局安装。
RUN corepack enable && corepack prepare pnpm@10.5.2 --activate \
    || (npm install -g pnpm@10.5.2 && pnpm --version)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ---------- 构建 ----------
FROM node:24-bookworm-slim AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.5.2 --activate \
    || (npm install -g pnpm@10.5.2 && pnpm --version)
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# 对外访问地址（构建期内联进产物）
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
# 子路径部署前缀（如 /docxrouter）；根路径部署传空字符串
# 注意：只在构建期生效，运行时再设环境变量无效。
ARG NEXT_PUBLIC_BASE_PATH=/docxrouter
ENV NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH}
# 产出自包含 standalone server，运行阶段不需要 node_modules
ENV NEXT_STANDALONE=1
RUN pnpm run build

# ---------- 运行 ----------
FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
