// SEED DEVELOPMENT — tài khoản giả lập + kích hoạt chiến dịch để chơi thử. TỪ CHỐI chạy trên staging/production.
import { bootstrapCampaign } from '../lib/campaign/bootstrap';
import { CONFIG_VERSION } from '../lib/campaign/definition';
import { scriptPrisma } from '../scripts/prisma-client';

const appEnv = process.env.APP_ENV ?? 'development';
if (appEnv !== 'development' && appEnv !== 'test') {
  console.error(`[seed] Từ chối: seed dev không được chạy khi APP_ENV=${appEnv}`);
  process.exit(1);
}

const db = scriptPrisma();
const slug = process.env.CAMPAIGN_SLUG ?? 'noel-2026';
const { campaignId } = await bootstrapCampaign(db, slug);
await db.campaign.update({
  where: { id: campaignId },
  data: { state: 'ACTIVE', configApprovedAt: new Date(), configApprovedBy: 'DEV-SEED (không phải phê duyệt thật)', configVersion: CONFIG_VERSION },
});
const now = new Date();
const accounts = [
  { portalUserId: 'dev-alice', displayName: 'Alice (dev)', verified: true, emailVerified: true, phoneVerified: true, createdAt: new Date('2025-06-01T00:00:00Z') },
  { portalUserId: 'dev-bob', displayName: 'Bob (dev)', verified: true, emailVerified: true, phoneVerified: false, createdAt: new Date('2025-09-15T00:00:00Z') },
  { portalUserId: 'dev-carol', displayName: 'Carol (dev)', verified: true, emailVerified: true, phoneVerified: false, createdAt: new Date('2025-11-02T00:00:00Z') },
  { portalUserId: 'dev-email-pending', displayName: 'Email chưa xác minh (dev)', verified: true, emailVerified: false, phoneVerified: false, createdAt: now },
  { portalUserId: 'dev-unverified', displayName: 'Chưa xác thực (dev)', verified: false, emailVerified: false, phoneVerified: false, createdAt: now },
];
for (const a of accounts) {
  await db.mockPortalAccount.upsert({ where: { portalUserId: a.portalUserId }, create: a, update: {} });
}
// Đồng hồ giả lập: mặc định 18/12/2026 09:00 GMT+7 để chơi thử ngay (dev only)
await db.devClock.upsert({ where: { id: 1 }, create: { id: 1, fixedNow: new Date('2026-12-18T02:00:00.000Z') }, update: {} });
console.log(`[seed] Xong: campaign ACTIVE (DEV), ${accounts.length} tài khoản Portal giả lập, đồng hồ giả lập 18/12/2026 09:00.`);
await db.$disconnect();
