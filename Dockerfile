# syntax=docker/dockerfile:1.7
# DATO Christmas Quest 2026 — image production (Next.js standalone) + image migrator.
# CHƯA ĐƯỢC BUILD THỬ trên máy phát triển (không có Docker). Kiểm tra trên staging/Coolify trước khi dùng.
#
#   docker build -t dato-quest:app --target runner .
#   docker build -t dato-quest:migrate --target migrator .
#
# Prisma 7 dùng query compiler WASM + @prisma/adapter-pg → không cần engine binary native.

ARG NODE_IMAGE=node:24-bookworm-slim
ARG PNPM_VERSION=10.34.9

# ---------- deps: cài dependency theo lockfile ----------
FROM ${NODE_IMAGE} AS deps
ARG PNPM_VERSION
WORKDIR /app
RUN npm install -g pnpm@${PNPM_VERSION} && npm cache clean --force
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# ---------- builder: prisma generate + next build ----------
FROM ${NODE_IMAGE} AS builder
ARG PNPM_VERSION
WORKDIR /app
RUN npm install -g pnpm@${PNPM_VERSION} && npm cache clean --force
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Biến GIẢ, KHÔNG BÍ MẬT, chỉ tồn tại trong stage build để `next build` không lỗi nếu có module đọc env khi thu thập trang.
# Các trang dùng getEnv đều render động lúc chạy; image runner KHÔNG kế thừa các ENV này.
ENV NEXT_TELEMETRY_DISABLED=1 \
    APP_ENV=development \
    APP_BASE_URL=http://localhost:3000 \
    DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build_placeholder \
    SESSION_SECRET=build-stage-only-not-a-secret-000000000000 \
    FRAUD_HASH_SECRET=build-stage-only-not-a-secret-111111111111 \
    ALLOW_MOCK_AUTH=false \
    EMAIL_TRANSPORT=none \
    DEV_TOOLS_ENABLED=false
RUN pnpm prisma generate && pnpm next build

# ---------- migrator: chạy migration + khởi tạo cấu hình chiến dịch (KHÔNG seed dev) ----------
FROM builder AS migrator
ENV APP_ENV=production
# Xóa các ENV giả của stage build; giá trị thật được truyền lúc chạy container
ENV APP_BASE_URL= DATABASE_URL= SESSION_SECRET= FRAUD_HASH_SECRET= EMAIL_TRANSPORT= ALLOW_MOCK_AUTH=false DEV_TOOLS_ENABLED=false
RUN chown -R node:node /app
USER node
CMD ["sh", "scripts/docker-migrate.sh"]

# ---------- runner: image chạy ứng dụng ----------
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# User không phải root (image node có sẵn user "node", uid 1000)
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
