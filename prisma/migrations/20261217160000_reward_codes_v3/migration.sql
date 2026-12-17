-- Quà v3 (17/12/2026): cách cấp mã theo từng quà + kho mã voucher. Chỉ thêm cột/bảng, không xóa dữ liệu.
ALTER TABLE "reward_definitions" ADD COLUMN "code_mode" TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE "reward_definitions" ADD CONSTRAINT "reward_definitions_code_mode_check" CHECK ("code_mode" IN ('SHARED', 'UNIQUE', 'NONE'));

CREATE TABLE "reward_codes" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "reward_code" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "assigned_grant_id" UUID,
    "assigned_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    CONSTRAINT "reward_codes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "reward_codes_mode_check" CHECK ("mode" IN ('SHARED', 'UNIQUE')),
    -- Mã chung không bao giờ gán cho một quà cụ thể; mã riêng gán tối đa 1 quà
    CONSTRAINT "reward_codes_shared_unassigned" CHECK ("mode" = 'UNIQUE' OR "assigned_grant_id" IS NULL),
    CONSTRAINT "reward_codes_code_format" CHECK ("code" ~ '^[A-Za-z0-9_-]{3,64}$')
);
CREATE UNIQUE INDEX "reward_codes_assigned_grant_id_key" ON "reward_codes"("assigned_grant_id");
CREATE UNIQUE INDEX "reward_codes_campaign_id_reward_code_code_key" ON "reward_codes"("campaign_id", "reward_code", "code");
CREATE INDEX "reward_codes_campaign_id_reward_code_mode_assigned_grant_id_idx" ON "reward_codes"("campaign_id", "reward_code", "mode", "assigned_grant_id");
-- Mỗi quà chỉ có tối đa 1 mã chung
CREATE UNIQUE INDEX "reward_codes_one_shared_per_reward" ON "reward_codes"("campaign_id", "reward_code") WHERE "mode" = 'SHARED';
ALTER TABLE "reward_codes" ADD CONSTRAINT "reward_codes_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reward_codes" ADD CONSTRAINT "reward_codes_assigned_grant_id_fkey" FOREIGN KEY ("assigned_grant_id") REFERENCES "reward_grants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
