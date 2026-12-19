BEGIN;

ALTER TABLE "reward_grants"
  ADD COLUMN "voucher_email_started_at" TIMESTAMPTZ(3),
  ADD COLUMN "voucher_email_sent_at" TIMESTAMPTZ(3);

-- Giữ ID của định nghĩa và tồn kho để các quà đã trao tiếp tục thuộc đúng phần thưởng.
UPDATE "reward_definitions"
SET "config_version" = '2026.12.19-v4',
    "code_mode" = CASE WHEN "is_free" THEN 'UNIQUE' ELSE "code_mode" END,
    "conditions" = CASE
      WHEN "is_free" THEN 'Dịch vụ 3 tháng, không bắt buộc mua thêm để nhận. Tối đa 1 quà FREE mỗi tài khoản trong toàn sự kiện. Áp dụng voucher trên Portal InterData theo hướng dẫn trong email. Không tự động gia hạn có phí.'
      ELSE replace("conditions", ' Mã riêng, dùng một lần.', '')
    END
WHERE "config_version" = '2026.12.17-v3';

UPDATE "campaigns" SET "config_version" = '2026.12.19-v4'
WHERE "config_version" = '2026.12.17-v3';

COMMIT;
