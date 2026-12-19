BEGIN;

-- Cập nhật hạn của chiến dịch và quà đã cấp, giữ những hạn ngắn hơn.
WITH "updated_campaigns" AS (
  UPDATE "campaigns"
  SET "config_version" = '2026.12.19-v6',
      "redeem_until" = LEAST("redeem_until", TIMESTAMPTZ '2026-12-25 17:00:00+00')
  WHERE "config_version" = '2026.12.19-v5'
  RETURNING "id", "redeem_until"
)
UPDATE "reward_grants" AS "g"
SET "expires_at" = "c"."redeem_until"
FROM "updated_campaigns" AS "c"
WHERE "g"."campaign_id" = "c"."id" AND "g"."expires_at" > "c"."redeem_until";

UPDATE "reward_definitions"
SET "config_version" = '2026.12.19-v6'
WHERE "config_version" = '2026.12.19-v5';

COMMIT;
