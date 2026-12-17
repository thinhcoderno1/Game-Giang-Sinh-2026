#!/bin/sh
# Chạy trong container "migrator". An toàn cho production:
#  - prisma migrate deploy: chỉ áp migration chưa chạy, KHÔNG reset/xóa dữ liệu.
#  - campaign:init: tạo campaign DRAFT + định nghĩa quà + tồn kho NẾU CHƯA CÓ; không sửa dữ liệu đang chạy.
# TUYỆT ĐỐI không chạy seed dev (prisma/seed.ts) ở đây.
set -eu
if [ -z "${DATABASE_URL:-}" ]; then
  echo "[migrate] Thiếu DATABASE_URL" >&2
  exit 1
fi
echo "[migrate] prisma migrate deploy..."
pnpm prisma migrate deploy
echo "[migrate] campaign:init (idempotent)..."
pnpm campaign:init
echo "[migrate] Hoàn tất."
