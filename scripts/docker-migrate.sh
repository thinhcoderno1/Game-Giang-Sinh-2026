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
# Tạo admin OWNER đầu tiên (tùy chọn): đặt ADMIN_BOOTSTRAP_USERNAME + ADMIN_PASSWORD (Secret, ≥12 ký tự).
# Bắt buộc có ADMIN_PASSWORD để mật khẩu KHÔNG bị sinh ngẫu nhiên và in ra log deploy. Đã tồn tại → bỏ qua.
if [ -n "${ADMIN_BOOTSTRAP_USERNAME:-}" ]; then
  if [ -z "${ADMIN_PASSWORD:-}" ]; then
    echo "[migrate] Bỏ qua tạo admin: thiếu ADMIN_PASSWORD" >&2
  else
    echo "[migrate] Tạo admin OWNER ${ADMIN_BOOTSTRAP_USERNAME} nếu chưa có..."
    pnpm admin:create --username "${ADMIN_BOOTSTRAP_USERNAME}" --role OWNER --skip-existing
  fi
fi
echo "[migrate] Hoàn tất."
