-- CreateEnum
CREATE TYPE "CampaignState" AS ENUM ('DRAFT', 'APPROVED', 'ACTIVE', 'PAUSED', 'ENDED');

-- CreateEnum
CREATE TYPE "ParticipantStatus" AS ENUM ('ACTIVE', 'REVIEW', 'BLOCKED');

-- CreateEnum
CREATE TYPE "GrantSource" AS ENUM ('DEFAULT', 'REFERRAL');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('ACTIVE', 'ALL_LEVELS_COMPLETED', 'FINAL_ELIGIBLE', 'FINAL_CLAIMED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "PointSource" AS ENUM ('CHALLENGE_COMPLETE');

-- CreateEnum
CREATE TYPE "RewardSource" AS ENUM ('MILESTONE', 'FINAL');

-- CreateEnum
CREATE TYPE "GrantStatus" AS ENUM ('AVAILABLE', 'REDEEMING', 'REDEEMED', 'EXPIRED', 'REVIEW', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'VERIFIED', 'QUALIFIED', 'REJECTED', 'REVIEW');

-- CreateEnum
CREATE TYPE "RedemptionState" AS ENUM ('PENDING', 'PROCESSING', 'REDEEMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "FraudState" AS ENUM ('OPEN', 'CLEARED', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('OWNER', 'OPERATOR', 'ANALYST');

-- CreateTable
CREATE TABLE "campaigns" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "redeem_until" TIMESTAMPTZ(3) NOT NULL,
    "timezone" TEXT NOT NULL,
    "state" "CampaignState" NOT NULL DEFAULT 'DRAFT',
    "config_version" TEXT NOT NULL,
    "config_approved_at" TIMESTAMPTZ(3),
    "config_approved_by" TEXT,
    "paused_at" TIMESTAMPTZ(3),
    "paused_reason" TEXT,
    "public_notice" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "portal_user_id" TEXT NOT NULL,
    "verified_at" TIMESTAMPTZ(3),
    "portal_created_at" TIMESTAMPTZ(3),
    "email_verified_at" TIMESTAMPTZ(3),
    "phone_verified_at" TIMESTAMPTZ(3),
    "display_name" TEXT,
    "first_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_users" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "referral_code" TEXT NOT NULL,
    "status" "ParticipantStatus" NOT NULL DEFAULT 'ACTIVE',
    "risk_score" INTEGER NOT NULL DEFAULT 0,
    "onboarded_at" TIMESTAMPTZ(3),
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "run_grants" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "source" "GrantSource" NOT NULL,
    "batch" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "run_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_runs" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "grant_id" UUID NOT NULL,
    "run_number" INTEGER NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'ACTIVE',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),
    "final_claimed_at" TIMESTAMPTZ(3),

    CONSTRAINT "game_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenge_progress" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "stage" INTEGER NOT NULL,
    "engine" TEXT NOT NULL,
    "status" "ChallengeStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "puzzle_instance_id" UUID NOT NULL,
    "state" JSONB,
    "state_updated_at" TIMESTAMPTZ(3),
    "save_count" INTEGER NOT NULL DEFAULT 0,
    "reset_count" INTEGER NOT NULL DEFAULT 0,
    "submit_count" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),
    "solve_ms" INTEGER,
    "client_moves" INTEGER,

    CONSTRAINT "challenge_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "puzzle_instances" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "stage" INTEGER NOT NULL,
    "engine" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "public_json" JSONB NOT NULL,
    "solution_json" JSONB NOT NULL,
    "rules_version" TEXT NOT NULL,
    "difficulty_version" TEXT NOT NULL,
    "seed_internal" TEXT NOT NULL,
    "metrics_json" JSONB NOT NULL,
    "generator_source" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "puzzle_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "point_events" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "run_id" UUID,
    "source_type" "PointSource" NOT NULL,
    "source_key" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "point_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_definitions" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "config_version" TEXT NOT NULL,
    "source_type" "RewardSource" NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "conditions" TEXT NOT NULL,
    "weight_bp" INTEGER,
    "quantity" INTEGER,
    "is_free" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "reward_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_inventory" (
    "id" UUID NOT NULL,
    "reward_definition_id" UUID NOT NULL,
    "initial_quantity" INTEGER NOT NULL,
    "remaining_quantity" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reward_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_grants" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "run_id" UUID,
    "source_type" "RewardSource" NOT NULL,
    "source_key" TEXT NOT NULL,
    "reward_definition_id" UUID NOT NULL,
    "status" "GrantStatus" NOT NULL DEFAULT 'AVAILABLE',
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "voucher_code" TEXT,
    "draw_audit" JSONB,

    CONSTRAINT "reward_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "free_reward_claims" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reward_grant_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "free_reward_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referrals" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "inviter_id" UUID NOT NULL,
    "invitee_id" UUID NOT NULL,
    "status" "ReferralStatus" NOT NULL DEFAULT 'PENDING',
    "attributed_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verified_at" TIMESTAMPTZ(3),
    "qualified_at" TIMESTAMPTZ(3),
    "review_reason" TEXT,
    "signals" JSONB,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "referrals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "redemptions" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "reward_grant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "state" "RedemptionState" NOT NULL DEFAULT 'PENDING',
    "order_ref" TEXT,
    "user_note" TEXT,
    "operator_note" TEXT,
    "external_ref" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "resolved_by" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "aggregate_id" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMPTZ(3),

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" UUID NOT NULL,
    "event_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "user_id" UUID,
    "props" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fraud_reviews" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reason_code" TEXT NOT NULL,
    "details" JSONB,
    "state" "FraudState" NOT NULL DEFAULT 'OPEN',
    "reviewer_id" TEXT,
    "resolution_note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "fraud_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_signals" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "weight" INTEGER NOT NULL,
    "details" JSONB,
    "dedupe_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "risk_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actor_type" TEXT NOT NULL,
    "actor_id" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "before_json" JSONB,
    "after_json" JSONB,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_hash" TEXT,
    "ua_hash" TEXT,
    "device_hash" TEXT,
    "captcha_at" TIMESTAMPTZ(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_states" (
    "state" TEXT NOT NULL,
    "code_verifier" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "return_to" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_states_pkey" PRIMARY KEY ("state")
);

-- CreateTable
CREATE TABLE "admin_users" (
    "id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL,
    "totp_secret" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMPTZ(3),

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_sessions" (
    "id" TEXT NOT NULL,
    "admin_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dev_mock_portal_accounts" (
    "portal_user_id" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT true,
    "phone_verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "dev_mock_portal_accounts_pkey" PRIMARY KEY ("portal_user_id")
);

-- CreateTable
CREATE TABLE "dev_clock" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "fixed_now" TIMESTAMPTZ(3),
    "offset_ms" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "dev_clock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_slug_key" ON "campaigns"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "users_portal_user_id_key" ON "users"("portal_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_users_campaign_id_user_id_key" ON "campaign_users"("campaign_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_users_campaign_id_referral_code_key" ON "campaign_users"("campaign_id", "referral_code");

-- CreateIndex
CREATE INDEX "run_grants_campaign_id_user_id_idx" ON "run_grants"("campaign_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "run_grants_campaign_id_user_id_source_batch_key" ON "run_grants"("campaign_id", "user_id", "source", "batch");

-- CreateIndex
CREATE UNIQUE INDEX "game_runs_grant_id_key" ON "game_runs"("grant_id");

-- CreateIndex
CREATE INDEX "game_runs_campaign_id_status_idx" ON "game_runs"("campaign_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "game_runs_campaign_id_user_id_run_number_key" ON "game_runs"("campaign_id", "user_id", "run_number");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_progress_puzzle_instance_id_key" ON "challenge_progress"("puzzle_instance_id");

-- CreateIndex
CREATE INDEX "challenge_progress_level_stage_status_idx" ON "challenge_progress"("level", "stage", "status");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_progress_run_id_level_stage_key" ON "challenge_progress"("run_id", "level", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "puzzle_instances_run_id_level_stage_key" ON "puzzle_instances"("run_id", "level", "stage");

-- CreateIndex
CREATE INDEX "point_events_campaign_id_user_id_idx" ON "point_events"("campaign_id", "user_id");

-- CreateIndex
CREATE INDEX "point_events_run_id_idx" ON "point_events"("run_id");

-- CreateIndex
CREATE UNIQUE INDEX "point_events_campaign_id_user_id_source_type_source_key_key" ON "point_events"("campaign_id", "user_id", "source_type", "source_key");

-- CreateIndex
CREATE UNIQUE INDEX "reward_definitions_campaign_id_code_config_version_key" ON "reward_definitions"("campaign_id", "code", "config_version");

-- CreateIndex
CREATE UNIQUE INDEX "reward_inventory_reward_definition_id_key" ON "reward_inventory"("reward_definition_id");

-- CreateIndex
CREATE INDEX "reward_grants_campaign_id_source_type_reward_definition_id_idx" ON "reward_grants"("campaign_id", "source_type", "reward_definition_id");

-- CreateIndex
CREATE INDEX "reward_grants_user_id_status_idx" ON "reward_grants"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reward_grants_campaign_id_user_id_source_type_source_key_key" ON "reward_grants"("campaign_id", "user_id", "source_type", "source_key");

-- CreateIndex
CREATE UNIQUE INDEX "free_reward_claims_reward_grant_id_key" ON "free_reward_claims"("reward_grant_id");

-- CreateIndex
CREATE UNIQUE INDEX "free_reward_claims_campaign_id_user_id_key" ON "free_reward_claims"("campaign_id", "user_id");

-- CreateIndex
CREATE INDEX "referrals_campaign_id_inviter_id_status_idx" ON "referrals"("campaign_id", "inviter_id", "status");

-- CreateIndex
CREATE INDEX "referrals_campaign_id_status_idx" ON "referrals"("campaign_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "referrals_campaign_id_invitee_id_key" ON "referrals"("campaign_id", "invitee_id");

-- CreateIndex
CREATE UNIQUE INDEX "redemptions_reward_grant_id_key" ON "redemptions"("reward_grant_id");

-- CreateIndex
CREATE INDEX "redemptions_campaign_id_state_idx" ON "redemptions"("campaign_id", "state");

-- CreateIndex
CREATE UNIQUE INDEX "redemptions_campaign_id_order_ref_key" ON "redemptions"("campaign_id", "order_ref");

-- CreateIndex
CREATE UNIQUE INDEX "outbox_events_dedupe_key_key" ON "outbox_events"("dedupe_key");

-- CreateIndex
CREATE INDEX "outbox_events_status_created_at_idx" ON "outbox_events"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "analytics_events_event_id_key" ON "analytics_events"("event_id");

-- CreateIndex
CREATE INDEX "analytics_events_name_created_at_idx" ON "analytics_events"("name", "created_at");

-- CreateIndex
CREATE INDEX "fraud_reviews_campaign_id_state_idx" ON "fraud_reviews"("campaign_id", "state");

-- CreateIndex
CREATE INDEX "fraud_reviews_user_id_idx" ON "fraud_reviews"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "risk_signals_dedupe_key_key" ON "risk_signals"("dedupe_key");

-- CreateIndex
CREATE INDEX "risk_signals_campaign_id_user_id_idx" ON "risk_signals"("campaign_id", "user_id");

-- CreateIndex
CREATE INDEX "risk_signals_kind_created_at_idx" ON "risk_signals"("kind", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_ip_hash_idx" ON "sessions"("ip_hash");

-- CreateIndex
CREATE INDEX "sessions_device_hash_idx" ON "sessions"("device_hash");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_username_key" ON "admin_users"("username");

-- AddForeignKey
ALTER TABLE "campaign_users" ADD CONSTRAINT "campaign_users_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_users" ADD CONSTRAINT "campaign_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_runs" ADD CONSTRAINT "game_runs_grant_id_fkey" FOREIGN KEY ("grant_id") REFERENCES "run_grants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_progress" ADD CONSTRAINT "challenge_progress_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "game_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_progress" ADD CONSTRAINT "challenge_progress_puzzle_instance_id_fkey" FOREIGN KEY ("puzzle_instance_id") REFERENCES "puzzle_instances"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_definitions" ADD CONSTRAINT "reward_definitions_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_inventory" ADD CONSTRAINT "reward_inventory_reward_definition_id_fkey" FOREIGN KEY ("reward_definition_id") REFERENCES "reward_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_reward_definition_id_fkey" FOREIGN KEY ("reward_definition_id") REFERENCES "reward_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemptions" ADD CONSTRAINT "redemptions_reward_grant_id_fkey" FOREIGN KEY ("reward_grant_id") REFERENCES "reward_grants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ===================== RÀNG BUỘC NGHIỆP VỤ BỔ SUNG (viết tay — không xóa) =====================

-- Tối đa 1 lượt đang chơi / chưa nhận quà cuối cho mỗi tài khoản trong chiến dịch (RUN-01)
CREATE UNIQUE INDEX "game_runs_one_open_run_per_user"
  ON "game_runs" ("campaign_id", "user_id")
  WHERE "status" IN ('ACTIVE', 'ALL_LEVELS_COMPLETED', 'FINAL_ELIGIBLE');

-- Quà cuối: tối đa 1 quà cho mỗi lượt chơi
CREATE UNIQUE INDEX "reward_grants_one_final_per_run"
  ON "reward_grants" ("run_id")
  WHERE "source_type" = 'FINAL';

-- Quà cột mốc: 1 lần / mốc / tài khoản (V2) — run_id chỉ để tham chiếu lượt đạt mốc
-- (đã đảm bảo bởi unique (campaign_id, user_id, source_type, source_key) với source_key = mã mốc)

-- Tồn kho không âm và không vượt số lượng ban đầu (PRIZE-03, LOAD-01)
ALTER TABLE "reward_inventory"
  ADD CONSTRAINT "reward_inventory_remaining_range"
  CHECK ("remaining_quantity" >= 0 AND "remaining_quantity" <= "initial_quantity");

-- Màn 1..8, minigame 1..3
ALTER TABLE "challenge_progress" ADD CONSTRAINT "challenge_progress_range" CHECK ("level" BETWEEN 1 AND 8 AND "stage" BETWEEN 1 AND 3);
ALTER TABLE "puzzle_instances" ADD CONSTRAINT "puzzle_instances_range" CHECK ("level" BETWEEN 1 AND 8 AND "stage" BETWEEN 1 AND 3);

-- Không tự giới thiệu bản thân (REF-03)
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_no_self" CHECK ("inviter_id" <> "invitee_id");

-- Điểm V2: chỉ +10 cho mỗi minigame hoàn thành, gắn lượt chơi; source_key = "<runId>:<level 1-8>:<stage 1-3>"
-- → tối đa 24 sự kiện điểm (240 điểm) mỗi lượt, không thể cộng trùng.
ALTER TABLE "point_events" ADD CONSTRAINT "point_events_points_valid"
  CHECK ("source_type" = 'CHALLENGE_COMPLETE' AND "points" = 10 AND "run_id" IS NOT NULL
         AND "source_key" = ("run_id"::text || ':' || substring("source_key" from '[1-8]:[1-3]$'))
         AND "source_key" ~ ':[1-8]:[1-3]$');

-- Trọng số không âm
ALTER TABLE "reward_definitions" ADD CONSTRAINT "reward_definitions_weight_nonneg" CHECK ("weight_bp" IS NULL OR "weight_bp" >= 0);

-- Batch lượt chơi: DEFAULT = 0, REFERRAL >= 1
ALTER TABLE "run_grants" ADD CONSTRAINT "run_grants_batch_valid"
  CHECK (("source" = 'DEFAULT' AND "batch" = 0) OR ("source" = 'REFERRAL' AND "batch" >= 1));

-- Audit log append-only: chặn UPDATE/DELETE
CREATE OR REPLACE FUNCTION audit_logs_block_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_logs_no_update BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_block_mutation();

-- Ledger điểm, quà đã cấp và tín hiệu rủi ro không được xóa (đối soát)
CREATE OR REPLACE FUNCTION block_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'deletion is not allowed on %', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER point_events_no_delete BEFORE DELETE ON "point_events" FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER point_events_no_update BEFORE UPDATE ON "point_events" FOR EACH ROW EXECUTE FUNCTION audit_logs_block_mutation();
CREATE TRIGGER reward_grants_no_delete BEFORE DELETE ON "reward_grants" FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER risk_signals_no_mutation BEFORE UPDATE OR DELETE ON "risk_signals" FOR EACH ROW EXECUTE FUNCTION audit_logs_block_mutation();
