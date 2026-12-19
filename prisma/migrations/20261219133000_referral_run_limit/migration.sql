BEGIN;

-- Áp dụng mốc mới cho lượt mời hợp lệ đã được ghi nhận.
INSERT INTO "run_grants" ("id", "campaign_id", "user_id", "source", "batch")
SELECT gen_random_uuid(), r."campaign_id", r."inviter_id", 'REFERRAL', 1
FROM "referrals" AS r
JOIN "campaigns" AS c ON c."id" = r."campaign_id"
WHERE c."config_version" = '2026.12.19-v4' AND r."status" = 'QUALIFIED'
GROUP BY r."campaign_id", r."inviter_id"
HAVING count(*) >= 5
ON CONFLICT ("campaign_id", "user_id", "source", "batch") DO NOTHING;

UPDATE "reward_definitions" SET "config_version" = '2026.12.19-v5'
WHERE "config_version" = '2026.12.19-v4';

UPDATE "campaigns" SET "config_version" = '2026.12.19-v5'
WHERE "config_version" = '2026.12.19-v4';

COMMIT;
