-- Quyết định người quản lý (17/12/2026): mở chơi ngay khi Admin kích hoạt, không chờ 18/12.
-- Chỉ dời mốc bắt đầu 00:00 18/12 → 00:00 17/12 (GMT+7). Ngày kết thúc giữ nguyên (hết 25/12). Không xóa dữ liệu.
UPDATE "campaigns"
SET "start_at" = TIMESTAMPTZ '2026-12-16 17:00:00+00'
WHERE "start_at" = TIMESTAMPTZ '2026-12-17 17:00:00+00';
