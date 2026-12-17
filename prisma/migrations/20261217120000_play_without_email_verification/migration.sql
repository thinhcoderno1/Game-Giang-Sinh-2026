-- Chơi không cần xác thực email (17/12/2026).
-- Chỉ CẬP NHẬT dữ liệu, không đổi cấu trúc, không xóa dữ liệu.
-- Tài khoản Game đăng ký bằng email trước thay đổi này (verified_at còn trống vì đang chờ xác thực email)
-- được KÍCH HOẠT để chơi. email_verified_at giữ nguyên: xác minh (Google) vẫn cần khi nhận quà / tính lượt mời.
UPDATE "users"
SET "verified_at" = "first_seen_at"
WHERE "verified_at" IS NULL
  AND "email" IS NOT NULL
  AND "account_status" = 'ACTIVE';
